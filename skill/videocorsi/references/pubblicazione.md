# Pubblicazione su Vimeo ed Elite (fase 3)

Guida per Claude: come portare i video finiti su Vimeo e creare il corso, in bozza, sulla piattaforma Elite del cliente.
Parlare al cliente in italiano semplice, senza gergo e senza errori grezzi. Gli strumenti si lanciano dalla cartella di
lavoro come `node strumenti/<nome>.mjs`.

## Le regole che non si rompono

- **Mai aprire, leggere o stampare il file delle chiavi**, né con Read né con `cat`, `grep` o simili. Lo legge solo
  `chiavi.mjs`, che stampa soltanto il percorso del file e l'esito di ogni chiave.
- **Le chiavi non si chiedono in chat.** Il cliente le scrive da sé nel file. Se ne incolla una in chat, dirgli: «Scrivila
  nel file, non qui, e non usare più quel messaggio», e non ripeterla mai.
- **La skill non cancella mai niente** su Vimeo né su Elite. Il corso nasce sempre come **bozza**: lo controlla e lo
  pubblica il cliente su Elite.
- Niente indirizzi con codici o chiavi nel registro o nei messaggi. L'indirizzo del corso in bozza si può dire.

## 1. Il file delle chiavi

`node strumenti/chiavi.mjs` crea il file se manca, stampa il percorso e una riga per chiave; esce senza errore solo
quando vanno bene tutte. Il file si trova qui (si può cambiare con la variabile `VIDEOCORSI_CHIAVI`):

| Sistema | File |
|---|---|
| Mac | `~/Library/Application Support/Videocorsi/chiavi.env` |
| Windows | `%APPDATA%\Videocorsi\chiavi.env` |
| Linux | `~/.config/videocorsi/chiavi.env` |

