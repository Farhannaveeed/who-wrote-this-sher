// Fills the tables and charts of the results page and the method page.
const $ = id => document.getElementById(id);
const percent = v => (v * 100).toFixed(1) + '%';
const cell = v => v === null ? 'none' : Number.isInteger(v) || typeof v === 'string' ? v.toLocaleString('en') : v.toFixed(3);

function fillTable(table, head, rows, rowClass = () => '') {
  table.innerHTML = `<thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(([name, ...values]) => `<tr class="${rowClass(name)}"><th scope="row">${name}</th>` +
      values.map(v => `<td>${cell(v)}</td>`).join('') + '</tr>').join('') + '</tbody>';
}

function modelsChart(r) {
  // the axis goes from 30% to 90%
  const x = v => (v - 0.3) / 0.6 * 100 + '%';
  const base = r.one.rows[0][1];
  const rows = r.one.rows.slice(1).map(([name, one], i) => {
    const three = r.three.rows[i + 1][1];
    return `<div class="row${name === r.chosen ? ' picked' : ''}"><span>${name}</span><div class="line">
      <i class="base" style="left:${x(base)}"></i>
      <i class="span" style="left:${x(one)};width:${(three - one) / 0.6 * 100}%"></i>
      <i class="dot" style="left:${x(one)}"></i><i class="dot three" style="left:${x(three)}"></i>
      <span class="value one" style="left:${x(one)}">${percent(one)}</span>
      <span class="value three" style="left:${x(three)}">${percent(three)}</span></div></div>`;
  });
  $('models-chart').innerHTML = rows.join('') + `<div class="key"><span><i class="dot"></i>one couplet</span>
    <span><i class="dot three"></i>three couplets</span><span><i class="dash"></i>always saying Mir, ${percent(base)}</span></div>`;
}

function modelsTable(r) {
  const buttons = document.querySelectorAll('[data-table]');
  const show = name => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.table === name)));
    fillTable($('models'), ['Model', ...r[name].columns], r[name].rows, m => m === r.chosen ? 'chosen' : '');
  };
  buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.table)));
  show('three');
}

function lengthChart(r) {
  const row = (f, tag = 'td') => '<tr>' + r.byLength.rows.map(x => `<${tag}>${f(x)}</${tag}>`).join('') + '</tr>';
  $('length').innerHTML = '<caption class="hidden">Accuracy for one to six couplets</caption><tbody>' +
    row(x => `${Math.round(x[2] * 100)}%<i style="height:${x[2] * 160}px"></i>`).replaceAll('<td>', '<td class="up">') +
    row(x => x[0], 'th') + `</tbody><tfoot><tr><td colspan="6" class="quiet">couplets given to the model</td></tr></tfoot>`;
}

function poetsTable(r) {
  const rows = r.confusion.rows.map(([poet, ...values], i) => {
    const total = values.reduce((a, b) => a + b, 0);
    const wrong = values.map((v, j) => [j === i ? 0 : v, r.poets[j]]).sort((a, b) => b[0] - a[0]);
    const mistaken = wrong[0][0] ? wrong.filter(w => w[0] === wrong[0][0]).map(w => `${w[1]} (${w[0]})`).slice(0, 2).join(', ') : 'no one';
    return [poet, `${values[i]} of ${total}`, mistaken, `<span lang="ur" dir="rtl">${r.topWords[poet].join(' ')}</span>`];
  });
  fillTable($('poets'), ['Poet', 'Found', 'Most often taken for', 'Words that point to him'], rows);
}

function mistakesTable(r) {
  fillTable($('confusion'), ['Real poet', ...r.confusion.columns], r.confusion.rows);
  [...$('confusion').tBodies[0].rows].forEach((tr, i) => {
    const values = r.confusion.rows[i].slice(1);
    const total = values.reduce((a, b) => a + b, 0);
    values.forEach((v, j) => {
      const td = tr.cells[j + 1];
      if (i === j) td.className = 'right';
      else if (v) td.style.background = `rgba(138,47,43,${(v / total * 2).toFixed(2)})`;
    });
  });
}

function checksTable(r) {
  const names = ['Whole ghazals, pen names removed (ours)', 'Whole ghazals, pen names left in', 'Random split'];
  $('checks').innerHTML = '<caption class="hidden">Accuracy with one couplet for three ways of splitting</caption><tbody>' +
    names.map((name, i) => {
      const v = r.checks.rows[i][1];
      return `<tr><th scope="row">${name}</th><td><span class="bar" style="width:${v * 100}%"></span></td><td>${percent(v)}</td></tr>`;
    }).join('') + '</tbody>';
}

fetch('data/results.json')
  .then(response => {
    if (!response.ok) throw new Error('results.json');
    return response.json();
  })
  .then(r => {
    if ($('models')) {
      modelsChart(r);
      modelsTable(r);
      lengthChart(r);
      poetsTable(r);
      mistakesTable(r);
    } else {
      fillTable($('merge'), ['Poet', 'Dataset 1', 'Dataset 2', 'After merging', 'Added by dataset 2'], r.merge.rows,
        name => name === 'Total' ? 'total' : '');
      checksTable(r);
    }
  })
  .catch(() => {
    $('error').hidden = false;
    $('error').textContent = 'The numbers did not load. Refresh the page to try again.';
  });
