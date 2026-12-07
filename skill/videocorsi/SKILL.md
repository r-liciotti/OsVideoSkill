---
name: videocorsi
description: Crea un video corso di formazione (slide animate, con voce HeyGen e a richiesta un avatar) a partire dal logo e dai documenti del cliente, diviso in capitoli e lezioni, un video per lezione o un video unico. Si prepara da sola sul computer del cliente (Mac o Windows), fa le domande una volta sola, mostra un riepilogo con la stima dei crediti HeyGen e poi lavora da sola fino ai video finiti. Usare quando l'utente chiede di "fare un video corso", "trasformare questi documenti in video", "creare un corso di formazione con avatar o voce", o nomina la skill videocorsi.
---

# Videocorsi

Dal logo e dai documenti del cliente a uno o più MP4 1920×1080: slide animate, voce italiana HeyGen se il metodo la
prevede, avatar HeyGen nel metodo B. Il cliente non è un tecnico: si parla in italiano semplice, senza gergo, e non si
mostrano errori grezzi.

## Principi che non si negoziano

1. **Prima la voce, poi i tempi.** Il copione di ogni scena diventa un audio; le durate reali decidono i tempi del
   video. Le pause si fanno con silenzio, **mai stirando l'audio**. Le animazioni si agganciano alle parole
   (`w('parola')`), mai a secondi fissi.
2. **Slide e copione si progettano insieme.** Ciò che si vede compare quando viene detto; ciò che viene detto ha
   qualcosa da guardare.
3. **I crediti HeyGen sono del cliente.**
   - Niente chiamate HeyGen prima dell'ok esplicito al riepilogo della fase 1.
   - Una generazione per copione; **mai ripetere da soli una chiamata fallita o scaduta**: si chiede.
   - Niente provini di voce. Se la spesa supera la stima approvata, ci si ferma e si chiede (fase 2).
4. **Chiavi e credenziali mai in chat.** HeyGen passa solo dal connettore MCP già autorizzato dal cliente; le chiavi di
   Vimeo ed Elite stanno in un file che il cliente compila da sé e che Claude non apre mai (fase 3). Claude non crea
   account e non scrive password.
5. **Voce, musica ed effetti si propongono con un motivo** (pubblico, tono, scopo) e il cliente conferma. Guida:
   [references/suoni.md](references/suoni.md).
6. **Dopo l'ok al riepilogo non si fanno domande**, salvo i problemi che solo il cliente può risolvere (connettore
   scollegato, crediti finiti, un costo in più).

## Dove sono le cose

Ci sono due cartelle:

- **la cartella della skill** (quella di questo file, sotto: `<skill>`): istruzioni, `prepara.mjs` e il modello;
- **la cartella di lavoro** del cliente: `Documenti/Videocorsi` nella sua cartella personale (Mac:
  `$HOME/Documents/Videocorsi`; Windows: `%USERPROFILE%\Documents\Videocorsi`). La crea `prepara.mjs`, che ci copia
  il modello e ci installa il motore `os-engine`. **Tutti i comandi qui sotto si lanciano da lì** (prima `cd` nella
  cartella di lavoro; con percorsi tra virgolette, perché possono contenere spazi).

Nella cartella di lavoro:

