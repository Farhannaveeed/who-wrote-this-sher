"""Step 2: train and test split by ghazal, and the TF-IDF features."""
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_union

from src import config


def read_csv(path):
    return pd.read_csv(path, encoding='utf-8-sig', keep_default_na=False)


def ghazal_folds(data, seed=config.SEED):
    # couplets of one ghazal share the same ending, so a ghazal is never
    # partly in training and partly in testing
    split = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed)
    return list(split.split(data.text, data.poet, data.ghazal))


def join_couplets(data, k):
    # k couplets of the same ghazal in one text, left over couplets are dropped
    rows = []
    for (poet, _), g in data.groupby(['poet', 'ghazal'], sort=False):
        t = list(g.text)
        for i in range(0, len(t) - k + 1, k):
            rows.append([' '.join(t[i:i + k]), poet])
    return pd.DataFrame(rows, columns=['text', 'poet'])


def make_features():
    # words and word pairs, plus groups of 2 to 5 letters
    # letter groups that come only once are dropped
    words = TfidfVectorizer(ngram_range=(1, 2), token_pattern=r'\S+', sublinear_tf=True)
    letters = TfidfVectorizer(analyzer='char_wb', ngram_range=(2, 5), min_df=2, sublinear_tf=True)
    return make_union(words, letters)


def load_split():
    return read_csv(config.TRAIN_FILE), read_csv(config.TEST_FILE)


def main():
    data = read_csv(config.MERGED_FILE)
    train_idx, test_idx = ghazal_folds(data)[0]
    train, test = data.iloc[train_idx], data.iloc[test_idx]
    train.to_csv(config.TRAIN_FILE, index=False, encoding='utf-8-sig')
    test.to_csv(config.TEST_FILE, index=False, encoding='utf-8-sig')

    print('Train couplets:', len(train), ' Test couplets:', len(test))
    print('Ghazals in both:', len(set(train.ghazal) & set(test.ghazal)))
    features = make_features().fit(train.text)
    words, letters = [len(v.vocabulary_) for _, v in features.transformer_list]
    print('Word features:', words, ' Letter features:', letters)


if __name__ == '__main__':
    main()
