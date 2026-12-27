"""Step 0: download the two datasets into data/raw."""
import io
import urllib.request
import zipfile

from src import config


def fetch(url):
    with urllib.request.urlopen(url) as r:
        return r.read()


def main():
    folder1 = config.RAW_DIR / 'dataset1'
    folder1.mkdir(parents=True, exist_ok=True)
    for name in config.DATASET1.values():
        (folder1 / name).write_bytes(fetch(config.DATASET1_URL + name))
    print('Dataset 1:', len(config.DATASET1), 'poet files')

    archive = zipfile.ZipFile(io.BytesIO(fetch(config.DATASET2_URL)))
    total = 0
    for name in config.DATASET2.values():
        folder2 = config.RAW_DIR / 'dataset2' / name
        folder2.mkdir(parents=True, exist_ok=True)
        # only the files in urdu script are needed
        files = sorted(f for f in archive.namelist()
                       if f.startswith(f'dataset/{name}/ur/')
                       and not f.endswith('/') and not f.split('/')[-1].startswith('.'))
        for n, f in enumerate(files, 1):
            (folder2 / f'{n:03d}.txt').write_bytes(archive.read(f))
        total += len(files)
    print('Dataset 2:', total, 'ghazal files')


if __name__ == '__main__':
    main()
