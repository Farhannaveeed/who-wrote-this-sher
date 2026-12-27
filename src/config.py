from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'data' / 'raw'
PROCESSED_DIR = ROOT / 'data' / 'processed'
MERGED_FILE = PROCESSED_DIR / 'merged.csv'
TRAIN_FILE = PROCESSED_DIR / 'train.csv'
TEST_FILE = PROCESSED_DIR / 'test.csv'
RESULTS_DIR = ROOT / 'results'
PLOTS_DIR = RESULTS_DIR / 'plots'
MODELS_DIR = RESULTS_DIR / 'models'
WEB_DATA_DIR = ROOT / 'web' / 'data'

SEED = 42
POETS = ['Mir', 'Ghalib', 'Iqbal', 'Faiz', 'Dagh', 'Firaq']

for folder in (RAW_DIR, PROCESSED_DIR, PLOTS_DIR, MODELS_DIR, WEB_DATA_DIR):
    folder.mkdir(parents=True, exist_ok=True)

# fixed versions of both repositories so the numbers stay the same
DATASET1_URL = 'https://raw.githubusercontent.com/Fizza-Rubab/Poet-Ghazal-Dataset/02156a01859371ed8c54f57d316e2c9b76326119/poetry/'
DATASET2_URL = 'https://raw.githubusercontent.com/amir9ume/urdu_ghazals_rekhta/b805c0db2f8cf8d46d6243d0dbbcc85e94b852a4/dataset/dataset.zip'

# dataset 1 has one file per poet
DATASET1 = {
    'Mir': 'mir_taqi_mir.txt',
    'Ghalib': 'mirza_ghalib.txt',
    'Iqbal': 'allama_iqbal.txt',
    'Faiz': 'faiz_ahmad_faiz.txt',
}

# dataset 2 has one folder per poet and one file per ghazal
DATASET2 = {
    'Mir': 'meer-taqi-meer',
    'Ghalib': 'mirza-ghalib',
    'Iqbal': 'allama-iqbal',
    'Faiz': 'faiz-ahmad-faiz',
    'Dagh': 'dagh-dehlvi',
    'Firaq': 'firaq-gorakhpuri',
}

# poets put their own name in the last couplet, so these words are removed
PEN_NAMES = ['میر', 'غالب', 'اسد', 'اقبال', 'فیض', 'داغ', 'فراق']
