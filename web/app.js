const URDU = { Mir: 'میر', Ghalib: 'غالب', Iqbal: 'اقبال', Faiz: 'فیض', Dagh: 'داغ', Firaq: 'فراق' };
const START = 'ہو گئی ہے غیر کی شیریں بیانی کارگر';
const $ = id => document.getElementById(id);
const load = name => fetch('data/' + name).then(r => {
  if (!r.ok) throw new Error(name);
  return r.json();
});

let model, seen, couplets;
let current = null;   // test ghazal that is on the page now

// ---- find the poet ----

function lines() {
  return $('text').value.split('\n').map(x => x.trim()).filter(x => x);
}

function showAnswer() {
  if (!model) return;
  const rows = lines();
  const answer = model.predict(rows.join(' '));
  $('more').hidden = !(current && current.end < current.ghazal.couplets.length);
  if (!answer) {
    $('poet-urdu').textContent = '';
    $('poet-name').textContent = 'No answer yet';
    $('bars').innerHTML = '';
    $('words').textContent = '';
    $('note').textContent = 'Write the couplet in Urdu script.';
    return;
  }

  const best = answer.result[0];
  $('poet-urdu').textContent = URDU[best.poet];
  $('poet-name').textContent = `${best.poet}, ${(best.p * 100).toFixed(1)}% sure`;
  if (!$('bars').children.length) {
    $('bars').innerHTML = answer.result.map(() =>
      '<div class="bar"><span></span><div class="track"><div class="fill"></div></div><span></span></div>').join('');
  }
  answer.result.forEach(({ poet, p }, i) => {
    const bar = $('bars').children[i];
    bar.children[0].textContent = poet;
    bar.querySelector('.fill').style.width = p * 100 + '%';
    bar.children[2].textContent = (p * 100).toFixed(1) + '%';
  });
  $('words').innerHTML = answer.words.length
    ? 'Words that helped most: ' + answer.words.map(w => `<bdi lang="ur">${w}</bdi>`).join(' ') : '';

  if (current) {
    const right = current.ghazal.poet === best.poet ? 'right' : 'wrong';
    $('note').textContent = `The real poet is ${current.ghazal.poet}, so the model is ${right}. This ghazal was not used in training.`;
  } else {
    let known = false;
    for (let i = 0; i < rows.length; i += 2) {
      if (seen.has(keyNumber(rows.slice(i, i + 2).join(' ')))) known = true;
    }
    $('note').textContent = known ? 'This couplet is in the training data, so this is not a fair test.' : '';
  }
}

function showCouplets(ghazal, start, end) {
  current = { ghazal, start, end };
  $('text').value = ghazal.couplets.slice(start, end).flat().join('\n');
  $('text').rows = Math.max(4, (end - start) * 2);
  showAnswer();
}

function randomCouplets(k) {
  const ghazal = couplets[Math.floor(Math.random() * couplets.length)];
  const start = Math.floor(Math.random() * (ghazal.couplets.length - k + 1));
  showCouplets(ghazal, start, start + k);
}

$('text').addEventListener('input', () => { current = null; $('more').hidden = true; });
$('find').addEventListener('click', showAnswer);
$('more').addEventListener('click', () => showCouplets(current.ghazal, current.start, current.end + 1));
document.querySelectorAll('[data-random]').forEach(b =>
  b.addEventListener('click', () => couplets && randomCouplets(Number(b.dataset.random))));

// ---- results ----

const cell = v => v === null ? 'none' : typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : v.toLocaleString('en');

function fillTable(id, data, first, rowClass = () => '') {
  const head = [first, ...data.columns].map(c => `<th scope="col">${c}</th>`).join('');
  const body = data.rows.map(r => `<tr class="${rowClass(r)}">${r.map(v => `<td>${cell(v)}</td>`).join('')}</tr>`).join('');
  $(id).innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
}

// marks one button of a group as selected
function press(button) {
  for (const b of button.parentElement.children) b.setAttribute('aria-pressed', b === button);
}

function showResults(r) {
  const models = name => fillTable('models', r[name], 'Model', row => row[0] === r.chosen ? 'chosen' : '');
  models('three');
  document.querySelectorAll('[data-table]').forEach(b =>
    b.addEventListener('click', () => { press(b); models(b.dataset.table); }));

  const showLength = () => {
    const [k, tests, accuracy, f1] = r.byLength.rows[$('count').value - 1];
    $('count-value').textContent = k;
    $('length').textContent = (accuracy * 100).toFixed(1) + '% accuracy';
    $('length-note').textContent = `Macro F1 ${f1.toFixed(3)}, from ${tests.toLocaleString('en')} tests with ${r.chosen}.`;
  };
  $('count').addEventListener('input', showLength);
  showLength();

  $('poet-buttons').innerHTML = r.poets.map(p => `<button>${p}</button>`).join('');
  const showWords = b => { press(b); $('top-words').textContent = r.topWords[b.textContent].join('  '); };
  for (const b of $('poet-buttons').children) b.addEventListener('click', () => showWords(b));
  showWords($('poet-buttons').children[0]);

  fillTable('confusion', r.confusion, 'Real poet');
  document.querySelectorAll('#confusion tbody tr').forEach((tr, i) => {
    const values = r.confusion.rows[i].slice(1);
    const total = values.reduce((a, b) => a + b, 0);
    values.forEach((v, j) => {
      const share = v / total;
      tr.children[j + 1].style.background = `rgba(${i === j ? '23,74,76' : '138,47,43'},${share.toFixed(2)})`;
      if (share > 0.5) tr.children[j + 1].style.color = '#fff';
    });
  });
  fillTable('merge', r.merge, 'Poet');
}

load('results.json').then(showResults);
Promise.all([load('model.json'), load('couplets.json'), load('seen.json')]).then(([m, c, s]) => {
  model = new SherModel(m);
  couplets = c;
  seen = new Set(s);
  const ghazal = c.find(g => g.couplets.some(x => x[0].startsWith(START))) || c[0];
  if ($('text').value) showAnswer(); else showCouplets(ghazal, 0, 1);
}).catch(() => { $('poet-name').textContent = 'The model did not load. Refresh the page to try again.'; });
