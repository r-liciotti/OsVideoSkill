# Voce, musica ed effetti sonori

Si decidono **caso per caso**, mai a priori. Claude propone con un motivo, l'utente conferma o cambia. Le decisioni vanno nel registro (`nota utente`).

## Quando sì e quando no

| Situazione | Voce | Musica | Effetti |
|---|---|---|---|
| Corso istituzionale o obbligatorio (sicurezza, privacy, normative) | sì | nessuna, o appena accennata | no, o solo ai passaggi di scena |
| Guida pratica, tono colloquiale (come si usa una piattaforma, un processo) | sì | sottofondo leggero | pochi, ai passaggi e nei momenti forti |
| Presentazione energica (lancio, novità, evento) | sì o no | ritmata (i brani `bgm/…` di os-engine) | sì, con misura |
| Video senza voce (HeyGen non disponibile o non voluto) | no | quasi sempre sì: senza voce né musica il video è muto | sì, aiutano a seguire i passaggi |

Domande che aiutano: chi guarda e dove (in ufficio con le casse, su un telefono senza audio)? Il tono è serio o leggero? Il cliente ha un brano o un marchio sonoro suo?

## Musica

Da dove arriva, in quest'ordine:

1. **Brano dell'utente:** `node strumenti/musica.mjs utente <corso>/<lezione> <file> --titolo "…" [--autore "…"] [--licenza "…"]`. Chiedere sempre se ha i diritti per usarlo; la licenza predefinita è «fornita dall'utente».
2. **Brani di os-engine** (`os-engine/suoni`, scaricati dalla preparazione della skill): i tranquilli `musica/<id>`, scelti e approvati una volta per la formazione, e i ritmati `bgm/<nome>` (house e hip hop, solo per i video energici). `node strumenti/musica.mjs elenco`, poi `scegli <corso>/<lezione> <id>` (es. `scegli <corso>/<lezione> musica/chillax`). I nomi dei corsi fatti prima, `libreria:<id>` e `shotcraft:<nome>`, valgono ancora.
3. **Ricerca su Mixkit** (<https://mixkit.co/free-stock-music/>), solo se l'elenco non ha niente di adatto. Proporre con AskUserQuestion titolo, autore, durata e licenza (Mixkit License). **Solo dopo il sì**: `node strumenti/musica.mjs mixkit <corso>/<lezione> <indirizzo del file mp3> --titolo "…" --autore "…"`. Si accettano solo indirizzi `https://assets.mixkit.co/`.

Il brano si copia in `corsi/<corso>/<lezione>/audio/musica.<ext>`. Se è più corto del video si ripete con una dissolvenza incrociata, se è più lungo si taglia con un'uscita graduale. Meglio comunque un brano lungo almeno quanto il video.

## Effetti sonori

Si mettono **a scene approvate**, in una tabella unica (`suoni.json.effetti`), mai dentro le scene: un ritocco a una scena non deve costringere a rifarli. Vengono da `os-engine/suoni`: 144 effetti Mixkit, tutti con licenza e indirizzo annotati, che `npx os-engine-strumenti` scarica una volta. L'elenco (id, categoria, titolo) è in `node_modules/os-engine/catalogo/suoni.json`; l'id di un effetto è `sfx/<categoria>/<nome>`, senza `.mp3`. Il mix rifiuta un id che non è nell'elenco o un file non scaricato.

Categorie adatte alla formazione:

| Categoria | Per cosa |
|---|---|
| `transition` | passaggio da una scena all'altra (un fruscio leggero) |
| `impact` | un numero o una parola chiave che compare con forza |
| `light` | un elemento che si illumina o viene evidenziato |
| `text` | testo che si scrive |
| `paper` | documenti, pagine, moduli |
| `data`, `counter` | grafici, contatori, numeri che crescono |

Regole:
- **Con misura:** al massimo uno per passaggio di scena, più pochi momenti forti. Un effetto su ogni animazione stanca.
- **Niente suoni da videogioco** (bip, pluck, rimbalzi da cartone): il video deve suonare professionale, non come un gioco (regola S1 di `node_modules/os-engine/catalogo/references/aesthetic-rules.md`; esempi in `sound-design.md`). In `ui/` ci sono sia clic veri sia suoni sintetici: ascoltarli prima di sceglierli.
- Con la voce, gli effetti non devono coprire le parole: meglio nelle pause e nei passaggi di scena.

## Formato di suoni.json

```json
{
  "musica": {
    "fonte": "os-engine",
    "id": "musica/chillax",
    "file": "audio/musica.mp3",
    "titolo": "Titolo del brano",
    "autore": "Autore",
    "licenza": "Mixkit Stock Music Free License",
    "url": "https://assets.mixkit.co/…"
  },
  "effetti": [
    { "scena": "S02", "frame": 0, "file": "sfx/transition/swoosh-quick", "nota": "passaggio a S02" },
    { "scena": "S03", "parola": "obbligatorio", "file": "sfx/impact/impact-transition", "volume": 0.4, "nota": "compare la scritta OBBLIGATORIO" },
    { "scena": "S05", "parola": "rischio", "occorrenza": 2, "file": "sfx/light/light-sweep-magic", "nota": "si evidenzia il secondo rischio" }
  ]
}
```

- `musica` la scrive `musica.mjs`; `null` = nessuna musica.
- Ogni effetto ha `scena` (id, `apertura` o `chiusura`), **una sola** tra `parola` (con `occorrenza` se è ripetuta, da 1) e `frame` (relativo all'inizio della scena), `file` (id dell'effetto di os-engine, `sfx/<categoria>/<nome>`; i vecchi percorsi con `.mp3` dei corsi già fatti valgono ancora), `volume` facoltativo (predefinito 0,5) e una `nota` che dice a quale movimento corrisponde.
- Con `parola` l'effetto segue la voce: se l'audio cambia, resta sulla parola. È la scelta da preferire.

## Il mix

`monta-suoni.mjs <corso>/<lezione>` (e da solo `monta-audio.mjs` e `render.mjs`) mescola in `public/audio/voce.wav`:
- la voce sola (`audio/voce-sola.wav`);
- la musica, senza il silenzio iniziale del brano (sotto -40 dB, cercato nei primi 30 s), che lascerebbe muta la sigla: 0,12 sotto la voce, 0,35 in sigla, chiusura e in tutto il video senza voce; entrata graduale in 1 s, uscita in 2 s;
- gli effetti, ognuno al suo fotogramma;
- un limitatore finale contro la saturazione.

I valori sono di partenza: **il giudizio sul suono è dell'utente**. Se la musica copre la voce o è troppo bassa, si tarano i valori in `scripts/suoni.mjs` (`VOLUMI`), non si inventano scorciatoie corso per corso.

La versione senza musica si fa solo a richiesta: `render.mjs <corso>/<lezione> --senza-musica` riusa tutti i pezzi del video e cambia solo l'audio.

## Licenze e crediti

- Ogni mix scrive `out/crediti-audio.md` (titolo, autore, licenza e indirizzo di brano ed effetti). Va consegnato con il video.
- Nel registro non vanno indirizzi: solo titolo, fonte e licenza.
- Brani con licenze che chiedono la citazione dell'autore (CC-BY, come incompetech) non si usano senza dirlo all'utente: la citazione va messa anche nel video o nella sua descrizione.
