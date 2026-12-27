import re

from src.config import PEN_NAMES


def clean(text, remove_names=True):
    text = text.replace('ي', 'ی').replace('ك', 'ک')
    text = re.sub('[\u0610-\u061a\u064b-\u065f\u0670]', '', text)   # zabar, zer, pesh etc
    text = re.sub('[^\u0621-\u06d3 ]', ' ', text)                    # punctuation, digits, english
    words = text.split()
    if remove_names:
        words = [w for w in words if w not in PEN_NAMES]
    return ' '.join(words)


def make_key(text):
    # same couplet can be typed with different spaces or hamza in the two datasets
    text = clean(text, remove_names=False).replace('ں', 'ن')
    return re.sub('[ آأإئءؤۂۓہھ]', '', text)
