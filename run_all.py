"""Run all steps of the project in order: python run_all.py"""
import time

from src import data_pipeline, download, evaluate, export_web, features, train_models

STEPS = [
    ('Step 0: download the datasets', download),
    ('Step 1: clean and merge', data_pipeline),
    ('Step 2: split and features', features),
    ('Step 3: train and compare models', train_models),
    ('Step 4: evaluate the chosen model', evaluate),
    ('Step 5: export JSON for the website', export_web),
]

if __name__ == '__main__':
    for title, step in STEPS:
        print('\n' + title)
        start = time.time()
        step.main()
        print(f'({time.time() - start:.0f}s)')