Contiene tre righe da completare, con il valore subito dopo il segno `=`, senza spazi né virgolette:
`VIMEO_TOKEN=`, `ELITE_URL=` (l'indirizzo del sito Elite, per esempio `https://elite.azienda.it`) e `ELITE_API_KEY=`.

Aiutare il cliente così: dirgli il percorso stampato da `chiavi.mjs`, fargli aprire il file con un editor di testo (Blocco
note su Windows, TextEdit in «testo semplice» su Mac), incollare ogni valore dopo il `=`, salvare e dire «fatto».
Rilanciare `chiavi.mjs` e dire al cliente solo l'esito, una chiave alla volta.

| Cosa stampa lo strumento | Cosa dire e fare |
|---|---|
| `manca` | La chiave non è ancora nel file: spiegare dove si crea (sotto). |
| `non valida` | La chiave è sbagliata o scaduta: ricopiarla intera, senza spazi, o crearne una nuova. |
| `serve un abbonamento a pagamento` | Vimeo: il piano gratuito non basta. Vedi «Se Vimeo non basta». |
| `mancano i permessi (upload, edit, private, create, interact)` | Il token Vimeo va ricreato con i permessi giusti (sotto). |
| `senza permesso di lettura` | La chiave Elite non ha «Lettura»: va abilitata (sotto). |
| `senza permesso di scrittura` | La chiave Elite non ha «Scrittura»: va abilitata (sotto). |
| `indirizzo non valido` | `ELITE_URL` non è l'indirizzo del sito Elite: controllare che sia quello che si apre nel browser. |
| `non raggiungibile` | Internet o il sito Elite non rispondono: controllare la connessione e riprovare più tardi. |

### Dove si crea il token di Vimeo

Serve un **abbonamento Vimeo a pagamento** (nessuna alternativa). Il cliente, con il suo account:

1. apre `developer.vimeo.com`, accede e crea un'app («Create an app»), con un nome qualsiasi;
2. nell'app, sezione dei token («Generate a token»), sceglie **Authenticated** e spunta i permessi **Upload**, **Edit**,
   **Private**, **Create** e **Interact** (**Public** può restare spuntato). Create serve a creare la cartella del corso,
   Interact a metterci i video: senza, Vimeo rifiuta il caricamento;
3. genera il token e lo copia **subito** nel file dopo `VIMEO_TOKEN=`: Vimeo non lo mostra più.

I video sono caricati in privato: nascosti su Vimeo, incorporabili solo dal sito Elite, senza scarico né commenti.

### Dove si crea la chiave di Elite

La crea un **responsabile** del sito Elite: **Impostazioni → Elite API**. Alla creazione si scelgono i permessi: per
pubblicare servono **Lettura** e **Scrittura** (la lettura serve all'elenco degli istruttori, la scrittura a creare il
corso). I permessi si cambiano anche dopo, nella stessa pagina: una chiave senza uno dei due non basta finché qualcuno
non lo spunta. Il cliente copia la chiave nel file dopo `ELITE_API_KEY=` e
l'indirizzo del sito dopo `ELITE_URL=`.

### Se Vimeo non basta

Con «serve un abbonamento a pagamento» spiegare in una frase: «Per pubblicare serve un abbonamento Vimeo a pagamento:
con quello gratuito i video non si possono caricare». Dire al cliente che può attivare il piano a pagamento e riprovare
(basta rilanciare `chiavi.mjs`). Altrimenti annotare `registro.mjs <corso> nota decisione "Pubblicazione non fatta: serve un abbonamento Vimeo a pagamento"`
e consegnare i file come nella fase 2. Non c'è nessun altro modo di pubblicare.

## 2. I testi del corso

Proporli tu, dai documenti del cliente e dal riepilogo della fase 1, in italiano, e farli approvare (anche correggendoli).
Limiti di Elite, da rispettare già nella proposta:

| Testo | Limite |
|---|---|
| Titolo del corso | 140 caratteri |
| Titoli di capitoli e lezioni (vengono da `corso.json`) | 130 caratteri |
| Introduzione (una o due frasi, la si vede nell'elenco dei corsi) | 500 caratteri |
| Descrizione (per esempio a chi serve, cosa si impara, durata) | 5000 caratteri |
| Tag | al massimo 10, ciascuno fino a 40 caratteri, tutti insieme fino a 140 |
| Copertina | PNG o JPEG, fino a 2 MB |

In nessun testo ci sono `<` o `>`; i titoli stanno su una riga. Se un titolo di capitolo o lezione è troppo lungo, dirlo al
cliente e correggerlo in `corso.json` (e chiedere conferma) prima di pubblicare.

## 3. `testi-elite.json` e `pubblicazione.json`

Due file in `corsi/<corso>/`, con padroni diversi:

- **`testi-elite.json`** lo scrive **solo Claude** (gli strumenti lo leggono e basta), con i testi approvati;
- **`pubblicazione.json`** lo scrivono **solo gli strumenti** (`vimeo.mjs`, `elite.mjs`): **Claude non lo modifica mai**,
  né in parte né riscrivendolo tutto, e non consiglia mai al cliente di cancellarlo.

```json
{
  "titolo": "Sicurezza sul lavoro: rischio elettrico",
  "descrizione": "…",
  "introduzione": "…",
  "istruttore": "mario.rossi@azienda.it",
  "categoria": "Sicurezza",
  "tag": ["sicurezza", "elettrico"],
  "copertina": "corsi/sicurezza/copertina.jpg",
  "privacy": "privata"
}
```

- `istruttore`: l'indirizzo email, come lo stampa `node strumenti/elite.mjs istruttori` (righe `email — nome`). Se c'è un
  solo istruttore, proporlo; se ce ne sono più, far scegliere al cliente con AskUserQuestion.
- `privacy`: `"privata"`, salvo che il cliente chieda esplicitamente `"pubblica"`.
- `categoria` e `tag`: **solo se li dice il cliente**; altrimenti si omettono in `testi-elite.json`. Non inventarli.
- `copertina`: un percorso di file, oppure si omette. Con un'immagine del cliente (PNG o JPEG, fino a 2 MB): il suo
  percorso. Altrimenti `node strumenti/elite.mjs copertina <corso>` disegna un'immagine 1280×720 con il **titolo del
  corso** (quello di `testi-elite.json`: scriverlo prima) e logo, colori e font della prima lezione, in
  `corsi/<corso>/copertina.jpg`, senza mai sovrascrivere un'immagine che il cliente ha già indicato. Se il disegno non
  riesce, ripiega su un fotogramma a 2 secondi dal primo video (lo dice). Mostrarla al cliente e, se non gli piace,
  usare un'immagine sua.
- In `pubblicazione.json` stanno `riferimento`, `video`, `elite` e `cartellaVimeo`: li scrivono gli strumenti e
  **non si modificano mai a mano**. Se uno strumento dice che il file ha un valore inatteso, dire al cliente di
  scrivere a chi lo assiste: non si cancella e non si ricrea.

## 4. Riepilogo, caricamento, bozza

1. **Riepilogo** in un solo messaggio: titolo, introduzione, descrizione, istruttore, copertina, privacy, categoria e
   tag se ci sono, numero di video. Poi AskUserQuestion: «Pubblico il corso in bozza su Elite?». Senza un sì non si
   carica niente.
2. `node strumenti/vimeo.mjs <corso>`: carica i video in privato, uno dopo l'altro, e stampa righe `N%: …`. Riportarle al
   cliente con un messaggio breve ogni tanto («Caricamento su Vimeo: 40%»). Se si interrompe (connessione, computer in
   pausa), **basta rilanciare lo stesso comando**: riprende da dove era. Può durare a lungo con video grandi.
3. `node strumenti/elite.mjs pubblica <corso>`: serve che tutti i video siano `pronto`. Se lo strumento dice che non lo sono (Vimeo li
   sta ancora elaborando, o un video è cambiato), **rilanciare `node strumenti/vimeo.mjs <corso>`**, che aspetta
   l'elaborazione e aggiorna lo stato, e poi di nuovo `elite.mjs pubblica`: rilanciare solo `elite.mjs` non cambia nulla. Stampa
   «Corso creato in bozza: <indirizzo>» oppure «Il corso c'era già: <indirizzo>» (rilanciarlo non crea doppioni, ma
   nemmeno modifica il corso: le modifiche si fanno a mano su Elite).
4. Dire al cliente l'indirizzo del corso in bozza e: **«controllalo e pubblicalo tu su Elite»**. Poi
   `node strumenti/registro.mjs <corso> riepilogo` e `node strumenti/report.mjs <corso>`: la riga «Pubblicazione» deve
   avere ✓ con l'indirizzo. Consegnare di nuovo con SendUserFile `out/report.md` e `out/registro.md`, dicendo dove sono
   sul suo computer.

Ogni errore degli strumenti è una frase che dice dove correggere (le chiavi, un testo troppo lungo, un video non
pronto…): riferirla al cliente in parole semplici, aiutarlo a sistemare e rilanciare. Non ritentare a ripetizione.

## 5. Il registro

Gli strumenti (`chiavi`, `vimeo`, `elite`) si annotano da soli. Claude annota il resto, in italiano:

| Quando | Comando |
|---|---|
| Il cliente vuole pubblicare | `fase 3 "Pubblicazione"` |
| Testi, istruttore, copertina, privacy approvati | `nota utente "<cosa ha deciso>"` |
| Vimeo non basta, pubblicazione rinunciata | `nota decisione "…"` |
| Un problema che il cliente deve risolvere | `nota errore "…"` |

Mai nel registro: chiavi, token, indirizzi con codici. L'indirizzo del corso su Elite compare solo nel report.
