// Token visivi del corso attivo, derivati da piano.brand. Le scene usano SOLO questi token
// e le misure di AREA: così la stessa scena funziona con e senza colonna avatar.
import { DATI } from '../attivo/dati';
import { caricaFont } from './font';

const b = DATI.piano.brand;

export const C = {
  primario: b.primario,
  primarioScuro: b.primarioScuro,
  sfondo: b.sfondo,
  sfondo2: b.sfondo2,
  inchiostro: b.inchiostro,
  inchiostro2: b.inchiostro2,
  inchiostro3: b.inchiostro3,
  linea: 'rgba(0,0,0,0.12)',
  bianco: '#FFFFFF',
  accenti: b.accenti.length ? b.accenti : [b.primario],
  avatarSfondo: b.avatarSfondo,
  // stati «non valido», «rifiutato», errori: un rosso fisso, leggibile su sfondo chiaro, che il marchio non dà
  errore: '#C62828',
};

export const FONT = caricaFont(b.font);

export const FPS = 30;
export const W = 1920;
export const H = 1080;

// ───────────── impaginazione: posizione dell'avatar ─────────────
// piano.posizioneAvatar (la sceglie il cliente nella fase 1, fissa per tutto il video):
// - 'lato' (predefinito): slide nei 2/3 di sinistra (1280×1080), avatar nel terzo di destra (640×1080);
// - 'angolo': slide a tutta larghezza, avatar sovrapposto in un riquadro 360×480 in basso a destra; il contenuto
//   delle scene (AREA) si ferma prima del riquadro, quindi non ci finisce sotto.
// Senza avatar le slide usano tutta la larghezza.
export const CON_AVATAR = DATI.piano.avatar;
export const POSIZIONE_AVATAR: 'lato' | 'angolo' = DATI.piano.posizioneAvatar ?? 'lato';
const A_LATO = CON_AVATAR && POSIZIONE_AVATAR === 'lato';
const IN_ANGOLO = CON_AVATAR && POSIZIONE_AVATAR === 'angolo';
export const LARGHEZZA_SLIDE = A_LATO ? 1280 : 1920;
export const AVATAR_BOX = IN_ANGOLO ? { x: 1500, y: 560, w: 360, h: 480 } : { x: 1280, y: 0, w: 640, h: 1080 };

// Zona sicura del contenuto di scena (coordinate dentro l'area slide): sopra c'è il logo, sotto la barra.
export const AREA = A_LATO ? { x: 80, y: 160, w: 1120, h: 800 } : IN_ANGOLO ? { x: 120, y: 160, w: 1340, h: 800 } : { x: 120, y: 160, w: 1680, h: 800 };

// Scala tipografica minima leggibile (≥3% dell'altezza per il testo da leggere, regola Q11 di video-shotcraft)
export const TIPO = CON_AVATAR
  ? { display: 104, titolo: 76, sottotitolo: 52, corpo: 40, piccolo: 34, etichetta: 30 }
  : { display: 124, titolo: 92, sottotitolo: 60, corpo: 44, piccolo: 36, etichetta: 30 };

export const alpha = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
