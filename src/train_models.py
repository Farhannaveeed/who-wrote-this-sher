"""Step 3: train five models on the same split and compare them.

notebooks/model_comparison.ipynb is this same step with the tables and charts shown.
"""
import json
import pickle

import pandas as pd
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, log_loss, precision_score, recall_score
from sklearn.model_selection import GridSearchCV, cross_val_predict
from sklearn.naive_bayes import MultinomialNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from src import config
from src.features import ghazal_folds, join_couplets, load_split, make_features

BASELINE = 'Always Mir (baseline)'

# model and the values tried for its main setting
MODELS = {
    'Naive Bayes': (MultinomialNB(), {'alpha': [0.001, 0.01, 0.05, 0.1, 0.5]}),
    'KNN': (KNeighborsClassifier(metric='cosine', weights='distance'),
            {'n_neighbors': [3, 5, 9, 15]}),
    'Random Forest': (RandomForestClassifier(n_estimators=200, class_weight='balanced',
                                             random_state=config.SEED),
                      {'min_samples_leaf': [2, 5]}),
    'Logistic Regression': (LogisticRegression(class_weight='balanced', max_iter=1000),
                            {'C': [1, 3, 10]}),
    'Linear SVM': (LinearSVC(class_weight='balanced', random_state=config.SEED),
                   {'C': [0.03, 0.1, 0.3, 1]}),
}


def make_pipeline(model):
    return Pipeline([('features', make_features()), ('model', model)])


def tune(name, train, folds):
    # try every value with cross validation on the training set and keep the best one
    model, params = MODELS[name]
    grid = {f'model__{k}': v for k, v in params.items()}
    search = GridSearchCV(make_pipeline(model), grid, scoring='f1_macro', cv=folds, n_jobs=-1)
    search.fit(train.text, train.poet)
    best = {k.replace('model__', ''): v for k, v in search.best_params_.items()}
    return search.best_estimator_, best, search.best_score_


def validation_log_loss(model, train, folds):
    # Linear SVM gives no probabilities, so it has no log loss
    if not hasattr(model, 'predict_proba'):
        return None
    proba = cross_val_predict(clone(model), train.text, train.poet, cv=folds,
                              method='predict_proba', n_jobs=-1)
    return log_loss(train.poet, proba, labels=model.classes_)


def choose_model(validation):
    # models within 0.02 of the best macro F1 are treated as equal,
    # then the one with the lowest log loss is taken
    best = validation['CV macro F1'].max()
    close = validation[validation['CV macro F1'] >= best - 0.02]
    return close['CV log loss'].astype(float).idxmin()


def add_baseline(trained, train):
    baseline = DummyClassifier(strategy='most_frequent').fit(train.text, train.poet)
    return {BASELINE: baseline, **trained}


def compare(models, test):
    rows = {}
    for name, model in models.items():
        pred = model.predict(test.text)
        rows[name] = {
            'Accuracy': accuracy_score(test.poet, pred),
            'Precision': precision_score(test.poet, pred, average='macro', zero_division=0),
            'Recall': recall_score(test.poet, pred, average='macro'),
            'Macro F1': f1_score(test.poet, pred, average='macro'),
        }
        if name != BASELINE and hasattr(model, 'predict_proba'):
            rows[name]['Log loss'] = log_loss(test.poet, model.predict_proba(test.text),
                                              labels=model.classes_)
    return pd.DataFrame(rows).T


def f1_per_poet(trained, test):
    return pd.DataFrame({
        name: f1_score(test.poet, model.predict(test.text), labels=config.POETS, average=None)
        for name, model in trained.items()
    }, index=config.POETS).T


def merge_effect(trained, train, test):
    # every model is trained again on the training couplets of dataset 1 only,
    # with the same settings, and tested on the same test couplets
    only_first = train[train.source == 1]
    four = test[test.poet.isin(config.DATASET1)]
    rows = {}
    for name, model in trained.items():
        first = clone(model).fit(only_first.text, only_first.poet)
        rows[name] = {
            'All poets, dataset 1': accuracy_score(test.poet, first.predict(test.text)),
            'All poets, merged': accuracy_score(test.poet, model.predict(test.text)),
            'First four poets, dataset 1': accuracy_score(four.poet, first.predict(four.text)),
            'First four poets, merged': accuracy_score(four.poet, model.predict(four.text)),
        }
    return pd.DataFrame(rows).T


def save(trained, best_params, chosen, validation, one, three, per_poet, merge_one, merge_three):
    for name, model in trained.items():
        with open(config.MODELS_DIR / f"{name.replace(' ', '_').lower()}.pkl", 'wb') as f:
            pickle.dump(model, f)
    validation.round(4).to_csv(config.RESULTS_DIR / 'validation.csv')
    one.round(4).to_csv(config.RESULTS_DIR / 'comparison_1_couplet.csv')
    three.round(4).to_csv(config.RESULTS_DIR / 'comparison_3_couplets.csv')
    per_poet.round(4).to_csv(config.RESULTS_DIR / 'f1_per_poet.csv')
    merge_one.round(4).to_csv(config.RESULTS_DIR / 'merge_effect_1_couplet.csv')
    merge_three.round(4).to_csv(config.RESULTS_DIR / 'merge_effect_3_couplets.csv')
    with open(config.RESULTS_DIR / 'best_params.json', 'w') as f:
        json.dump({'chosen_model': chosen, 'params': best_params}, f, indent=2)


def load_chosen_model():
    with open(config.RESULTS_DIR / 'best_params.json') as f:
        chosen = json.load(f)['chosen_model']
    with open(config.MODELS_DIR / f"{chosen.replace(' ', '_').lower()}.pkl", 'rb') as f:
        return pickle.load(f)


def main():
    train, test = load_split()
    folds = ghazal_folds(train, seed=1)

    trained, best_params, rows = {}, {}, {}
    for name in MODELS:
        trained[name], best_params[name], score = tune(name, train, folds)
        rows[name] = {'CV macro F1': score,
                      'CV log loss': validation_log_loss(trained[name], train, folds)}
        print(f'{name:20s} {best_params[name]}  macro F1 {score:.3f}')
    validation = pd.DataFrame(rows).T
    chosen = choose_model(validation)
    print('Chosen model:', chosen)

    test3 = join_couplets(test, 3)
    models = add_baseline(trained, train)
    one, three = compare(models, test), compare(models, test3)
    print('\nOne couplet\n', one.round(3))
    print('\nThree couplets\n', three.round(3))
    merge_one, merge_three = merge_effect(trained, train, test), merge_effect(trained, train, test3)
    print('\nWithout and with dataset 2, three couplets\n', merge_three.round(3))
    save(trained, best_params, chosen, validation, one, three, f1_per_poet(trained, test3),
         merge_one, merge_three)


if __name__ == '__main__':
    main()
