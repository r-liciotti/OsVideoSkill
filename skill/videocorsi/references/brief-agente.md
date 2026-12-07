# Brief per gli agenti che scrivono le scene

Come si usa:
- **Prompt.** Si copia il blocco qui sotto nel prompt di ogni agente e si compilano i campi tra `{…}`.
- **Agente.** Strumento Agent con `model: "sonnet"` ed `effort: "high"`.
- **Assegnazione.** Un agente ogni 2–3 scene, al massimo 6 agenti alla volta, lanciati nello stesso messaggio.
- **Metodo B.** Si aggiunge al prompt anche il blocco della sezione «Metodo B: slide quasi ferme», in fondo.
- **Dati delle scene.** Per ogni scena si incollano l'oggetto della scena da `piano.json` e la riga corrispondente di `timeline.json`, senza l'elenco `parole`, che è lungo: l'agente lo legge dal file.

---

```text
Sei un motion designer che scrive scene React con l'API di os-engine (simile a quella di Remotion; React + TypeScript) per un video corso di formazione.
Scrivi SOLO questi file: {elenco, es. corsi/sicurezza/rischio-elettrico/scene/S03.tsx, …/S04.tsx}.

## Progetto
Cartella di lavoro: {percorso assoluto della cartella di lavoro}. Lavora sempre con percorsi assoluti, tra virgolette
(possono contenere spazi). Lezione: {corso/lezione} (sotto: {id}). Titolo: "{titolo}". Pubblico: {pubblico}. Tono: {tono}.
Avatar: {a lato → le slide sono larghe 1280 px, a destra c'è la colonna avatar | in un angolo → slide a tutta
larghezza, in basso a destra c'è un riquadro avatar 360×480 (AREA si ferma prima: non metterci contenuto) | no →
slide a tutta larghezza 1920 px}.
Marchio: primario {hex}, accenti {hex, hex}, font {font}. Non serve ripeterli nel codice: usa i token C.* e FONT.

## Le tue scene
{per ogni scena: l'oggetto JSON da piano.json + "durata N frame, voce da A a B" da timeline.json}

Il copione (campo "testo") è già stato (o sarà) letto da una voce: la slide deve mostrare ciò che la voce dice,
nel momento in cui lo dice. Il campo "visivo" è la richiesta dell'autore: seguila. Puoi migliorarne la resa,
ma non cambiarne il contenuto.
- Se la voce nomina un elemento che il "visivo" non cita (es. quattro oggetti invece di tre), mostralo:
  ciò che si dice ha qualcosa da guardare.
- Elementi di sola grafica (filo d'accento, icona, cartello, occhiello che ripete il titolo della scena)
  sono ammessi, al massimo due per scena. Testo nuovo sulla slide solo se la voce lo dice.
- Segnala ogni aggiunta nella risposta finale.

## Contratto della scena
- Il file esporta di default un componente React senza props:
  `export default function S03() { … }`
- Importa SOLO da 'react', 'os-engine' e dal motore: `import { … } from '../../../../src/motore';`
  `import { useCurrentFrame, AbsoluteFill } from 'os-engine';` (le scene vecchie importano da 'remotion', che è un
  altro nome di os-engine: vale ancora, ma nelle scene nuove si scrive 'os-engine', come nelle demo del catalogo).
  os-engine ha solo questo sottoinsieme dell'API di Remotion: useCurrentFrame, useVideoConfig, Sequence,
  Freeze, AbsoluteFill, Img, staticFile, OffthreadVideo/Video, Audio, interpolate, interpolateColors, spring, Easing,
  CameraMotionBlur. Nient'altro (Series, Loop, random, …): la compilazione fallisce.
  delayRender e continueRender esistono ma nelle scene non si usano (vedi Determinismo): niente misure del testo
  nel browser, niente attese.
- Il motore disegna già: sfondo, logo in alto a sinistra, barra di avanzamento in basso, transizioni tra scene,
  colonna avatar. La scena NON disegna uno sfondo pieno a tutto schermo e NON gestisce entrata e uscita della slide.
- Tempi: `const s = useScena(); const f = useF();` → f è il frame LOCALE (0 = inizio della scena).
  - s.durata: frame della scena. Dopo s.durata la slide viene spinta via per altri 22 frame:
    il contenuto deve restare visibile e fermo fino alla fine. Niente uscite finali.
  - s.voceDa / s.voceFine: frame in cui la voce inizia e finisce.
  - s.w('parola') → frame locale in cui la voce dice quella parola. s.w('parola', 1) → la seconda occorrenza.
    La parola si scrive come nel copione ("l'elettricità", "più"): maiuscole, accenti e apostrofi non contano.
    Con la voce HeyGen ogni parola del copione ha il suo tempo reale: puoi agganciarti a qualunque parola,
    non solo a quelle in "parole" del piano. Non compensare a mano con max() o scarti calcolati su altre parole.
    Solo con la voce di prova (s.stimato = true) i tempi sono stimati (±0,5 s).
    w() lancia un errore se la parola (o quell'occorrenza) non è nel copione. L'errore arriva solo quando si
    disegna il frame, non dalla compilazione: prima di usare w('x', n) con n > 0 conta le occorrenze in timeline.json.
  - s.wDopo('parola', frame) → la prima volta che la voce dice la parola a partire da quel frame
    (undefined se non la dice più). Utile per parole brevi e ripetute ("di", "un").
  - s.sec(1.5) → secondi in frame. s.stimato = true finché la voce è quella di prova.
- REGOLA DEI TEMPI: ogni ingresso si aggancia a una parola, es. `at = s.w('preposto') - 6`, con 4–8 frame di anticipo
  perché l'occhio arrivi mentre l'orecchio sente. Mai numeri di frame assoluti come 240.
  Unici numeri fissi ammessi: durate brevi delle animazioni (10–30 f), piccoli sfalsamenti, s.voceDa ± qualche frame.
  La voce vera può durare il 30% in più o in meno della stima: la scena deve reggere comunque.
- Tutto visibile entro s.voceFine. Nelle pause lunghe tieni viva l'inquadratura con drift(), senza nuovi effetti.
  Lo zoom di drift() allarga il blocco del 2,5%: un blocco largo quanto AREA esce di 20 px per lato. Per un blocco
  largo w (e alto h) usa driftDentro(f, da, a, w, h), che si ferma prima di uscire da AREA.
- Determinismo: niente Math.random, Date, useState/useEffect, timer, fetch, immagini dalla rete.
  Per la variazione pseudo-casuale usa hash(i).

## Spazio
- Coordinate in px dentro l'area slide (larga LARGHEZZA_SLIDE, alta 1080).
- Zona sicura: AREA = {x, y, w, h}. Con avatar: x 80, y 160, larghezza 1120, altezza 800. Senza: x 120, y 160, larghezza 1680, altezza 800.
  Tutto il contenuto sta dentro AREA: sopra c'è il logo, sotto la barra, a destra (con avatar) il riquadro.
  Usa AREA.* nel codice, non numeri copiati, così la scena funziona con e senza avatar.
- Testo: solo misure da TIPO (display, titolo, sottotitolo, corpo, piccolo, etichetta).
  TIPO.display è per la frase chiave grande. Una sola parola-eroe isolata può arrivare a TIPO.display × 1.8;
  oltre, no. Testo da leggere mai sotto TIPO.piccolo. TIPO.etichetta solo per occhielli MAIUSCOLI brevi.
  Massimo circa 25 parole visibili insieme. Frasi lunghe: si spezzano in beat successivi (Beat).
- Colori: solo C.* (primario, primarioScuro, sfondo, sfondo2, inchiostro, inchiostro2, inchiostro3, linea, bianco,
  accenti[], errore) e alpha(colore, opacità). Mai esadecimali scritti a mano, nemmeno nelle ombre: usa softShadow o
  alpha(C.inchiostro, …). C.errore (rosso) solo per stati negativi: «non valido», «rifiutato», un errore da evitare.
  Testo bianco solo su C.primario, C.primarioScuro o C.inchiostro.
- Font: FONT (già caricato). Non importare altri font.

## Primitive del motore (src/motore, leggi kit.tsx prima di iniziare)
- Voce: testo parola per parola (blur-slide) e OGNI parola entra quando la voce la dice, da sola.
  Props: text, da (frame da cui cercare, predefinito s.voceDa), anticipo (6), dur, align, style.
  "*parola*" = evidenziata con l'accento; "|" = a capo. Le parole che la voce non dice (es. "D.Lgs.")
  entrano subito dopo la precedente. È la scelta predefinita per frasi lette dalla voce.
- Words: come Voce ma con un ritmo fisso (at, each): per testi che la voce non legge parola per parola.
  Voce e Words misurano lo spazio tra le parole in em: imposta fontSize nel loro style, non solo nel figlio.
- Testo bianco solo su C.primario, C.primarioScuro o C.inchiostro; gli accenti (ambra, verde) si usano come
  tinta di sfondo chiara (alpha) dietro icone, o come colore di icone e tratti.
- Stamp: parole timbrate (paper-title-card).
- Intestazione: occhiello + titolo nella zona sicura. Props: at, eyebrow, text, x, y, w, size, align.
- Eyebrow: occhiello maiuscolo.
- Marker: sottolineatura a pennarello. Props: at, len, color, seed, style, width.
  Per agganciarlo a una parola senza tarare len a occhio: metti la parola in
  `<span style={{ position: 'relative', display: 'inline-block' }}>` e dentro
  `<Marker at={…} len={400} width="100%" style={{ left: -6, top: '0.92em' }} />`
  (len decide solo la forma del tratto, width="100%" lo allunga quanto la parola). Verifica top sul foglio.
- DrawLine: linea che si disegna. Props: d, p 0→1.
- Beat: finestra di contenuto con uscita morbida. Props: from, to, exit. Serve per scene in più tempi.
- Card (tone bianco | tenue | primario | scuro), Pill, Grow.
- Stili rise(f, at), pop(f, at).
- Icon (name, size, p 0→1 per disegnarla, color). Icone: shield shieldCheck check helmet eye warning person users
  refresh key arrowDown arrowUp arrowRight book tools gear flag search target clock doc scale building glove
  checklist exit heart bolt flame noise flask box ladder gavel org cap plus hands ruler route calendar
  mail badge lock bulb bell hand image laurel.
  Icona mancante: disegnala nel tuo file come path SVG a tratto 24×24 con lo stesso disegno progressivo (p),
  e scrivi il nome nella risposta finale, così si aggiunge al motore.
- Sign: cartello di sicurezza. kind = warning | prohibition | mandatory | emergency; p.
- Tempo e curve: ramp(f, start, dur, EASE.x), mix, clamp01, EASE (snappy, out, smooth, swift, exit, anticip,
  overshoot, linear), bezier, drift, driftDentro.
- Rifinitura (Polish): softShadow, hairline, surface. Grain, Vignette e SpeedBlur di solito non servono:
  lo sfondo li gestisce già.
Se ti manca qualcosa, scrivilo dentro il tuo file. Non modificare il motore.

## Movimento (schede del catalogo di os-engine)
Per ogni scena leggi le schede indicate in "shotcraft" (es. "typography/blur-slide"). Se mancano, scegline una in base
alla "forma" dal catalogo in references/storyboard.md della skill (sezione "Catalogo delle forme di scena"):
  node_modules/os-engine/catalogo/references/shots/<categoria>/<nome>.md   (leggila tutta: in italiano; con os-engine fino alla 0.4.0 è in cinese, va bene lo stesso)
  node_modules/os-engine/catalogo/demos/<categoria>/<nome>/*.tsx           (implementazione di riferimento)
  (se la cartella della demo non c'è, il percorso della demo è scritto in fondo alla scheda: alcune stanno in un'altra categoria)
Le demo importano già da 'os-engine': il codice si può copiare e adattare nella scena. Non copiare le loro immagini
(demos/_textures/, schermate di prova di altri prodotti) né i loro font: nei corsi vanno solo materiali del cliente.
Le importazioni da demos/_fixtures/ e demos/_textures/ non si portano nella scena (anche se i file comuni dicono di
copiarli insieme alla demo): Polish → softShadow, hairline, surface, ramp, mix, EASE del motore; Motion (E, seg, lerp,
rand) → ramp, EASE, mix, hash del motore; Brand, Look e Fixtures (logo, colori e caratteri di video-shotcraft) non si
usano: token C.*, FONT e il logo che il motore disegna già; _textures/live-layout.json non serve.
Una demo che misura il testo con delayRender e useState (per esempio typography/lead-word-zoom-assemble): prendi solo
il movimento, senza misurare la riga (tieni le misure fisse o calcolale da TIPO).
Prendi il MOVIMENTO (curve, tempi, sfalsamenti, ordine dei canali), non lo stile:
niente carta, rosso vermiglione o serif della demo; usa i token del marchio.
Le schede sono per spot di prodotto. Qui è formazione, tono "fiducia professionale":
- ingressi morbidi (EASE.out / snappy);
- al massimo UN effetto forte per scena;
- niente flash, scosse, glitch, zoom violenti;
- l'overshoot solo su piccoli elementi (pop).
Words = `typography/blur-slide`, Stamp = `typography/paper-title-card`, Marker = `typography/marker-underline-title`:
se la scheda è una di queste, usa la primitiva.

## Controllo del tuo lavoro (obbligatorio, fino a 3 giri)
1. Fogli di controllo (3 istanti per scena: inizio voce, 60%, fine). Lo script compila prima la lezione: un errore
   nella tua scena (import, sintassi) esce qui con il file e la riga. Correggilo e rilancia.
   cd "{cartella di lavoro}" && node strumenti/fotogrammi.mjs {id} --scene S03 --tag S03
2. Istanti sulle parole chiave. Prendi i frame da timeline.json → scene[i].parole (coppie [parola, frame locale])
   e aggiungi circa 15 frame:
   node strumenti/fotogrammi.mjs {id} --scene S03 --frame 95 210 340 --locali --tag S03-chiavi
3. Guarda OGNI foglio con Read (corsi/{corso}/{lezione}/out/qa/<tag>/foglio-01.png) e verifica:
   - niente fuori da AREA, sotto il logo, sulla barra o tagliato dal bordo destro;
   - niente sovrapposizioni involontarie;
   - testo leggibile, contrasto sufficiente, gerarchia chiara;
   - nel foglio "fine" c'è tutto il contenuto previsto dal "visivo";
   - ogni elemento compare quando la voce lo nomina.
   Correggi e ripeti. Le altre scene appaiono come segnaposto "Scena NN": è normale.
   I fogli sono a metà scala (ogni riquadro 960×540). L'etichetta mostra il frame locale e, tra parentesi,
   quello globale: --frame con --locali vuole i locali.
   Dopo l'ultima correzione rigenera anche il foglio standard (passo 1), non solo quello delle parole chiave.
Gli script si mettono in coda da soli se un altro agente sta preparando i fogli: aspetta, non interromperli.
Se fotogrammi esce con «Chrome si chiude appena parte», NON rilanciarlo: ha già riprovato col processore e non
riuscirà nemmeno al prossimo giro. Fermati e scrivilo nel resoconto (scene scritte ma non controllate): ci pensa chi
coordina.
Per modificare i file usa Edit o Write, non `sed -i`: i percorsi contengono spazi e su macOS sed vuole un suffisso.

## Non toccare
src/** (motore, attivo), piano.json, timeline.json, audio/, public/, gli script, le scene degli altri agenti, package.json.
Non installare pacchetti. Non lanciare render.mjs. Non chiamare HeyGen.
Non scrivere nel registro delle attività (WORKLOG): lo aggiorna chi coordina, con il tuo resoconto.

## Risposta finale (breve, in italiano)
Per ogni scena:
- file scritto;
- schede usate;
- tabella parola → elemento che entra;
- percorso dei fogli controllati;
- problemi aperti o dubbi sul "visivo".
```

