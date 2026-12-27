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

function wordTerms(text) {
  const words = text.split(' ');
  const pairs = words.slice(1).map((w, i) => words[i] + ' ' + w);
  return words.concat(pairs);
}

function letterTerms(text) {
  // groups of 2 to 5 letters inside each word, with a space on both sides
  const terms = [];
  for (const word of text.split(' ')) {
    const w = ' ' + word + ' ';
    for (let n = 2; n <= Math.min(5, w.length); n++) {
      for (let i = 0; i + n <= w.length; i++) terms.push(w.slice(i, i + n));
    }
  }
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
    for (const t of terms) {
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

  predict(rawText) {
    const text = clean(rawText);
    if (!text) return null;
    const k = this.classes.length;
    const scores = this.intercept.slice();
    const features = [this.tfidf(wordTerms(text), this.parts[0]),
                      this.tfidf(letterTerms(text), this.parts[1])];
    features.forEach((values, p) => {
      for (const [i, value] of values) {
        for (let c = 0; c < k; c++) scores[c] += value * this.parts[p].coef[i * k + c] / 1000;
      }
    });
    const max = Math.max(...scores);
    const exp = scores.map(s => Math.exp(s - max));
    const total = exp.reduce((a, b) => a + b, 0);
    const result = this.classes.map((poet, c) => ({ poet, p: exp[c] / total }));
    result.sort((a, b) => b.p - a.p);

    // single words that added the most to the score of the first poet
    const first = this.classes.indexOf(result[0].poet);
    const words = [...features[0]]
      .map(([i, value]) => [this.parts[0].names[i], value * this.parts[0].coef[i * k + first]])
      .filter(([name, score]) => !name.includes(' ') && score > 0)
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
    return { result, words };
  }
}

if (typeof module !== 'undefined') module.exports = { SherModel, clean, keyNumber };
