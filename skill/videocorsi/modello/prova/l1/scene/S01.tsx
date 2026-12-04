import React from 'react';
import { AREA, C, FONT, TIPO } from '../../../../src/motore';

// Scena del video di prova: un titolo fermo, visibile da subito (la verifica controlla che lo schermo non sia uniforme).
export default function S01() {
  return (
    <div style={{ position: 'absolute', left: AREA.x, top: AREA.y, width: AREA.w, height: AREA.h, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <div style={{ fontSize: Math.round(TIPO.titolo * 1.4), fontWeight: 800, color: C.inchiostro, letterSpacing: '-0.02em' }}>Video di prova</div>
    </div>
  );
}
