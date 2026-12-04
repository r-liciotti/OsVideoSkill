# Storyboard e copione

Una scena = un'idea = un pezzo di copione = una chiamata HeyGen = una slide animata. Si scrivono insieme: prima si decide **cosa deve capire chi guarda**, poi **cosa vede mentre lo sente**, infine le parole esatte.

## Struttura del video

- **Sigla** (`apertura`, 3 s): il logo grande e il titolo del corso, in silenzio. Il motore la fa da solo.
- **Scene S01…Snn**: il contenuto.
  - Durata ideale: 15–40 s ciascuna (35–90 parole).
  - Oltre i 60 s si spezza la scena: una slide ferma troppo a lungo annoia.
  - Sotto gli 8 s si accorpa con un'altra.
- **Chiusura** (`chiusura`, 3 s): torna il logo, in silenzio.
- Prima scena: perché il tema conta per chi guarda (non "benvenuti a questo corso").
- Ultima scena: riepilogo in 3–5 punti, oppure la frase da ricordare.

**Budget**: 140 parole al minuto. `stima.mjs` aggiunge le pause, la sigla e la chiusura.

| Durata richiesta | Parole di copione | Scene indicative |
|---|---|---|
| 2 min | ~250 | 5–7 |
| 5 min | ~630 | 12–16 |
| 10 min | ~1250 | 22–30 |

## Regole del copione (testo per HeyGen)

Il campo `testo` va a HeyGen **così com'è**. Quindi:

- **Scritto per l'orecchio.**
  - Frasi brevi, una informazione per frase, soggetto e verbo vicini.
  - Seconda persona ("controlla", "ricorda") se il tono lo consente.
- **Numeri, sigle e simboli scritti come si pronunciano.**
  - "decreto legislativo ottantuno del duemilaotto", non "D.Lgs. 81/2008".
  - "dispositivi di protezione individuale", poi eventualmente "D P I" con gli spazi.
  - "per cento", non "%"; "euro", non "€".
  - `stima.mjs` avvisa quando trova cifre.
  - Nella slide invece si scrive la forma breve: `D.Lgs. 81/2008`, `DPI`.
- **Pause.**
  - Il punto fermo dà già una pausa naturale.
  - Per una pausa marcata: `<break time="0.6s"/>`, sempre in secondi, mai in millisecondi.
  - Usarla con parsimonia: al massimo 1–2 per scena, prima di un concetto chiave.
- **Massimo 5000 caratteri per scena** (limite di HeyGen); in pratica si resta molto sotto.
- **Niente** markdown, virgolette tipografiche strane, emoji, elenchi puntati.
- **Testo e slide si parlano.** Ogni elemento che compare sulla slide è nominato nel copione con una parola precisa. Quella parola va in `parole` ed è il momento in cui l'elemento entra.
  - Se il copione dice "tre abitudini" la slide mostra tre card.
  - Se la slide mostra un numero, il copione lo dice.
- **Parole chiave** (`parole`):
  - 2–6 per scena, presenti **esattamente** nel copione (stima.mjs lo controlla);
  - sono gli ancoraggi principali delle animazioni, quelli che l'agente deve rispettare. Con la voce HeyGen ogni parola del copione ha comunque un tempo reale, quindi l'agente può agganciarsi anche ad altre parole;
  - preferire parole lunghe e poco ripetute: "preposto" va bene, "la" no;
  - se una parola compare più volte, l'agente può usare l'occorrenza n con `w('parola', n)`.

## Catalogo delle forme di scena

`forma` dice all'agente che tipo di slide costruire. `shotcraft` suggerisce 1–2 schede di movimento del catalogo di `os-engine` (`node_modules/os-engine/catalogo/references/shots/<categoria>/<nome>.md`, con il codice di riferimento in `node_modules/os-engine/catalogo/demos/<categoria>/<nome>/`) e lascia comunque libertà all'agente. Il campo si chiama ancora `shotcraft` perché le schede vengono da video-shotcraft: i piani dei corsi già fatti restano validi.

| forma | Quando | Cosa si vede | Schede suggerite |
|---|---|---|---|
| `titolo` | apertura di un capitolo | titolo grande + occhiello | `typography/paper-title-card`, `typography/title-demote-to-label` |
| `frase-chiave` | un concetto da ricordare | una frase grande, la parola chiave evidenziata | `typography/blur-slide`, `typography/marker-underline-title`, `typography/lead-word-zoom-assemble` (solo il movimento: la demo misura la riga con delayRender, nelle scene no) |
| `elenco` | 3–5 elementi paralleli | voci che entrano una alla volta, con icona | `rhythm/beat-step-list-theme-cycle`, `typography/pill-slot-cycle` |
| `passi` | una procedura in ordine | card o cerchi numerati collegati da una linea | `opening/stroke-segment-build`, `data/timeline-travel` |
| `confronto` | giusto/sbagliato, prima/dopo | due colonne o una tendina che scorre | `data/before-after-slider-scrub`, `transition/card-flip-reveal` |
| `dato` | una cifra o una percentuale | numero grande che conta, barra o lancetta | `data/gauge-readout-moves`, `data/chart-live-moves` |
| `definizione` | un termine tecnico | termine + definizione come voce di glossario | `typography/document-typewriter-reveal`, `typography/outline-word-fill` |
| `domanda` | coinvolgere, far riflettere | domanda grande, pausa, poi la risposta | `typography/blur-slide`, `effects/spotlight-sweep-moves` |
| `schema` | relazioni tra ruoli o elementi | nodi e frecce che si disegnano | `effects/glow-flyline-moves`, `rhythm/panel-grid-moves` |
| `cartelli` | segnaletica, simboli, DPI | griglia di icone che si colorano | `opening/icon-field-colorize`, `effects/icon-performance-moves` |
| `citazione` | un articolo di legge, una norma | testo citato con fonte | `typography/document-typewriter-reveal` |
| `riepilogo` | chiusura del modulo | 3–5 punti o una frase con sottolineatura | `rhythm/beat-step-list-theme-cycle`, `typography/marker-underline-title` |
| `libera` | nessuna delle precedenti | descritto in `visivo` | a scelta dell'agente |