| Cosa | Dove |
|---|---|
| Script (solo Node, uguali su Mac e Windows) | `strumenti/` |
| Motore del montaggio (non si modifica per un singolo corso) | `src/motore/`, `src/Video.tsx` |
| Un corso: struttura, documenti, registro, avanzamento | `corsi/<corso>/` con `corso.json`, `input/`, `registro.jsonl`, `lavoro.json` |
| Una lezione (un video) | `corsi/<corso>/<lezione>/` |
| Storyboard e copione della lezione | `corsi/<corso>/<lezione>/piano.json` |
| Tempi in frame (generato) | `corsi/<corso>/<lezione>/timeline.json` |
| Una scena (scritta dagli agenti) | `corsi/<corso>/<lezione>/scene/Sxx.tsx` |
| Audio HeyGen, musica, effetti | `corsi/<corso>/<lezione>/audio/`, `suoni.json` |
| Logo, voce montata, avatar | `corsi/<corso>/<lezione>/public/` |
| Fogli di controllo e video finale | `corsi/<corso>/<lezione>/out/` (`<lezione>.mp4`) |
| Testi del corso per Elite (fase 3, li scrive Claude) | `corsi/<corso>/testi-elite.json` |
| Stato della pubblicazione (fase 3, lo scrivono solo gli strumenti: Claude non lo modifica mai) | `corsi/<corso>/pubblicazione.json` |
| Schede di movimento e demo | `node_modules/os-engine/catalogo/references/shots/`, `node_modules/os-engine/catalogo/demos/` |

Una lezione si indica sempre come **`<corso>/<lezione>`** (sotto: `<id>`, per esempio `sicurezza/rischio-elettrico`).
Il corso da solo (`<corso>`) vale per `lezioni.mjs`, `avanzamento.mjs`, `stima.mjs` (stima dei crediti), `registro.mjs`,
`testo-documenti.mjs` e `render.mjs <corso> --tutte`.

Guide da leggere quando servono:
- [references/preparazione.md](references/preparazione.md): Node.js privato, se manca. Solo nella fase 0.
- [references/metodi.md](references/metodi.md): i metodi B, C, D e le loro domande. **Prima della fase 1.**
- [references/storyboard.md](references/storyboard.md): regole del copione, forme di scena, formato di `piano.json`.
- [references/heygen.md](references/heygen.md): voce e avatar dal connettore, costi, regole sui tentativi.
- [references/brief-agente.md](references/brief-agente.md): il brief degli agenti che scrivono le scene.
- [references/controllo.md](references/controllo.md): la revisione indipendente dei fogli di controllo.
- [references/suoni.md](references/suoni.md): voce, musica ed effetti, `suoni.json`, licenze.
- [references/pubblicazione.md](references/pubblicazione.md): fase 3, pubblicazione su Vimeo ed Elite, chiavi, testi.

## Il registro (sempre)

