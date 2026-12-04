# I metodi: B, C, D

Il metodo è la **prima domanda** della fase 1. Decide cosa si usa di HeyGen, come si muovono le slide e quali domande
fare dopo. Si spiega al cliente in una frase per metodo, senza gergo:

| Metodo | Al cliente | HeyGen |
|---|---|---|
| B | «Slide quasi ferme con una persona virtuale (avatar) che spiega, con la voce» | voce e avatar |
| C | «Slide animate con una voce che spiega» | solo voce |
| D | «Slide animate senza voce, da leggere (per esempio con la musica)» | niente |

Il metodo A (un video fatto per intero da HeyGen) arriverà in una versione successiva: se il cliente lo chiede, dirlo
e proporre B o C.

Il metodo vale per tutto il corso e sta in `corso.json` (`"metodo"`). I crediti si stimano con
`node strumenti/stima.mjs <corso>`: voce con B e C, avatar con B.

## Metodo B

Slide **statiche o con pochissima animazione**, con l'avatar che parla. Chi guarda segue la persona: le slide fanno da
appoggio e non devono competere con lei.

Domande del metodo (dopo la scelta del metodo):

1. **Voce:** come nel metodo C (sotto).
2. **Avatar:** il cliente sceglie l'aspetto dalla galleria del connettore ([heygen.md](heygen.md), «Avatar»).
3. **Livello dell'avatar:** i livelli che il connettore offre oggi sono Avatar III, Avatar 6 Turbo e Avatar 6 Pro
   (`avatar_iii`, `heygen-avatar-6-turbo`, `heygen-avatar-6`). Mostrare il costo di ciascuno per la durata scelta: lo
   stampa `stima.mjs <corso>` («Costo dell'avatar per livello»). Un livello «da misurare» si dice così com'è. Il
   livello scelto va in `corso.json` (`"avatar"`) e in `piano.avatarHeygen.engine`, se il look lo supporta
   (`supported_api_engines`).
4. **Posizione dell'avatar:** HeyGen fa l'avatar in un video rettangolare, che si può mettere dove si vuole. Due
   possibilità, da mostrare al cliente con una frase ciascuna:
   - **a lato (proposta):** le slide occupano i due terzi di sinistra, l'avatar il terzo di destra, a tutta altezza;
   - **sovrapposto in un angolo:** le slide usano quasi tutta la larghezza, l'avatar sta in un riquadro in basso a
     destra (testa e spalle).
   La scelta vale per tutto il corso e va in ogni `piano.json`: `"posizioneAvatar": "lato"` oppure `"angolo"` (senza
   il campo vale `"lato"`).

Regole delle slide (da incollare nel brief degli agenti: [brief-agente.md](brief-agente.md), sezione «Metodo B: slide
quasi ferme»):

- niente movimenti continui (niente zoom lenti, scorrimenti, oggetti che fluttuano, sfondi animati);
- entrate brevi (al massimo mezzo secondo), poi il testo resta fermo mentre l'avatar parla;
- un elemento nuovo compare quando viene detto, come negli altri metodi, ma senza effetti vistosi;
- poco testo per slide: parole chiave, non frasi lunghe.

## Metodo C

Slide **animate**, come i video fatti finora, con la voce HeyGen. Niente avatar: le slide usano tutta la larghezza.

Domande del metodo:

1. **Voce:** il cliente sceglie una voce italiana dal connettore ([heygen.md](heygen.md), «Scelta della voce»):
   ascoltando le anteprime (`choose_voice`) oppure lasciando proporre 3-4 voci a Claude. Niente provini.
2. **Ritmo:** normale o più posato (`speed` 1 oppure 0,95).

## Metodo D

Slide **animate** senza voce: niente HeyGen e niente crediti. Il video si legge, quindi le slide portano più testo e
restano più a lungo; di solito c'è la musica di sottofondo.

Domande del metodo:

1. **Musica:** quasi sempre sì ([suoni.md](suoni.md)).
2. **Tempo di lettura:** normale o più lento (le durate si stimano dal copione come se fosse letto, 140 parole al
   minuto; per un pubblico che legge piano si allungano le pause).

Nella produzione: `node strumenti/monta-audio.mjs <corso>/<lezione> --senza-voce` invece della voce HeyGen.
