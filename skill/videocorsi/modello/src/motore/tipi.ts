// Forme dei dati di un corso. piano.json lo scrive la skill dopo l'approvazione dello storyboard;
// timeline.json lo genera scripts/monta-audio.mjs (anche in prova, con --prova) dalle durate reali dell'audio.

export type Brand = {
  primario: string; // colore principale del marchio (titoli, accenti)
  primarioScuro: string;
  sfondo: string; // fondo delle slide
  sfondo2: string; // fondo secondario (pannelli, card tenui)
  inchiostro: string; // testo principale
  inchiostro2: string; // testo secondario
  inchiostro3: string; // etichette, numeri tenui
  accenti: string[]; // colori di supporto presi dal logo (max 6)
  font: string; // uno dei FONT_DISPONIBILI (vedi font.ts)
  avatarSfondo: string; // colore della colonna avatar = background passato a HeyGen
};

export type ScenaPiano = {
  id: string; // S01, S02, …
  titolo: string;
  testo: string; // copione parlato, in forma leggibile (sigle e numeri scritti per esteso)
  visivo: string; // cosa mostra la slide, frase per frase
  forma: string; // forma di scena dal catalogo (references/forme-scena.md)
  shotcraft?: string[]; // schede del catalogo di os-engine (categoria/nome, da video-shotcraft) da usare come riferimento di movimento
  parole?: string[]; // parole chiave su cui agganciare le animazioni
  pausaPrima?: number; // secondi di silenzio prima della voce (default 0.7)
  pausaDopo?: number; // secondi di silenzio dopo la voce (default 0.4)
  transizione?: 'spinta' | 'dissolvenza' | 'stacco';
};

export type Piano = {
  titolo: string;
  sottotitolo?: string;
  slug: string;
  logo: string; // percorso relativo a corsi/<slug>/public
  avatar: boolean;
  posizioneAvatar?: 'lato' | 'angolo'; // con avatar: colonna destra (predefinito) o riquadro in basso a destra
  apertura: number; // secondi di sigla iniziale senza voce
  chiusura: number; // secondi di chiusura senza voce
  brand: Brand;
  voce?: { voiceId: string; nome?: string; engine?: string; speed?: number; language?: string };
  avatarHeygen?: { avatarId: string; nome?: string; engine?: string; trasparente?: boolean };
  scene: ScenaPiano[];
};

export type ScenaTempi = {
  id: string;
  da: number; // frame globale in cui la scena inizia a entrare
  durata: number; // frame della scena (pausa prima + voce + pausa dopo)
  voceDa: number; // frame locale in cui parte la voce
  voceFine: number; // frame locale in cui finisce la voce
  parole: [string, number][]; // [parola normalizzata, frame locale] in ordine di pronuncia
  stimato: boolean; // true = tempi delle parole stimati (audio di prova o HeyGen senza tempi per parola)
};

export type Timeline = {
  fps: number;
  prova?: boolean; // true = traccia di prova in silenzio, non ancora la voce HeyGen
  senzaVoce?: boolean; // true = video senza voce per scelta (si può consegnare)
  totale: number;
  apertura: number; // frame
  chiusura: number; // frame
  audio: string | null; // percorso in public/ della voce montata
  avatarVideo: string | null; // percorso in public/ del video avatar
  avatarTrasparente: boolean;
  scene: ScenaTempi[];
};

export type DatiCorso = {
  piano: Piano;
  timeline: Timeline;
};
