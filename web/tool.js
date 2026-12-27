const POETS = {
  Mir: ['میر', 'Mir Taqi Mir, 1723 to 1810'],
  Ghalib: ['غالب', 'Mirza Ghalib, 1797 to 1869'],
  Iqbal: ['اقبال', 'Allama Iqbal, 1877 to 1938'],
  Faiz: ['فیض', 'Faiz Ahmad Faiz, 1911 to 1984'],
  Dagh: ['داغ', 'Dagh Dehlvi, 1831 to 1905'],
  Firaq: ['فراق', 'Firaq Gorakhpuri, 1896 to 1982'],
};
const FIRST = 'ہو گئی ہے غیر کی شیریں بیانی کارگر';
const $ = id => document.getElementById(id);
const percent = p => (p * 100).toFixed(1) + '%';

let model, couplets, seen, sureness;
let current = null;   // the test ghazal on the page, or null for the person's own text

async function load(name) {
  const response = await fetch('data/' + name);
  if (!response.ok) throw new Error(name);
  return response.json();
}

const lines = () => $('text').value.split('\n').map(x => x.trim()).filter(x => x);

function fitRows() {
  $('text').rows = Math.max(2, $('text').value.split('\n').length);
}

// ---- answer ----

function showAnswer() {
  const rows = lines();
  const answer = model.predict(rows.join(' '));
  if (!answer) {
    $('answer').hidden = true;
    $('message').textContent = rows.length
      ? 'This is not in Urdu script. The model cannot read Roman Urdu.'
      : 'Paste a couplet first.';
    $('text').focus();
    return;
  }
  const used = answer.words.filter(w => w.used).length;
  $('message').textContent = used < 6 ? 'This is very short, so treat the answer as a guess.' : '';
  $('answer').hidden = false;
  $('answer').classList.remove('old');
  showVerdict(answer.result, rows);
  showWords(answer, rows);
  showRanking(answer.result, rows);
}

function showVerdict([first, second], rows) {
  $('poet-urdu').textContent = POETS[first.poet][0];
  $('verdict').textContent = first.p >= 0.6 ? `Most likely ${first.poet}`
    : first.p - second.p < 0.1 ? `${first.poet}, but it could be ${second.poet}` : `Probably ${first.poet}`;
  $('dates').textContent = POETS[first.poet][1];
  $('more').hidden = !(current && current.end < current.ghazal.couplets.length);

  if (current) {
    const real = current.ghazal.poet;
    $('real').textContent = real === first.poet ? `Correct, this is by ${real}.`
      : `Wrong, this is by ${real}` + (real === second.poet ? ', the second choice.' : '.');
    return;
  }
  const known = rows.some((_, i) => i % 2 === 0 && seen.has(keyNumber(rows.slice(i, i + 2).join(' '))));
  $('real').textContent = known ? 'This sher was in the training data, so the answer proves little.' : '';
}

function showWords({ result, words }, rows) {
  const poet = result[0].poet;
  const c = model.classes.indexOf(poet);
  const most = Math.max(...words.map(w => w.share[c]));
  $('reading-title').textContent = `The words that point to ${poet}`;
  $('word-note').textContent = 'A darker mark means a stronger hint. Choose any word to see whose it sounds like.';

  const box = $('marked');
  box.replaceChildren();
  let next = 0;
  rows.forEach((row, i) => {
    if (i % 2 === 0) box.append(Object.assign(document.createElement('div'), { className: 'sher' }));
    const line = document.createElement('p');
    for (const token of row.split(/\s+/)) {
      const word = words[next++];
      const item = document.createElement(word.used ? 'button' : 'span');
      item.textContent = token;
      if (word.used) {
        item.type = 'button';
        const pull = word.share[c] / most;
        if (word.share[c] > 0 && pull > 0.15) item.dataset.pull = pull > 0.7 ? 3 : pull > 0.4 ? 2 : 1;
        item.setAttribute('aria-pressed', 'false');
        item.addEventListener('click', () => explainWord(item, word));
      } else {
        item.title = 'Not used by the model';
      }
      line.append(item);
    }
    box.lastElementChild.append(line);
  });
}

