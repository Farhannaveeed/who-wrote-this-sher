"""Step 4: a closer look at the chosen model and two checks on the score."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.metrics import (ConfusionMatrixDisplay, accuracy_score, classification_report,
                             confusion_matrix, f1_score)
from sklearn.model_selection import StratifiedKFold

from src import config
from src.features import ghazal_folds, join_couplets, load_split, read_csv
from src.text_utils import clean
from src.train_models import load_chosen_model


def report(model, test):
    for k in (1, 3):
        part = join_couplets(test, k)
        pred = model.predict(part.text)
        print('Couplets in one text:', k)
        print(classification_report(part.poet, pred, labels=config.POETS, digits=2))

    # the plot is for three couplets
    cm = confusion_matrix(part.poet, pred, labels=config.POETS)
    pd.DataFrame(cm, index=config.POETS, columns=config.POETS).to_csv(config.RESULTS_DIR / 'confusion.csv')
    fig, ax = plt.subplots(figsize=(6, 5))
    ConfusionMatrixDisplay(cm, display_labels=config.POETS).plot(ax=ax, cmap='Greens', colorbar=False)
    plt.title('Chosen model with three couplets')
    plt.tight_layout()
    plt.savefig(config.PLOTS_DIR / 'confusion_chosen_model.png', dpi=150)
    plt.close()


def score_by_length(model, test):
    rows = []
    for k in range(1, 7):
        part = join_couplets(test, k)
        pred = model.predict(part.text)
        rows.append([k, len(part), accuracy_score(part.poet, pred),
                     f1_score(part.poet, pred, average='macro')])
    table = pd.DataFrame(rows, columns=['Couplets', 'Tests', 'Accuracy', 'Macro F1']).set_index('Couplets')
    table.round(4).to_csv(config.RESULTS_DIR / 'by_length.csv')
    print(table.round(3), '\n')

    table[['Accuracy', 'Macro F1']].plot(marker='o', figsize=(7, 3.8), color=['#1f5a5c', '#b98a3c'])
    plt.ylim(0, 1)
    plt.title('More couplets of the same ghazal')
    plt.tight_layout()
    plt.savefig(config.PLOTS_DIR / 'by_length.png', dpi=150)
    plt.close()


def top_words(model, n=8):
    # words with the highest weight for each poet
    names = model['features'].get_feature_names_out()
    is_word = np.array([x.startswith('tfidfvectorizer-1__') and ' ' not in x for x in names])
    top = {}
    for i, poet in enumerate(model.classes_):
        weights = np.where(is_word, model['model'].coef_[i], -np.inf)
        top[poet] = [names[j].split('__')[1] for j in weights.argsort()[::-1][:n]]
    table = pd.DataFrame(top)[config.POETS]
    table.to_csv(config.RESULTS_DIR / 'top_words.csv', index=False, encoding='utf-8-sig')


def cv_score(model, data, folds, k=1):
    acc, f1 = [], []
    for a, b in folds:
        part = join_couplets(data.iloc[b], k)
        fitted = clone(model).fit(data.text.iloc[a], data.poet.iloc[a])
        pred = fitted.predict(part.text)
        acc.append(accuracy_score(part.poet, pred))
        f1.append(f1_score(part.poet, pred, average='macro'))
    return [np.mean(acc), np.mean(f1)]


def split_checks(model, data):
    # a random split and leaving the pen names in both make the score look better than it is
    by_ghazal = ghazal_folds(data)
    random = StratifiedKFold(5, shuffle=True, random_state=config.SEED).split(data.text, data.poet)
    text = (data.line1 + ' ' + data.line2).apply(lambda t: clean(t, remove_names=False))
    with_names = data.assign(text=text)

    table = pd.DataFrame({
        'Split by ghazal, names removed (ours)': cv_score(model, data, by_ghazal),
        'Split by ghazal, names kept': cv_score(model, with_names, by_ghazal),
        'Random split, names removed': cv_score(model, data, random),
        'Split by ghazal, names removed, three couplets': cv_score(model, data, by_ghazal, k=3),
    }, index=['Accuracy', 'Macro F1']).T
    table.round(4).to_csv(config.RESULTS_DIR / 'split_checks.csv')
    print(table.round(3))


def main():
    _, test = load_split()
    model = load_chosen_model()
    report(model, test)
    score_by_length(model, test)
    top_words(model)
    split_checks(model, read_csv(config.MERGED_FILE))


if __name__ == '__main__':
    main()
