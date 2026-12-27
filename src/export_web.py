"""Step 5: write the results and the chosen model as JSON for the website."""
import json

import numpy as np
import pandas as pd

from src import config
from src.features import join_couplets, load_split
from src.text_utils import make_key
from src.train_models import load_chosen_model

# Faiz and Firaq are still under copyright, so their couplets are not put on the website
SHOWN_POETS = ['Mir', 'Ghalib', 'Iqbal', 'Dagh']

# limits of the probability ranges, below 40%, 40 to 60% and so on
SURENESS = [0.4, 0.6, 0.8]


def write(name, data):
    path = config.WEB_DATA_DIR / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{name}: {path.stat().st_size / 1e6:.2f} MB')


def table(name):
    df = pd.read_csv(config.RESULTS_DIR / name, index_col=0)
    df = df.astype(object).where(df.notna(), None)
    return {'columns': list(df.columns), 'rows': [[i, *row] for i, row in zip(df.index, df.values.tolist())]}


def right_by_sureness(model, test):
    # for answers in each range of probability, how many were right on the test set
    proba = model.predict_proba(test.text)
    right = model.classes_[proba.argmax(axis=1)] == test.poet.values
    groups = np.digitize(proba.max(axis=1), SURENESS)
    return [[int(right[groups == g].sum()), int((groups == g).sum())] for g in range(len(SURENESS) + 1)]


def export_results(model, test):
    top = pd.read_csv(config.RESULTS_DIR / 'top_words.csv', encoding='utf-8-sig')
    with open(config.RESULTS_DIR / 'best_params.json') as f:
        chosen = json.load(f)['chosen_model']
    write('results.json', {
        'poets': config.POETS,
        'chosen': chosen,
        'merge': table('merge_summary.csv'),
        'one': table('comparison_1_couplet.csv'),
        'three': table('comparison_3_couplets.csv'),
        'byLength': table('by_length.csv'),
        'confusion': table('confusion.csv'),
        'checks': table('split_checks.csv'),
        'topWords': {poet: list(top[poet]) for poet in config.POETS},
    })
    write('sureness.json', {
        'limits': SURENESS,
        'one': right_by_sureness(model, test),
        'three': right_by_sureness(model, join_couplets(test, 3)),
    })


def export_model(model, n):
    # the website does the same TF-IDF and Logistic Regression steps in JavaScript
    data = {'classes': list(model.classes_), 'rows': n, 'intercept': model['model'].intercept_.tolist()}
    start = 0
    for part, (_, vec) in zip(['words', 'letters'], model['features'].transformer_list):
        names = vec.get_feature_names_out()
        coef = model['model'].coef_[:, start:start + len(names)]
        start += len(names)
        data[part] = {
            'names': list(names),
            # number of training couplets that have the term, the website gets the idf from it
            'df': np.round((1 + n) / np.exp(vec.idf_ - 1) - 1).astype(int).tolist(),
            'coef': np.round(coef.T * 1000).astype(int).ravel().tolist(),
        }
    write('model.json', data)


def export_couplets(test):
    # test ghazals with at least three couplets, for the random button
    ghazals = []
    for (poet, _), g in test[test.poet.isin(SHOWN_POETS)].groupby(['poet', 'ghazal'], sort=False):
        if len(g) >= 3:
            ghazals.append({'poet': poet, 'couplets': g[['line1', 'line2']].values.tolist()})
    write('couplets.json', ghazals)


def export_seen(train):
    # short number for every training couplet, so the page can say if a couplet was in training
    write('seen.json', sorted({key_number(k) for k in train.key}))


def key_number(key):
    n = 5381
    for ch in key:
        n = (n * 33 + ord(ch)) % 2 ** 32
    return n


def main():
    train, test = load_split()
    assert key_number(make_key(train.line1.iloc[0] + ' ' + train.line2.iloc[0])) == key_number(train.key.iloc[0])
    model = load_chosen_model()
    export_results(model, test)
    export_model(model, len(train))
    export_couplets(test)
    export_seen(train)


if __name__ == '__main__':
    main()