function explainWord(button, word) {
  for (const b of $('marked').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
  const order = word.share.map((s, i) => [s, model.classes[i]]).sort((a, b) => b[0] - a[0]);
  const text = document.createElement('bdi');
  text.lang = 'ur';
  text.textContent = word.text;
  const [a, b] = order;
  $('word-note').replaceChildren(text, a[0] <= 0 ? ' does not point to anyone.'
    : ` sounds most like ${a[1]}` + (b[0] > 0 ? `, then ${b[1]}` : '') + `, and least like ${order[5][1]}.`);
}

function showRanking(result, rows) {
  const body = $('ranking').tBodies[0];
  if (!body.rows.length) {
    body.innerHTML = result.map(() => '<tr><th scope="row"></th><td><span class="bar ranked"></span></td><td></td></tr>').join('');
  }
  result.forEach(({ poet, p }, i) => {
    const [name, bar, value] = body.rows[i].cells;
    name.textContent = poet;
    bar.firstChild.style.width = p * 100 + '%';
    value.textContent = percent(p);
  });

  const p = result[0].p;
  const several = rows.length > 2;
  const range = sureness.limits.filter(x => p >= x).length;
  const [right, total] = sureness[several ? 'three' : 'one'][range];
  const limits = [0, ...sureness.limits, 1].map(x => x * 100);
  const between = range === 0 ? 'below 40%' : range === 3 ? '80% or more' : `from ${limits[range]}% to ${limits[range + 1]}%`;
  $('record').textContent = `In our tests with ${several ? 'three couplets' : 'one couplet'}, answers with a top score ${between} were right ${right} times out of ${total}.`;
}

// ---- couplets from the test set ----

function showCouplets(ghazal, start, end) {
  current = { ghazal, start, end };
  $('text').value = ghazal.couplets.slice(start, end).flat().join('\n');
  fitRows();
  showAnswer();
}

function randomCouplets(k) {
  const ghazal = couplets[Math.floor(Math.random() * couplets.length)];
  const start = Math.floor(Math.random() * (ghazal.couplets.length - k + 1));
  showCouplets(ghazal, start, start + k);
}

// ---- buttons ----

$('form').addEventListener('submit', event => {
  event.preventDefault();
  if (model) showAnswer(); else start();
});
$('text').addEventListener('input', () => {
  current = null;
  fitRows();
  $('message').textContent = '';
  $('answer').classList.add('old');
  $('more').hidden = true;
});
$('clear').addEventListener('click', () => {
  current = null;
  $('text').value = '';
  fitRows();
  $('message').textContent = '';
  $('answer').hidden = true;
  $('text').focus();
});
$('more').addEventListener('click', () => showCouplets(current.ghazal, current.start, current.end + 1));
const samples = document.querySelectorAll('[data-random]');
samples.forEach(b => b.addEventListener('click', () => randomCouplets(Number(b.dataset.random))));

async function start() {
  $('find').disabled = true;
  $('find').textContent = 'Getting the model ready';
  $('message').textContent = '';
  try {
    const [data, tests, training, record] = await Promise.all(
      ['model.json', 'couplets.json', 'seen.json', 'sureness.json'].map(load));
    couplets = tests;
    seen = new Set(training);
    sureness = record;
    model = new SherModel(data);
  } catch {
    $('message').textContent = 'The model did not load. Check your connection and try again.';
    $('find').textContent = 'Try again';
    $('find').disabled = false;
    return;
  }
  $('find').textContent = 'Find the poet';
  $('find').disabled = false;
  samples.forEach(b => { b.disabled = false; });
  if ($('text').value.trim()) showAnswer();
  else showCouplets(couplets.find(g => g.couplets.some(x => x[0].startsWith(FIRST))) || couplets[0], 0, 1);
}

start();