Ogni corso ha un registro, `corsi/<corso>/registro.jsonl`, che alla fine diventa una pagina leggibile per il cliente.
Gli script si registrano da soli. Il resto lo annota Claude con `node strumenti/registro.mjs <corso> …`, subito e
**sempre in italiano** (anche quando riporta il resoconto di un agente o del revisore scritto in un'altra lingua):

| Quando | Comando |
|---|---|
| All'inizio di ogni fase (dopo `nuovo-corso`) | `fase <n> "<nome>"` |
| Decisioni del cliente | `nota utente "<cosa ha deciso>"` |
| Saldo HeyGen prima delle chiamate e a fine lavoro (`get_current_user`) | `crediti <premium remaining> --momento prima` / `dopo` |
| Ogni chiamata HeyGen, riuscita o no | `nota heygen "<cosa>" --strumento <tool> --scena Sxx --secondi <durata> --esito ok\|errore` |
| Lancio e fine di ogni agente | `nota agente "<scene> lanciate"` / `nota agente "<scena> finita" --minuti 4.3 --token 115016` |
| Tempo di lavoro stimato nel riepilogo | `tempo <minuti>` |
| Esito della revisione indipendente di una lezione | `nota revisione "<quante correzioni, fatte o no>"` (con `<corso>/<lezione>`) |
| Problemi e scelte | `nota errore "…"` / `nota decisione "…"` |

Mai nel registro indirizzi (`upload_url`, `audio_url`, `video_url`), chiavi o dati personali: lo script li rifiuta.

Dal registro nasce anche il **report di controllo**, `corsi/<corso>/out/report.md`: esito in cima («Tutto a posto» o
«Da controllare: …») e i controlli ✓/✗ (preparazione e versioni, prova del PC, scene, audio, controllo finale,
revisione, video, grafica dei render, crediti HeyGen, pubblicazione se chiesta, errori degli script risolti o no), i tempi contro la stima e il
computer. Si aggiorna da solo dopo ogni script e ogni nota; `node strumenti/report.mjs <corso>` aggiunge le
informazioni del computer e ne stampa l'esito.

## Fase 0: preparazione

1. **Node.js.** `node --version`. Se non risponde o è sotto la 23.6: [references/preparazione.md](references/preparazione.md)
   (copia privata di Node, senza permessi di amministratore). Da lì in avanti si usa quel Node per percorso completo.
2. **Controllo.** `node "<skill>/prepara.mjs" --controlla`.
   - «Pronta.»: dire al cliente «Sono pronta» e passare alla fase 1.
   - «Da preparare: …»: dire al cliente cosa succede e quanto ci vuole, per esempio «Preparo gli strumenti per fare i
     video: la prima volta ci vogliono 2-3 minuti. Intanto possiamo cominciare con
     le domande.» Poi lanciare `node "<skill>/prepara.mjs"` **in background** e cominciare la fase 1.
3. **Esito.** `prepara.mjs` stampa poche righe; l'ultima è «Pronta.» oppure «Non pronta: <motivo>. Dettagli in <file>».
   - Dire «Sono pronta» **solo** dopo «Pronta.»: vuol dire che ha reso e controllato un video di prova.
   - Con «Non pronta»: dire il motivo in una frase e cosa fare (per esempio controllare la connessione). Si può
     rilanciare: riprende dal passo non riuscito. Il file di dettagli serve a Claude, non al cliente.
   - Nessuna produzione (fase 2) prima di «Pronta.».
4. **Account HeyGen.** Solo con i metodi B e C, appena il cliente ha scelto il metodo: `get_current_user` dal
   connettore HeyGen. Se il connettore manca o non risponde, spiegare come collegarlo: in Claude, Impostazioni →
   Connettori → HeyGen → Collega, con l'account HeyGen del cliente. Con il metodo D non serve HeyGen.

## Fase 1: domande e riepilogo

Leggere prima i documenti, poi chiedere: 1-3 domande per volta, con AskUserQuestion e opzioni concrete ricavate dai
documenti. Approfondire finché è tutto chiaro; se il cliente dice «andiamo avanti», si procede con quello che c'è.

1. **Il metodo, per primo** ([references/metodi.md](references/metodi.md)): B (slide quasi ferme con avatar e voce),
   C (slide animate con voce), D (slide animate senza voce, niente HeyGen). Il metodo A (video fatto da HeyGen)
   arriverà più avanti: dirlo solo se il cliente lo chiede.
2. **Le domande del metodo**, da [references/metodi.md](references/metodi.md): voce; con B anche avatar, livello
   dell'avatar (con il costo di ciascun livello per la durata scelta, da `stima.mjs`) e **posizione dell'avatar**
   (proposta: riquadro a lato).
3. **Risorse:** logo, documenti, eventuali immagini o schermate. Senza logo: proporre un logo semplice con il nome
   dell'azienda o del corso (un file SVG scritto da Claude con i colori scelti), mostrarlo e farlo confermare. I documenti si leggono subito dove il cliente li ha
   messi; dopo `nuovo-corso` (che li copia in `corsi/<corso>/input/`) `node strumenti/testo-documenti.mjs <corso>`
   ne estrae il testo (.docx, .pptx, .txt, .md) in `input/testo/`; i PDF si leggono con Read. Guardare il logo per
   proporre i colori.
4. **Obiettivo e pubblico:** chi guarda, cosa deve saper fare alla fine, se c'è un obbligo di legge.
5. **Tono:** istituzionale, colloquiale o tecnico; cosa enfatizzare o evitare.
6. **Marchio:** colori dal logo (primario, primario scuro, sfondo chiaro, inchiostri, 2-3 accenti) e un font tra Inter,
   Montserrat, Roboto, Open Sans, Poppins, Source Sans 3, Titillium Web, Lato.
7. **Musica ed effetti** ([references/suoni.md](references/suoni.md)): proposta con un motivo, conferma.
8. **Durata e struttura.** Durata totale (per esempio 20 minuti, 1 ora, 3 ore) e divisione in capitoli e lezioni.
   **Proposta: un video per lezione** (5-20 minuti ciascuno). Il video unico solo se il cliente lo vuole.

Poi:

- Scrivere la struttura in un file JSON fuori da `corsi/` (per esempio `.videocorsi/<corso>-struttura.json`):
  `{ "titolo", "metodo": "B"|"C"|"D", "videoUnico": true|false, "durata": <minuti di tutto il corso>,
  "avatar": "<livello>" (solo B), "capitoli": [{ "titolo", "lezioni": [{ "id", "titolo" }] }] }`. Nomi di corso e
  lezioni: minuscole, numeri e trattini. Con `videoUnico` un capitolo con una lezione.
- `node strumenti/nuovo-corso.mjs <corso> --logo <file> --struttura <file.json> --documenti <file> …`: controlla la
  struttura e crea le cartelle. Se rifiuta, correggere il file e rilanciare.
- `node strumenti/stima.mjs <corso>`: minuti, crediti della voce e dell'avatar. Un livello «da misurare» si dice al
  cliente così com'è («il costo dell'avatar non è ancora misurato: il totale è almeno N crediti»).
