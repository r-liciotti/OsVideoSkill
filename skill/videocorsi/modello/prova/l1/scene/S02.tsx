import React from 'react';
import { AREA, C, FONT, TIPO } from '../../../../src/motore';

// Scena del video di prova: una frase ferma con una barra colorata, visibile da subito.
export default function S02() {
  return (
    <div style={{ position: 'absolute', left: AREA.x, top: AREA.y, width: AREA.w, height: AREA.h, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40, fontFamily: FONT }}>
      <div style={{ width: 16, height: 260, borderRadius: 8, background: C.primario }} />
      <div style={{ fontSize: Math.round(TIPO.titolo * 1.2), fontWeight: 700, color: C.inchiostro, lineHeight: 1.1 }}>Tutto funziona bene.</div>
    </div>
  );
}