Le schede sono pensate per i video di prodotto: per la formazione si prende il **movimento**, non lo stile. Il tono è professionale e calmo: ingressi morbidi, niente flash né scosse, e al massimo un effetto forte per scena.

Variare le forme: mai tre scene di fila della stessa forma.

## Formato di `piano.json`

```json
{
  "titolo": "Il rischio elettrico in ufficio",
  "sottotitolo": "Formazione specifica · Modulo 2",
  "slug": "rischio-elettrico",
  "posizioneAvatar": "lato",
  "logo": "logo.png",
  "avatar": false,
  "apertura": 3,
  "chiusura": 3,
  "brand": {
    "primario": "#1A6FC4", "primarioScuro": "#0F4C8A",
    "sfondo": "#FBFCFE", "sfondo2": "#EEF3FA",
    "inchiostro": "#14213D", "inchiostro2": "#4A5670", "inchiostro3": "#8C96AA",
    "accenti": ["#1A6FC4", "#F4A11D", "#2BA36B"],
    "font": "Inter",
    "avatarSfondo": "#E6EDF7"
  },
  "voce": { "voiceId": "…", "nome": "…", "language": "it", "speed": 1 },
  "avatarHeygen": { "avatarId": "…", "nome": "…", "engine": "heygen-avatar-6-turbo", "trasparente": false },
  "scene": [
    {
      "id": "S01",
      "titolo": "Perché parlarne",
      "testo": "Copione esatto, scritto per l'orecchio.",
      "visivo": "Cosa si vede e quando: elementi, ordine, su quale parola entrano.",
      "forma": "frase-chiave",
      "shotcraft": ["typography/blur-slide"],
      "parole": ["copione", "orecchio"],
      "pausaPrima": 0.7,
      "pausaDopo": 0.4,
      "transizione": "spinta"
    }
  ]
}
```

Note sui campi:
- `logo`: nome del file in `public/`. Lo copia `nuovo-corso.mjs`.
- **Colori** (`brand`):
  - `primario` deve avere contrasto ≥ 4.5:1 con il bianco se ci va sopra del testo;
  - `inchiostro` è il colore del testo, quasi nero ma intonato al marchio;
  - `sfondo` è quasi bianco;
  - `avatarSfondo` è il colore pieno dietro l'avatar quando il video avatar non è trasparente: un tono chiaro vicino a `sfondo2`.
- `slug`: il nome della lezione (la cartella `corsi/<corso>/<lezione>`), non quello del corso; `stima.mjs` lo controlla.
- `avatar`: `true` solo con il metodo B. `posizioneAvatar`: `"lato"` (predefinito) o `"angolo"`, come scelto dal cliente
  nella fase 1 ([metodi.md](metodi.md)); uguale in tutte le lezioni.
- `voce`, `avatarHeygen`: dalle scelte della fase 1; `avatarHeygen.engine` è il livello scelto (`corso.json` → `avatar`).
- `id`: continui, S01, S02, … (stima.mjs lo controlla).
- `visivo`: è il brief visivo per l'agente. Scriverlo concreto, per esempio: "tre card numerate entrano su *prima*, *seconda*, *terza*; la terza ha l'icona fiamma".
- **Facoltativi:**
  - `pausaPrima` / `pausaDopo`, in secondi. I predefiniti sono 0.7 e 0.4. Aumentare `pausaDopo` (1–1.5 s) dopo un concetto importante o nell'ultima scena, per lasciare il tempo di leggere.
  - `transizione` verso la scena **successiva**:
    - `spinta` (predefinita): la nuova slide spinge via la vecchia;
    - `dissolvenza`: tra capitoli;
    - `stacco`: taglio netto, raro.

## Cosa mostrare all'utente per l'approvazione

Una tabella breve, poi il copione completo scena per scena:

| Scena | Titolo | Cosa si vede | Durata |
|---|---|---|---|
| S01 | Perché parlarne | icone presa, ciabatta, computer; poi la frase chiave | 0:17 |

In fondo: durata totale stimata, numero di scene, parole totali. Ricordare che **il copione approvato verrà letto parola per parola**.