- **Riepilogo** in un unico messaggio: struttura (capitoli, lezioni, durata), metodo, voce, avatar con livello e
  posizione, musica ed effetti, crediti HeyGen stimati con il saldo attuale (`get_current_user`), tempo stimato (le
  slide le scrivono più agenti insieme; il render richiede circa 35 minuti per ogni ora di video su un Mac Intel).
- **Ok esplicito** con AskUserQuestion. Senza un sì non si va avanti e non si chiama HeyGen.
- Annotare tutto nel registro (`fase 1 "Domande e riepilogo"`, `nota utente …`, `tempo <minuti>` con il tempo stimato
  nel riepilogo).

## Fase 2: produzione

Nessuna domanda al cliente (salvo i casi del principio 6). Un messaggio breve a ogni passo, con la riga di
`node strumenti/avanzamento.mjs <corso>` (per esempio «40%: slide 6 di 15»).

1. **Storyboard e copione di ogni lezione** ([references/storyboard.md](references/storyboard.md)): scrivere
   `corsi/<corso>/<lezione>/piano.json` con `posizioneAvatar` se il metodo è B; `node strumenti/stima.mjs <id>` e
   correggere ogni ERRORE. Il copione rispetta il budget di parole della durata scelta (140 parole al minuto).
2. **Controllo della spesa.** Con i piani scritti, `node strumenti/stima.mjs <corso>` stima i crediti dai copioni. Se il
   totale supera di oltre il 10% quello del riepilogo approvato, fermarsi e chiedere al cliente.
3. **Piano del lavoro:** `node strumenti/avanzamento.mjs <corso> --crea`. Dopo ogni passo finito:
   `node strumenti/avanzamento.mjs <corso> --fatto <lezione>/<passo>` (passi: `voce` (solo B e C), una scena `Sxx`,
   `avatar` (solo B), `render`) e il messaggio con la riga stampata.
