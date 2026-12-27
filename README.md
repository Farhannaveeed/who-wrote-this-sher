# Who Wrote This Sher?

Identifying Urdu poets from their couplets. CS-245 Machine Learning project, BSCS-14D, Fall 2026.

Farhan Naveed and Esha Abdullah

Website: https://who-wrote-this-sher-virid.vercel.app/

## Problem

Urdu couplets are often shared online without the poet's name or with the wrong name.

**Question:** given one or more couplets of a ghazal, which of six poets wrote them?

**Task:** classification with six classes: Mir, Ghalib, Iqbal, Faiz, Dagh and Firaq.

**Output:** the name of the poet and a probability for each of the six.

## Project layout

```
src/config.py                     paths, dataset links and poets
src/download.py                   step 0: download both datasets -> data/raw/
src/text_utils.py                 cleaning functions used in step 1
src/data_pipeline.py              step 1: clean and merge -> data/processed/merged.csv
src/features.py                   step 2: split by ghazal and TF-IDF features -> train.csv, test.csv
src/train_models.py               step 3: five models and a baseline on the same split -> results/
notebooks/model_comparison.ipynb  step 3 as a notebook, with all tables and charts
src/evaluate.py                   step 4: closer look at the chosen model -> results/
src/export_web.py                 step 5: JSON for the website -> web/data/
run_all.py                        runs steps 0 to 5 in order
web/index.html, web/tool.js       page that finds the poet
web/results.html, web/method.html results and method pages, filled by web/results.js
web/model.js                      the TF-IDF and Logistic Regression steps in JavaScript
```

## Results

The full comparison is in [notebooks/model_comparison.ipynb](notebooks/model_comparison.ipynb) with outputs.

| Model | Accuracy, 1 couplet | Macro F1, 1 couplet | Accuracy, 3 couplets | Macro F1, 3 couplets |
|---|---|---|---|---|
| Always Mir (baseline) | 0.390 | 0.093 | 0.388 | 0.093 |
| Naive Bayes | 0.673 | 0.582 | 0.818 | 0.755 |
| KNN | 0.566 | 0.440 | 0.599 | 0.484 |
| Random Forest | 0.485 | 0.415 | 0.605 | 0.508 |
| **Logistic Regression (chosen)** | 0.661 | 0.571 | 0.816 | 0.749 |
| Linear SVM | 0.675 | 0.583 | 0.818 | 0.753 |

The top three are almost the same. Logistic Regression is chosen because it had the lowest log loss in cross validation, so its probabilities are the most reliable, and the website shows probabilities.

Over 5 folds Logistic Regression gets 63.9% with one couplet and 78.2% with three, so this test set is a little easier than average.

## How to run

Run these from the main folder. The full run takes about 5 minutes.

```
pip install -r requirements.txt
python run_all.py
python -m http.server 8000 -d web
```

Then open http://localhost:8000. One step can also be run alone, for example `python -m src.train_models`.

To run the notebook, run steps 0 to 2 first and then open `notebooks/model_comparison.ipynb` in VS Code or Jupyter. It also runs on [Google Colab](https://colab.research.google.com/github/Farhannaveeed/who-wrote-this-sher/blob/main/notebooks/model_comparison.ipynb), where the first cell gets the project and the data. The scikit-learn version is fixed in `requirements.txt` because Random Forest gives slightly different scores in other versions.

## Datasets

1. [Poet-Ghazal-Dataset](https://github.com/Fizza-Rubab/Poet-Ghazal-Dataset) by Fizza Rubab. We use Mir, Ghalib, Iqbal and Faiz.
2. [urdu_ghazals_rekhta](https://github.com/amir9ume/urdu_ghazals_rekhta) by Amir Raza. We use the same four poets, and Dagh and Firaq.

Both were collected from rekhta.org. The raw datasets are not in this repository, step 0 downloads them.

The files are read as pairs of lines, cleaned and joined. Couplets that are in both datasets are kept once. This gives 7,610 couplets from 885 ghazals. For the first four poets the second dataset adds only 33 new couplets. Its main use is the two extra poets, which add 1,452.

### What the merge adds

Every model was trained again on dataset 1 only and tested on the same test ghazals. Accuracy with three couplets:

| Model | All six poets, dataset 1 only | All six poets, merged | First four poets, dataset 1 only | First four poets, merged |
|---|---|---|---|---|
| Naive Bayes | 0.718 | 0.818 | 0.903 | 0.883 |
| KNN | 0.599 | 0.599 | 0.752 | 0.682 |
| Random Forest | 0.583 | 0.605 | 0.733 | 0.680 |
| Logistic Regression | 0.714 | 0.816 | 0.897 | 0.872 |
| Linear SVM | 0.714 | 0.818 | 0.897 | 0.872 |

Without dataset 2 the models never learn Dagh and Firaq, so they always get them wrong. On the first four poets alone the accuracy goes down, because there are two more names to confuse them with.

## Limitations

- Any other poet still gets one of the six names.
- Dagh and Faiz are often missed. Dagh is found only 45% of the time even with three couplets.
- A whole ghazal goes to training or to testing. A random split shows 75.8% with one couplet, but only because couplets of one ghazal share the same ending.
- The random button on the website does not show Faiz and Firaq because their poems are still under copyright.

The fonts in `web/fonts` are Noto Nastaliq Urdu and Alegreya, both under the SIL Open Font License.
