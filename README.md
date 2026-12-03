# Maze Dream · Gobbo

Canzoniere da palco per i **Maze Dream**: i testi delle canzoni a tutto schermo
sul tablet, grandi e leggibili, con le scalette dei concerti. Sito statico
(HTML + CSS + JavaScript, niente framework e niente backend) che gira su GitHub
Pages e funziona anche **offline**. Il JavaScript è scritto "alla vecchia"
apposta per girare anche sul vecchio tablet Samsung (Firefox 52, Android 4).

Nel canzoniere ci sono due sezioni:

- **Originali Maze Dream** → `canzoni/originali/`
- **Cover** → `canzoni/cover/`

## Uso sul palco

- **Canzoni**: elenco con ricerca (titolo, artista e anche dentro il testo).
  Un tocco apre il gobbo; il **+** aggiunge la canzone alla scaletta corrente
  (✓ la toglie).
- **Scalette**: *+ Nuova* (es. "Concerto 12/12"), poi aggiungi le canzoni dal
  fondo della pagina; ▲ ▼ cambiano l'ordine, ✕ toglie. *▶ Inizia dalla prima*
  apre il gobbo sulla prima canzone e da lì si va avanti in ordine. Le scalette
  restano salvate sul dispositivo (vanno create sul tablet).
- **Gobbo**:
  - *Adatta* (predefinito): sceglie il carattere più grande con cui la canzone
    sta **tutta nello schermo senza scorrere**, su 1, 2 o 3 colonne a seconda
    della larghezza (tablet orizzontale → di solito 2 colonne). A− / A+
    cambiano il massimo.
  - Senza *Adatta*: carattere fisso e si scorre; ▶ fa partire lo scorrimento
    automatico, con la velocità sul cursore.
  - **Un tocco sul testo** nasconde le barre (ancora più spazio per le
    parole); un altro tocco le rimette.
  - **Canzone successiva/precedente**: i pulsanti in basso (con il titolo della
    prossima), oppure **scorrendo col dito a sinistra/destra**.
  - **Pedaliera Bluetooth / tastiera**: → e ← cambiano canzone; PagGiù, spazio
    e ↓ scorrono e, arrivati in fondo, passano alla canzone dopo (PagSu e ↑ al
    contrario). Esc torna all'elenco, `F` Adatta, `S` scorrimento, `B` barre,
    `+`/`-` carattere.
  - Ritornelli segnati dall'etichetta CHORUS e da una riga violetta a sinistra
    (il testo resta bianco), strofe senza etichetta, ripetizioni (`x2`) come
    piccolo badge.
  - Lo **schermo resta acceso** mentre il gobbo è aperto (Wake Lock; sul
    Firefox vecchio con un video invisibile, che parte al primo tocco).
  - Pulsante **schermo intero** e tema scuro (predefinito, per il palco) o chiaro.

### Sul tablet

1. Apri il sito con la rete attiva: <https://skepticowl.github.io/maze_dream/>.
2. Firefox: menu ⋮ → *Pagina* → *Aggiungi collegamento alla schermata Home*
   (Chrome: *Installa app* / *Aggiungi a schermata Home*).
3. Da quel momento funziona anche senza rete. Quando c'è rete prende da solo
   le canzoni aggiornate: **prima del concerto aprilo una volta col Wi-Fi**.

Consigli per il concerto: luminosità al massimo, rotazione bloccata
(orizzontale = 2 colonne), notifiche silenziate, batteria carica.

## Le canzoni

Ogni canzone è un `.txt` in UTF-8:

```
# Meant to be
Accordi: Am C F
Tonalità: Am
BPM: 92
Note: attacca solo voce

[Verse 1]
As daylight dies,
I watch the sun set down and I embrace the fading light

[Chorus] x2
Someday I'll know
```

- `# Titolo` in prima riga (facoltativo: altrimenti si usa il nome del file).
- Le righe `Chiave: valore` subito sotto (Artista, Accordi, Tonalità, BPM,
  Note) compaiono sotto il titolo; sono tutte facoltative.
- `[Qualcosa]` inizia una sezione. Quelle con *Chorus*/*Ritornello* sono
  evidenziate (etichetta e riga violetta); le etichette *Verse*/*Strofa* non
  si mostrano. Testo dopo la parentesi
  (`[Chorus] x2`) resta nell'etichetta.
- `x2`, `x 4`, `(x2)` in fondo a una riga diventano il badge ×2.
- `*parole*` = corsivo (come nel documento Word). `**parole**` (grassetto nel
  Word) resta nel file ma nell'app appare normale.
- **Originali**: `canzoni/originali/NN - Titolo.txt` (il numero è solo
  l'ordine del documento Word: nell'app le canzoni sono in ordine alfabetico).
- **Cover**: `canzoni/cover/Artista - Titolo.txt` (oppure una riga
  `Artista:` nel file). Anche queste in ordine alfabetico per titolo.
- I file che iniziano con `_` sono ignorati (per nascondere una canzone).

### Aggiornare il sito

Dopo aver aggiunto o modificato dei txt, doppio clic su **`tools\aggiorna.bat`**:
scarica gli aggiornamenti, rigenera `songs.json` (`python tools/build.py`),
fa commit e push. GitHub Pages si aggiorna dopo un paio di minuti.

Per reimportare le originali dal documento Word, **trascina il `.docx` sopra
`tools\aggiorna.bat`** (oppure `python tools/importa_docx.py "X:\REC\J&J\Tablet_songs.docx"`).
Nel docx ogni canzone inizia con il titolo in grassetto (eventuali accordi tra
quadre dopo il titolo: `Meant to be [Am-C-F]`); i file con lo stesso titolo
vengono sovrascritti, quindi le modifiche fatte a mano ai txt si perdono.

Prova in locale: `python -m http.server 8000` e apri <http://localhost:8000>.

## File

| File | A cosa serve |
| --- | --- |
| `canzoni/` | Le canzoni (`originali/`, `cover/`) |
| `songs.json` | **Generato** da `tools/build.py`: non modificarlo a mano |
| `index.html`, `app.js`, `style.css` | L'app |
| `sw.js`, `manifest.webmanifest`, `icons/` | App installabile e offline |
| `tools/build.py` | `canzoni/` → `songs.json` |
| `tools/importa_docx.py` | Documento Word → `canzoni/originali/` |
| `tools/aggiorna.bat` | Aggiornamento con un doppio clic |
| `tools/icone.py` | Rigenera le icone (serve Pillow) |