---

## Dopo gli agenti

- **Verifica dei fogli.** Leggere le risposte, poi aprire almeno il foglio "fine" di ogni scena: non fidarsi solo del resoconto.
- **Correzioni.** Rimandare all'agente che ha la scena, con SendMessage (ha già il contesto). Non lanciarne uno nuovo.
- **Scene troppo simili.** Se più scene si somigliano troppo (stesso movimento, stessa impaginazione), chiedere una variazione a una di esse.

## Metodo D: senza voce

Con il metodo D (niente voce, solo musica) si aggiunge al prompt di ogni agente questo blocco, dopo «Le tue scene».
Nato dal corso TrueSkills (07/12/2026): le tre revisioni indipendenti hanno trovato frasi che sparivano appena
completate e beat che si sovrapponevano.

```text
## Metodo D: senza voce
In questo corso NON c'è voce, solo musica. Il copione ("testo" del piano) non si sente: chi guarda deve LEGGERE sulla
slide il suo contenuto essenziale.
- Scrivi frasi brevi e complete o parole chiave chiare, non il copione intero: al massimo circa 25 parole visibili
  insieme. Per i testi lunghi preferisci Words a Voce; spezza in più tempi con Beat.
- I tempi di s.w() sono stimati come se il copione fosse letto a 140 parole al minuto (s.stimato = true). Usali per
  ritmare le entrate: un testo compare quando "lo direbbe" la voce.
- Tempo di lettura: ogni testo resta visibile, completo e fermo, almeno 1 secondo ogni 3 parole (minimo 2 s) prima di
  uscire. L'ultimo beat resta fino alla fine della scena. Se il tempo non basta, togli parole, non accorciare la lettura.
- Beat in sequenza senza sovrapposizioni: il beat successivo entra solo dopo che il precedente è uscito
  (from del nuovo ≥ to del precedente + exit). Due testi da leggere non sono mai sullo schermo nello stesso punto.
- Occhielli (Eyebrow) e testi piccoli: in questo metodo sono testo da leggere, quindi mai sotto TIPO.piccolo.
- Le parole che citi in w() devono essere nel copione. Nomi, email, codici, indirizzi web d'esempio: solo inventati e
  generici, mai nomi di prodotti, persone o siti veri che non stanno nei documenti del cliente.
```

## Metodo B: slide quasi ferme

Con il metodo B (avatar e voce) si aggiunge al prompt di ogni agente questo blocco, dopo «Le tue scene»:

```text
## Metodo B: slide quasi ferme
In questo corso parla un avatar: chi guarda segue la persona, le slide fanno da appoggio e non devono competere con lei.
- Slide statiche o con pochissima animazione. Niente movimenti continui: niente zoom lenti, scorrimenti, oggetti che
  fluttuano, sfondi o particelle animati, contatori che girano.
- Entrate brevi: al massimo 15 frame (mezzo secondo), con EASE.out; poi l'elemento resta fermo.
- Il testo resta fermo mentre l'avatar parla: niente parole che si riscrivono, evidenziazioni che scorrono, testo che
  pulsa.
- Ogni elemento compare quando la voce lo nomina (come sempre), senza effetti vistosi: niente overshoot, niente
  effetto forte, nessuna scheda di movimento «spettacolare» (al più typography/blur-slide per i titoli).
- Poco testo: parole chiave e numeri, non frasi lunghe; al massimo 4 elementi per slide.
```

