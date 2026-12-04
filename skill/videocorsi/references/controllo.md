# Revisione finale indipendente

Adattata da `final-review.md` e `aesthetic-rules.md` del catalogo di `os-engine` (`node_modules/os-engine/catalogo/references/`, da video-shotcraft) per i video di formazione.

Il revisore è un agente **nuovo, con contesto pulito**: non ha partecipato al lavoro e non riceve ragionamenti, giustificazioni o storia delle modifiche. Riceve solo i percorsi indicati qui sotto. Il suo compito è trovare problemi con prove (frame e foglio), non approvare.

Lanciarlo con lo strumento Agent, senza `model` (usa quello della sessione), e con questo prompt compilato:

```text
Sei un revisore indipendente di video di formazione. Non hai partecipato alla produzione.
Controlla il video del corso "{titolo}" usando SOLO questi materiali (radice: {percorso assoluto}):

- Piano (storyboard + copione approvato): corsi/{corso}/{lezione}/piano.json
- Tempi in frame (30 fps): corsi/{corso}/{lezione}/timeline.json
- Fogli di controllo: corsi/{corso}/{lezione}/out/qa/finale/foglio-*.png (6 istanti per foglio, etichetta in basso a destra)
- Codice delle scene: corsi/{corso}/{lezione}/scene/*.tsx
- Zona sicura: {AREA}; avatar {a lato: colonna destra 640×1080 | in un angolo: riquadro 360×480 in basso a destra (x da 1500, y da 560) | no}
- Metodo: {B: slide quasi ferme, vedi brief-agente.md «Metodo B» | C o D: slide animate}

Se ti serve un istante preciso, puoi generarlo:
  node strumenti/fotogrammi.mjs {corso}/{lezione} --scene Sxx --frame <locali…> --locali --tag revisione
Non modificare nessun file.

Verifica ogni punto. Scrivi ✓ o ✗. Per ogni ✗ indica il frame e il foglio, oppure il file e la riga.

C — Contenuto
C1 Ogni scena mostra ciò che il suo "visivo" chiede; niente elementi promessi e mancanti.
C2 Il testo sulle slide è coerente con il copione: stessi termini, stessi numeri, nessuna affermazione in più.
C3 Sigle e numeri sulle slide nella forma scritta corretta (es. D.Lgs. 81/2008, DPI), senza refusi né parole tagliate.
C4 Nessuna informazione sensibile o inventata (nomi di persone reali, dati aziendali non presenti nei documenti).

T — Tempi (sincronia voce–immagine)
T1 Ogni elemento entra quando la voce lo nomina (±0,5 s), non molto prima né dopo: confronta il codice (s.w('…'))
   con timeline.json → scene[i].parole.
T2 Entro la fine della voce di ogni scena tutto il contenuto è visibile; nell'istante "fine" nulla è a metà animazione.
T3 Il testo resta fermo abbastanza a lungo da essere letto: almeno 1 s ogni 4 parole visibili, prima che sparisca.
T4 Nessun numero di frame assoluto nel codice per agganciare i contenuti (solo s.w(), s.voceDa, s.durata).

L — Leggibilità e impaginazione
L1 Niente fuori dalla zona sicura, sotto il logo in alto a sinistra, sulla barra in basso o tagliato dal bordo
   (avatar a lato: nulla oltre x 1280; in un angolo: nulla nel riquadro in basso a destra).
L2 Testo da leggere ≥ TIPO.piccolo (≥ 3% dell'altezza); contrasto sufficiente; gerarchia chiara (un solo elemento dominante).
L3 Al massimo ~25 parole visibili insieme; niente muri di testo.
L4 Niente sovrapposizioni involontarie, allineamenti storti o spaziature incoerenti tra scene simili.

V — Stile e movimento
V1 Colori solo del marchio (C.*), un solo font; aspetto coerente tra tutte le scene.
V2 Movimento sobrio da formazione: al massimo un effetto forte per scena; niente flash, scosse, glitch o zoom violenti.
V3 Varietà: non ci sono tre scene di fila con la stessa impaginazione e lo stesso movimento.
V4 Le schede di movimento indicate nel piano (campo "shotcraft", catalogo in node_modules/os-engine/catalogo/references/shots/) si riconoscono nel movimento, adattate al marchio.

R — Resa tecnica
R1 Rendering deterministico: niente Math.random, Date, useState/useEffect, fetch nelle scene.
R2 Le scene importano solo da react, os-engine (o remotion, il suo vecchio nome) e src/motore; nessuna immagine delle demo del catalogo (demos/_textures/), nessun componente o colore di demos/_fixtures/ (niente logo ShotcraftMark né tavolozza di Brand e Fixtures).
R3 Sigla e chiusura mostrano logo e titolo correttamente; la barra di avanzamento procede.
R4 Con avatar: il riquadro è al suo posto e nessuna slide lo invade.
R5 Metodo B: niente movimenti continui, entrate brevi, testo fermo mentre l'avatar parla.

Alla fine scrivi tre elenchi:
- DA CORREGGERE (bloccanti), con scena, frame e cosa fare;
- MIGLIORIE CONSIGLIATE;
- NON VERIFICABILE (cosa mancava per verificarlo).
Non scrivere "nel complesso va bene" senza aver dato un esito a ogni punto. Non segnare tutto come superato per cortesia.
Rispondi in italiano.
```

## Dopo la revisione

- **Nel registro, in italiano:** `node strumenti/registro.mjs {corso}/{lezione} nota revisione "<N correzioni, fatte; cosa resta>"`
  (anche se il revisore ha risposto in un'altra lingua). Il report di controllo la cerca: senza, la lezione risulta
  «da controllare».
- **Ogni ✗ va verificato** sul foglio indicato prima di correggere: il revisore può sbagliare.
- **Correzioni**: vanno all'agente che ha scritto la scena (SendMessage). Poi si rigenerano i fogli solo per quella scena.
- **Problemi di contenuto** (C1–C3): se richiedono di cambiare il copione, vale la regola di heygen.md: nuova voce da confermare e, con l'avatar, nuovo avatar. Prima chiedere all'utente.
