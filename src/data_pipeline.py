"""Step 1: read both datasets, clean and merge them, save data/processed/merged.csv."""
import pandas as pd

from src import config
from src.text_utils import clean, make_key

COLUMNS = ['line1', 'line2', 'poet', 'ghazal', 'source']


def read_lines(path, encoding):
    text = path.read_text(encoding=encoding)
    return [line.strip() for line in text.split('\n') if line.strip()]


def same_rhyme(a, b):
    return a == b or a[-2:] == b[-2:]


def load_dataset1():
    # there is no gap between ghazals in these files
    # all couplets of a ghazal end in the same rhyme, so a new rhyme means a new ghazal
    rows = []
    for poet, name in config.DATASET1.items():
        lines = read_lines(config.RAW_DIR / 'dataset1' / name, 'utf-16')
        ghazal = 0
        last = None
        for i in range(0, len(lines) - 1, 2):
            end = clean(lines[i + 1], remove_names=False).split()[-1]
            if last is None or not same_rhyme(end, last):
                ghazal += 1
            last = end
            rows.append([lines[i], lines[i + 1], poet, f'd1_{poet}_{ghazal}', 1])
    return pd.DataFrame(rows, columns=COLUMNS)


def load_dataset2():
    rows = []
    for poet, name in config.DATASET2.items():
        files = sorted((config.RAW_DIR / 'dataset2' / name).glob('*.txt'))
        for n, path in enumerate(files, 1):
            lines = read_lines(path, 'utf-8')
            for i in range(0, len(lines) - 1, 2):
                rows.append([lines[i], lines[i + 1], poet, f'd2_{poet}_{n}', 2])
    return pd.DataFrame(rows, columns=COLUMNS)


def merge(d1, d2):
    data = pd.concat([d1, d2], ignore_index=True)
    data['key'] = (data.line1 + ' ' + data.line2).apply(make_key)

    # if a couplet is in both datasets then its two ghazal ids are the same ghazal
    parent = {g: g for g in data.ghazal}

    def find(g):
        while parent[g] != g:
            g = parent[g]
        return g

    for _, ids in data.groupby('key').ghazal:
        ids = list(ids)
        for other in ids[1:]:
            parent[find(other)] = find(ids[0])
    data['ghazal'] = data.ghazal.apply(find)

    data = data.drop_duplicates('key').reset_index(drop=True)
    data['text'] = (data.line1 + ' ' + data.line2).apply(clean)
    return data


def main():
    d1, d2 = load_dataset1(), load_dataset2()
    data = merge(d1, d2)
    data.to_csv(config.MERGED_FILE, index=False, encoding='utf-8-sig')

    table = pd.DataFrame({
        'dataset 1': d1.poet.value_counts(),
        'dataset 2': d2.poet.value_counts(),
        'merged': data.poet.value_counts(),
        'added by dataset 2': data[data.source == 2].poet.value_counts(),
    }).reindex(config.POETS).fillna(0).astype(int)
    table.loc['Total'] = table.sum()
    table.to_csv(config.RESULTS_DIR / 'merge_summary.csv')
    print(table)
    print('Ghazals:', data.ghazal.nunique())


if __name__ == '__main__':
    main()
