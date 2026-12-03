"""Genera songs.json dalle canzoni in canzoni/originali e canzoni/cover.

Uso:
    python tools/build.py

Formato dei file .txt (UTF-8; vanno bene anche cp1252 e UTF-16):

    # Titolo
    Artista: Nome artista        (solo per le cover; facoltativo)
    Accordi: Am C F              (facoltativo)
    Tonalità: Am                 (facoltativo)
    BPM: 92                      (facoltativo)
    Note: attacca la batteria    (facoltativo)

    [Verse 1]
    testo...

- La prima riga "# Titolo" è facoltativa: senza, il titolo viene dal nome del
  file ("03 - Titolo.txt" -> "Titolo"; per le cover "Artista - Titolo.txt").
- Le righe "Chiave: valore" in cima (prima della prima riga vuota) sono le
  informazioni della canzone; tutto il resto è il testo.
- Il numero davanti al nome del file ("03 - ") decide l'ordine nell'elenco e
  non fa parte del titolo.
- I file che iniziano con "_" vengono ignorati.
Solo libreria standard di Python.
"""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'canzoni'
OUT = ROOT / 'songs.json'
TYPES = [('originali', 'originale'), ('cover', 'cover')]
BAND = 'Maze Dream'
META = {
    'artista': 'artist', 'artist': 'artist',
    'accordi': 'chords', 'chords': 'chords',
    'tonalita': 'key', 'key': 'key',
    'bpm': 'bpm', 'tempo': 'bpm',
    'note': 'note', 'notes': 'note',
    'durata': 'duration',
}


def read_text(p):
    raw = p.read_bytes()
    if raw.startswith(b'\xff\xfe') or raw.startswith(b'\xfe\xff'):
        text = raw.decode('utf-16')
    else:
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = raw.decode('cp1252')
    return text.replace('\r\n', '\n').replace('\r', '\n')


def fold(s):
    s = unicodedata.normalize('NFD', s)
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()


def slug(s):
    s = re.sub(r'[^a-z0-9]+', '-', fold(s)).strip('-')
    return s or 'canzone'


def parse(p, kind):
    stem = p.stem
    m = re.match(r'^(\d+)\s*[-–.]?\s*(.*)$', stem)
    order = int(m.group(1)) if m and m.group(2) else None
    name = m.group(2) if order is not None else stem
    artist, title = (BAND, name) if kind == 'originale' else (None, name)
    if kind == 'cover':
        parts = re.split(r'\s+[-–]\s+', name, maxsplit=1)
        if len(parts) == 2:
            artist, title = parts[0].strip(), parts[1].strip()

    lines = read_text(p).split('\n')
    info = {}
    i = 0
    while i < len(lines) and not lines[i].strip():
        i += 1
    if i < len(lines) and lines[i].startswith('# '):
        title = lines[i][2:].strip()
        i += 1
    while i < len(lines) and lines[i].strip():
        mm = re.match(r'^\s*([^:\[\]]{2,20}):\s*(.*)$', lines[i])
        key = META.get(fold(mm.group(1)).strip()) if mm else None
        if not key:
            break
        info[key] = mm.group(2).strip()
        i += 1
    body = lines[i:]
    while body and not body[0].strip():
        body.pop(0)
    while body and not body[-1].strip():
        body.pop()
    body = [ln.rstrip() for ln in body]

    if 'artist' in info:
        artist = info.pop('artist')
    song = {
        'id': ('o-' if kind == 'originale' else 'c-') + slug(title if kind == 'originale' else (artist or '') + ' ' + title),
        'type': kind,
        'title': title,
        'artist': artist or '',
        'file': p.relative_to(ROOT).as_posix(),
        'text': '\n'.join(body),
    }
    song.update(info)
    song['_order'] = order
    return song


def main():
    songs, warnings = [], []
    for folder, kind in TYPES:
        d = SRC / folder
        if not d.is_dir():
            continue
        group = []
        for p in sorted(d.glob('*.txt')):
            if p.name.startswith('_'):
                continue
            s = parse(p, kind)
            if not s['text'].strip():
                warnings.append('%s: nessun testo' % s['file'])
            if kind == 'cover' and not s['artist']:
                warnings.append('%s: manca l\'artista (scrivi "Artista - Titolo.txt" o una riga "Artista:")' % s['file'])
            group.append(s)
        if kind == 'originale':
            group.sort(key=lambda s: (s['_order'] is None, s['_order'] or 0, fold(s['title'])))
        else:
            group.sort(key=lambda s: (fold(s['artist']), fold(s['title'])))
        songs.extend(group)

    seen = {}
    for s in songs:
        if s['id'] in seen:
            n = 2
            while '%s-%d' % (s['id'], n) in seen:
                n += 1
            warnings.append('%s e %s hanno lo stesso titolo' % (seen[s['id']], s['file']))
            s['id'] = '%s-%d' % (s['id'], n)
        seen[s['id']] = s['file']
        del s['_order']

    payload = json.dumps(songs, ensure_ascii=False, sort_keys=True)
    data = {
        'band': BAND,
        'version': hashlib.sha1(payload.encode('utf-8')).hexdigest()[:10],
        'songs': songs,
    }
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')

    n_o = sum(1 for s in songs if s['type'] == 'originale')
    print('songs.json: %d originali, %d cover (versione %s)' % (n_o, len(songs) - n_o, data['version']))
    for w in warnings:
        print('  ATTENZIONE:', w)


if __name__ == '__main__':
    sys.exit(main())
