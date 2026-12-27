// Same cleaning, TF-IDF and Logistic Regression steps as the Python code.
const PEN_NAMES = ['میر', 'غالب', 'اسد', 'اقبال', 'فیض', 'داغ', 'فراق'];

function clean(text, removeNames = true) {
  text = text.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  text = text.replace(/[\u0610-\u061a\u064b-\u065f\u0670]/g, '');
  text = text.replace(/[^\u0621-\u06d3 ]/g, ' ');
  let words = text.split(' ').filter(w => w);
  if (removeNames) words = words.filter(w => !PEN_NAMES.includes(w));
  return words.join(' ');
}

// number for a couplet, used to check if it was in the training data
function keyNumber(text) {
  const key = clean(text, false).replace(/ں/g, 'ن').replace(/[ آأإئءؤۂۓہھ]/g, '');
  let n = 5381;
  for (const ch of key) n = (n * 33 + ch.codePointAt(0)) % 4294967296;
  return n;
}

// Every term is kept with the positions of the words it came from,
// so that the score can be divided over the words later.
function wordTerms(words) {
  const single = words.map((w, i) => [w, [i]]);
  const pairs = words.slice(1).map((w, i) => [words[i] + ' ' + w, [i, i + 1]]);
  return single.concat(pairs);
}

function letterTerms(words) {
  // groups of 2 to 5 letters inside each word, with a space on both sides
  const terms = [];
  words.forEach((word, position) => {
    const w = ' ' + word + ' ';
    for (let n = 2; n <= Math.min(5, w.length); n++) {
      for (let i = 0; i + n <= w.length; i++) terms.push([w.slice(i, i + n), [position]]);
    }
  });
  return terms;
}

class SherModel {
  constructor(data) {
    this.classes = data.classes;
    this.intercept = data.intercept;
    this.parts = [data.words, data.letters];
    for (const part of this.parts) {
      part.idf = part.df.map(df => Math.log((1 + data.rows) / (1 + df)) + 1);
      part.index = new Map(part.names.map((name, i) => [name, i]));
    }
  }

  tfidf(terms, part) {
    const counts = new Map();
    for (const [t] of terms) {
      const i = part.index.get(t);
      if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1);
    }
    let sum = 0;
    for (const [i, count] of counts) {
      const value = (1 + Math.log(count)) * part.idf[i];
      counts.set(i, value);
      sum += value * value;
    }
    const length = Math.sqrt(sum) || 1;
    for (const [i, value] of counts) counts.set(i, value / length);
    return counts;
  }

  // Returns the six poets with their probabilities, and for every word of the
  // input how much it added to the score of each poet.
  predict(rawText) {
    const raw = rawText.split(/\s+/).filter(w => w);
    const words = [], owner = [];
    raw.forEach((token, i) => {
      for (const w of clean(token).split(' ')) if (w) { words.push(w); owner.push(i); }
    });
    if (!words.length) return null;

    const k = this.classes.length;
    const scores = this.intercept.slice();
    const share = raw.map(() => new Array(k).fill(0));
    [wordTerms(words), letterTerms(words)].forEach((terms, p) => {
      const part = this.parts[p];
      const values = this.tfidf(terms, part);
      const count = new Map();
      for (const [t] of terms) count.set(t, (count.get(t) || 0) + 1);
      for (const [t, positions] of terms) {
        const i = part.index.get(t);
        if (i === undefined) continue;
        for (let c = 0; c < k; c++) {
          const add = values.get(i) / count.get(t) * part.coef[i * k + c] / 1000;
          scores[c] += add;
          for (const x of positions) share[owner[x]][c] += add / positions.length;
        }
      }
    });

    const max = Math.max(...scores);
    const exp = scores.map(s => Math.exp(s - max));
    const total = exp.reduce((a, b) => a + b, 0);
    const result = this.classes.map((poet, c) => ({ poet, p: exp[c] / total }));
    result.sort((a, b) => b.p - a.p);
    return { result, words: raw.map((text, i) => ({ text, used: owner.includes(i), share: share[i] })) };
  }
}

if (typeof module !== 'undefined') module.exports = { SherModel, clean, keyNumber };
