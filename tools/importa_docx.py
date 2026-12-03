"""Importa le canzoni originali da un file Word (.docx) nella cartella canzoni/originali.

Uso:
    python tools/importa_docx.py "X:\\REC\\J&J\\Tablet_songs.docx"

Come legge il documento:
- una nuova canzone comincia con una riga in grassetto che non è una sezione
  tra parentesi quadre ([Verse 1], [Chorus]...) e che segue una riga vuota
  (o è la prima del documento);
- se il titolo finisce con degli accordi tra quadre ("Meant to be [Am-C-F]")
  diventano la riga "Accordi:";
- le parti in grassetto dentro il testo restano in grassetto (**così**),
  quelle in corsivo in corsivo (*così*).

Ogni canzone diventa "NN - Titolo.txt" (NN = ordine nel documento). I file
già presenti con lo stesso titolo vengono sovrascritti; gli altri restano.
Solo libreria standard di Python.
"""
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / 'canzoni' / 'originali'


IT_OPEN, IT_CLOSE = '\x01', '\x02'  # segni provvisori del corsivo


def is_on(rpr, tag):
    if rpr is None:
        return False
    e = rpr.find(W + tag)
    return e is not None and e.get(W + 'val') not in ('0', 'false')


def is_bold(rpr):
    return is_on(rpr, 'b')


def paragraphs(path):
    """Ogni paragrafo come lista di (grassetto, testo)."""
    root = ET.fromstring(zipfile.ZipFile(path).read('word/document.xml'))
    for p in root.iter(W + 'p'):
        runs = []
        for r in p.iter(W + 'r'):
            bold = is_bold(r.find(W + 'rPr'))
            text = ''
            for x in r:
                if x.tag == W + 't':
                    text += x.text or ''
                elif x.tag == W + 'tab':
                    text += '\t'
                elif x.tag in (W + 'br', W + 'cr'):
                    text += '\n'
            if text and is_on(r.find(W + 'rPr'), 'i'):
                text = IT_OPEN + text + IT_CLOSE  # corsivo: segnato qui, diventa *...* in to_line
            if text:
                runs.append((bold, text))
        yield runs


def clean(s):
    return (s.replace('\u2019', "'").replace('\u2018', "'")
             .replace('\u201c', '"').replace('\u201d', '"')
             .replace('\u00a0', ' ').replace('\u2026', '...'))


def to_line(runs):
    """Testo con il grassetto segnato da **...**, senza spazi in fondo."""
    # unisce i pezzi vicini con lo stesso stile
    merged = []
    for b, t in runs:
        if merged and merged[-1][0] == b:
            merged[-1][1] += t
        else:
            merged.append([b, t])
    out = ''
    for b, t in merged:
        t = clean(t)
        if b and t.strip():
            lead = t[:len(t) - len(t.lstrip())]
            trail = t[len(t.rstrip()):]
            out += lead + '**' + t.strip() + '**' + trail
        else:
            out += t
    # corsivo: pezzi vicini uniti, spazi fuori dagli asterischi
    out = out.replace(IT_CLOSE + IT_OPEN, '')
    out = re.sub(IT_OPEN + r'(\s*)', lambda m: m.group(1) + IT_OPEN, out)
    out = re.sub(r'(\s*)' + IT_CLOSE, lambda m: IT_CLOSE + m.group(1), out)
    out = out.replace(IT_OPEN + IT_CLOSE, '')
    out = out.replace(IT_OPEN, '*').replace(IT_CLOSE, '*')
    return out.rstrip()


def plain(runs):
    return clean(''.join(t for _, t in runs)).replace(IT_OPEN, '').replace(IT_CLOSE, '').strip()


def split_songs(paras):
    songs, cur, prev_blank = [], None, True
    for runs in paras:
        text = plain(runs)
        all_bold = bool(text) and all(b for b, t in runs if t.strip())
        first_bold = bool(runs) and runs[0][0]
        starts = (text and prev_blank and first_bold and not text.startswith('[')
                  and (all_bold or re.search(r'\[[^\]]*\]\s*$', text)))
        if starts:
            cur = {'title_runs': runs, 'lines': []}
            songs.append(cur)
        elif cur is not None:
            if '\n' in ''.join(t for _, t in runs):
                for part in to_line(runs).split('\n'):
                    cur['lines'].append(part.rstrip())
            else:
                cur['lines'].append(to_line(runs))
        # un paragrafo che finisce con un a capo (o salto pagina) vale come riga vuota
        prev_blank = not ''.join(t for _, t in runs).split('\n')[-1].strip()
    return songs


def song_text(song):
    title = plain(song['title_runs'])
    chords = ''
    m = re.match(r'^(.*?)\s*\[([^\]]*)\]\s*$', title)
    if m:
        title, chords = m.group(1).strip(), m.group(2).strip()
        chords = re.sub(r'\s*-\s*', ' ', chords)
    lines = song['lines']
    # niente righe vuote all'inizio e alla fine, al massimo una di fila
    body = []
    for ln in lines:
        ln = re.sub(r'^\*\*\s*\*\*$', '', ln)
        if not ln.strip():
            if body and body[-1] != '':
                body.append('')
        else:
            body.append(ln)
    while body and body[-1] == '':
        body.pop()
    # le intestazioni di sezione non servono in grassetto: lo stile lo mette l'app
    body = [re.sub(r'^\*\*(\[[^\]]*\][^*]*)\*\*$', r'\1', ln) for ln in body]
    head = ['# ' + title]
    if chords:
        head.append('Accordi: ' + chords)
    return title, '\n'.join(head) + '\n\n' + '\n'.join(body) + '\n'


def safe_name(s):
    return re.sub(r'[\\/:*?"<>|]', '', s).strip()


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    src = Path(sys.argv[1])
    songs = split_songs(paragraphs(src))
    if not songs:
        print('Nessuna canzone trovata in', src)
        sys.exit(1)
    DEST.mkdir(parents=True, exist_ok=True)
    existing = {re.sub(r'^\d+\s*-\s*', '', p.stem).lower(): p for p in DEST.glob('*.txt')}
    for i, song in enumerate(songs, 1):
        title, text = song_text(song)
        old = existing.get(title.lower())
        if old:
            old.unlink()
        name = '%02d - %s.txt' % (i, safe_name(title))
        with open(DEST / name, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
        print('  ', name, '(%d righe)' % text.count('\n'))
    print('%d canzoni importate in %s' % (len(songs), DEST))


if __name__ == '__main__':
    main()