4. **Per ogni lezione, nell'ordine:**
   - **Voce** (B e C), da [references/heygen.md](references/heygen.md): `get_current_user` e
     `registro.mjs <corso> crediti <n> --momento prima` alla prima lezione; una `create_speech_without_player` per
     scena, in parallelo; `audio/heygen.json`; `node strumenti/scarica-audio.mjs <id>`; `node strumenti/monta-audio.mjs <id>`.
     Con il metodo D: `node strumenti/monta-audio.mjs <id> --senza-voce`.
   - **Musica** (se scelta): `node strumenti/musica.mjs scegli <id> <brano>` (o `utente`, `nessuna`), uguale per tutte
     le lezioni salvo scelta diversa del cliente.
   - **Slide:** agenti in parallelo (strumento Agent, `model: "sonnet"`), un agente ogni 2-3 scene, al massimo 6
     agenti alla volta, con il brief di [references/brief-agente.md](references/brief-agente.md); con il metodo B
     anche la sezione «Metodo B: slide quasi ferme», con il metodo D la sezione «Metodo D: senza voce».
   - **Avatar** (B), mentre gli agenti lavorano: [references/heygen.md](references/heygen.md), sezione «Avatar».
   - **Controllo:** `node strumenti/fotogrammi.mjs <id> --tag finale` (compila la lezione: un errore in una scena si
     rimanda al suo agente), guardare tutti i fogli; revisione indipendente con
     [references/controllo.md](references/controllo.md) in un agente nuovo; correggere ciò che conferma e annotare
     l'esito: `registro.mjs <id> nota revisione "…"`.
   - **Chrome che si chiude** («Chrome si chiude appena parte» da `fotogrammi`, dalla verifica o dal render): non
     rilanciare e non lasciare che gli agenti ritentino, perché lo script ha già riprovato col processore. Annotarlo
     (`nota errore`), chiedere al cliente di lanciare lo stesso comando da PowerShell (o dal Terminale), fuori da
     Claude, e poi guardare i fogli che produce.
   - **Effetti sonori** (se scelti), a scene approvate: `suoni.json.effetti` e `node strumenti/monta-suoni.mjs <id>`.
   - **Render:** `node strumenti/render.mjs <id>` → `corsi/<corso>/<lezione>/out/<lezione>.mp4`. Il video si rende a
     pezzi con una cache: un render interrotto o ripetuto rifà solo i pezzi mancanti o cambiati («pezzi riusati X/Y»).
     Un render alla volta per lezione. In alternativa, a lezioni pronte, `node strumenti/render.mjs <corso> --tutte`.
5. **Fine:** `get_current_user` e `registro.mjs <corso> crediti <n> --momento dopo`;
   `node strumenti/registro.mjs <corso> riepilogo`; `node strumenti/report.mjs <corso>`. Con «Da controllare»,
   sistemare ciò che si può (per esempio un controllo finale o una revisione mancanti) e rilanciarlo; il resto si dice
   al cliente in parole semplici. Consegnare con SendUserFile i video, il report `corsi/<corso>/out/report.md`,
   `out/registro.md` e, con musica o effetti, `out/crediti-audio.md`, dicendo dove sono sul suo computer. Dire durata,
   lezioni, tempo impiegato, l'esito del report e **crediti HeyGen consumati accanto alla stima del riepilogo**.

**Dopo la voce non si cambia il copione da soli:** il testo è già audio pagato. Un cambio di copione è una correzione
della revisione, con il suo costo.

## Revisione

1. Chiedere se i video vanno bene, lezione per lezione o tutti insieme.
2. Correzione mirata: si rifà solo la lezione o la scena indicata. Una scena che cambia solo nelle slide si corregge
   e si rende di nuovo (`render.mjs <id>`: i pezzi uguali si riusano).
3. Con HeyGen, **prima il costo e l'ok**: un copione che cambia vuol dire una nuova voce per quella scena e, nel metodo
   B, un nuovo avatar per tutta la lezione. Dire quanti crediti servono (`stima.mjs`), aspettare il sì.
4. Ripetere finché il cliente approva. Annotare ogni giro nel registro (`fase` e `nota utente`).

## Fase 3: pubblicazione

Dopo l'approvazione dei video chiedere con AskUserQuestion: «Vuoi che pubblichi il corso su Elite?». Con **no** si
consegnano i file come nella fase 2 (punto 5 «Fine») e finisce qui. Con **sì**: `registro.mjs <corso> fase 3
"Pubblicazione"` e, nell'ordine, i passi sotto. Tutti i dettagli (chiavi, testi, limiti di Elite, `pubblicazione.json`,
errori) sono in [references/pubblicazione.md](references/pubblicazione.md): leggerlo prima di cominciare.

