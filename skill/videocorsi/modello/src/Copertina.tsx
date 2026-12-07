// Copertina del corso per Elite: un'immagine ferma 1920×1080 con logo, colori e font della prima lezione e il titolo
// del CORSO (non della lezione). La rende elite.mjs copertina, che la riduce a JPEG 1280×720.
// Sempre a tutta larghezza, anche se il corso ha l'avatar: la copertina non ha la colonna dell'avatar.
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { DATI } from './attivo/dati';
import { C, FONT, H, W, alpha } from './motore/tema';

export type CopertinaProps = { titolo: string };

// il titolo può arrivare a 140 caratteri (limite di Elite): più è lungo, più è piccolo, sempre leggibile in miniatura
const corpo = (titolo: string) => (titolo.length <= 40 ? 120 : titolo.length <= 80 ? 96 : 76);

export const Copertina: React.FC<CopertinaProps> = ({ titolo }) => (
  <AbsoluteFill style={{ background: C.sfondo, width: W, height: H }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 60% at 30% 20%, #ffffff 0%, rgba(255,255,255,0) 70%)` }} />
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      <path d={`M${W - 420} ${H + 100} V760 C${W - 420} 650 ${W - 330} 560 ${W - 220} 560 H${W + 220} V${H + 100} Z`} fill="none" stroke={alpha(C.inchiostro, 0.05)} strokeWidth={3} />
    </svg>
    <div style={{ position: 'absolute', left: 160, right: 160, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 64 }}>
      <Img src={staticFile(DATI.piano.logo)} style={{ height: 120, width: 'auto', display: 'block' }} />
      <div style={{ fontFamily: FONT, fontSize: corpo(titolo), fontWeight: 800, color: C.inchiostro, lineHeight: 1.08, letterSpacing: '-0.02em', textAlign: 'center' }}>{titolo}</div>
      <div style={{ height: 10, width: 200, borderRadius: 5, background: C.primario }} />
    </div>
  </AbsoluteFill>
);