**Regole di sicurezza (non si negoziano).** Il file delle chiavi (percorso stampato da `chiavi.mjs`) non si apre, non si
legge, non si stampa e non si cerca dentro: lo legge solo lo script. Le chiavi non si chiedono in chat; se il cliente ne
incolla una, dirgli di scriverla nel file e di non riusare quel messaggio. La skill non cancella mai niente su Vimeo
né su Elite. Il corso nasce sempre in **bozza**: lo pubblica il cliente su Elite.

1. **Chiavi.** `node strumenti/chiavi.mjs`: crea il file se manca e dice per ogni chiave se va bene. Finché non esce senza
   errore (su ogni riga compare «presente e valida…»), guidare il cliente a compilarlo e rilanciare. La chiave di Elite
   deve avere i permessi **Lettura** e **Scrittura**. Con «serve un abbonamento a pagamento» (Vimeo gratuito): spiegare in
   parole semplici che il piano a pagamento è necessario e che il cliente può attivarlo e riprovare; altrimenti annotare
   `nota decisione`, consegnare i file come oggi e fermarsi. Nessun'altra strada.
2. **Testi.** Proporre titolo, descrizione e introduzione dai documenti e dal riepilogo, nei limiti di Elite; scrivere
   l'approvato in `corsi/<corso>/testi-elite.json` (solo Claude lo scrive; `pubblicazione.json` è degli strumenti e non si
   modifica mai). Il cliente può correggere.
3. **Istruttore.** `node strumenti/elite.mjs istruttori`: se ce n'è uno solo, proporlo; altrimenti farlo scegliere.
4. **Copertina.** Un'immagine del cliente (PNG o JPEG fino a 2 MB), oppure `node strumenti/elite.mjs copertina <corso>`
   (il titolo del corso scritto al punto 2, con il marchio della prima lezione: da mostrare al cliente). **Categoria e tag** solo se li dice il cliente.
   **Privacy** privata, salvo richiesta.
5. **Riepilogo e ok** con AskUserQuestion: titolo, testi, istruttore, copertina, privacy, numero di video. Senza un sì
   non si carica niente.
6. **Caricamento.** `node strumenti/vimeo.mjs <corso>` (a lungo; se si interrompe, si rilancia e riprende), un messaggio
   breve con le percentuali che stampa. Poi `node strumenti/elite.mjs pubblica <corso>`.
7. **Fine.** Dire l'indirizzo del corso in bozza e «controllalo e pubblicalo tu su Elite». Poi rigenerare il report e il
   riepilogo del registro: `node strumenti/registro.mjs <corso> riepilogo` e `node strumenti/report.mjs <corso>` (riga
   «Pubblicazione» con ✓). Consegnare di nuovo con SendUserFile il report `corsi/<corso>/out/report.md` e `out/registro.md`,
   dicendo dove sono sul suo computer (come nella fase 2, punto 5 «Fine»). Ogni errore degli script è una frase che dice
   dove correggere: riferirla al cliente e annotarla (`nota errore`); le scelte del cliente con `nota utente`.

## Comandi utili

```bash
node strumenti/lezioni.mjs <corso>
```
Le lezioni del corso con lo stato di ciascuna (piano, voce, scene, video).

```bash
node strumenti/render.mjs <id> --studio
```
Anteprima della lezione nel browser, per scorrerla a mano (si chiude con Ctrl+C; dopo una modifica va riaperta).

```bash
node strumenti/fotogrammi.mjs <id> --scene S03 --singoli
```
Immagini a piena risoluzione di una scena.

## Crediti

Le schede di movimento e le demo del catalogo di `os-engine`, e `src/motore/Polish.tsx`, vengono da
[video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (Apache 2.0, © 2026 Wei Yihao). Vedi
`<skill>/LICENSE-video-shotcraft` e `node_modules/os-engine/catalogo/NOTICE`.
