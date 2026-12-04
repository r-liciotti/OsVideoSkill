// Elementi fissi del video, uguali per ogni corso: sfondo delle slide, logo (sigla → angolo → chiusura),
// barra di avanzamento, colonna dell'avatar, segnaposto per le scene non ancora create.
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, staticFile } from 'remotion';
import { DATI } from '../attivo/dati';
import { EASE, Eyebrow, Words, bezier, mix, ramp, rise, useF } from './kit';
import { Grain } from './Polish';
import { AREA, AVATAR_BOX, C, FONT, LARGHEZZA_SLIDE, POSIZIONE_AVATAR, TIPO, alpha } from './tema';

const { piano, timeline } = DATI;
const DOCK = bezier(0.6, 0, 0.18, 1);

// ───────────── sfondo di ogni slide: fondo del marchio + luce morbida + forma in filigrana che deriva ─────────────
export const Sfondo: React.FC<{ seme?: number; tono?: 'chiaro' | 'primario' }> = ({ seme = 0, tono = 'chiaro' }) => {
  const f = useF();
  const dx = Math.sin((f + seme * 300) / 900) * 30;
  const pieno = tono === 'primario';
  const R = LARGHEZZA_SLIDE;
  return (
    <AbsoluteFill style={{ background: pieno ? C.primario : C.sfondo, width: R }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 60% at 30% 20%, ${pieno ? 'rgba(255,255,255,0.16)' : '#ffffff'} 0%, rgba(255,255,255,0) 70%)` }} />
      <svg width={R} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <path d={`M${R - 420 + dx} 1180 V760 C${R - 420 + dx} 650 ${R - 330 + dx} 560 ${R - 220 + dx} 560 H${R + 220} V1180 Z`} fill="none" stroke={pieno ? 'rgba(255,255,255,0.12)' : alpha(C.inchiostro, 0.05)} strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};

// ───────────── logo: grande al centro nella sigla, poi nell'angolo in alto a sinistra, al centro nella chiusura ─────────────
const LOGO_H = 64;
export const Logo: React.FC = () => {
  const f = useF();
  const ap = timeline.apertura;
  const fine = timeline.totale - timeline.chiusura;
  const ingresso = ramp(f, 6, 30, EASE.out);
  const d = ramp(f, ap - 24, 30, DOCK) - ramp(f, fine + 4, 30, DOCK);
  const s = mix(3.2, 1, d);
  const cx = LARGHEZZA_SLIDE / 2;
  return (
    <div style={{
      position: 'absolute', left: mix(cx, 72, d), top: mix(400, 48, d), height: LOGO_H,
      transform: `scale(${(s * mix(0.92, 1, ingresso)).toFixed(4)}) translate(${(-50 * (1 - d)).toFixed(3)}%, ${(-50 * (1 - d)).toFixed(3)}%)`,
      transformOrigin: '0 0', opacity: ingresso, filter: ingresso < 0.999 ? `blur(${((1 - ingresso) * 10).toFixed(2)}px)` : undefined,
    }}>
      <Img src={staticFile(piano.logo)} style={{ height: LOGO_H, width: 'auto', display: 'block' }} />
    </div>
  );
};

// ───────────── sigla e chiusura: titolo del corso sotto il logo centrato ─────────────
export const Apertura: React.FC = () => {
  const f = useF();
  const esce = ramp(f, timeline.apertura - 30, 14, EASE.exit);
  return (
    <AbsoluteFill style={{ width: LARGHEZZA_SLIDE }}>
      <Sfondo />
      <div style={{ position: 'absolute', left: AREA.x, width: AREA.w, top: 560, opacity: 1 - esce }}>
        <Words text={piano.titolo} at={30} align="center" style={{ fontSize: TIPO.titolo, fontWeight: 800, color: C.inchiostro, lineHeight: 1.08, letterSpacing: '-0.02em' }} />
        {piano.sottotitolo && (
          <div style={{ marginTop: 26, textAlign: 'center', fontFamily: FONT, fontSize: TIPO.sottotitolo * 0.7, fontWeight: 500, color: C.inchiostro2, ...rise(f, 48) }}>{piano.sottotitolo}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const Chiusura: React.FC = () => {
  const f = useF();
  return (
    <AbsoluteFill style={{ width: LARGHEZZA_SLIDE }}>
      <Sfondo />
      <div style={{ position: 'absolute', left: AREA.x, width: AREA.w, top: 560 }}>
        <Words text={piano.titolo} at={30} align="center" style={{ fontSize: TIPO.sottotitolo, fontWeight: 700, color: C.inchiostro2, lineHeight: 1.1 }} />
        <div style={{ marginTop: 30, height: 6, width: 160, marginLeft: 'auto', marginRight: 'auto', borderRadius: 3, background: C.primario, ...rise(f, 46) }} />
      </div>
    </AbsoluteFill>
  );
};

// ───────────── barra di avanzamento + numero scena (non è testo da leggere: dimensione ridotta ammessa) ─────────────
export const Footer: React.FC = () => {
  const f = useF();
  const fine = timeline.totale - timeline.chiusura;
  const vis = ramp(f, timeline.apertura, 24, EASE.out) * (1 - ramp(f, fine - 10, 20, EASE.out));
  if (vis <= 0) return null;
  const sc = timeline.scene;
  const cur = sc.reduce((acc, s, i) => (f >= s.da + 11 ? i : acc), 0);
  const x0 = AREA.x + 150;
  const x1 = AREA.x + AREA.w;
  const p = Math.min(1, Math.max(0, (f - timeline.apertura) / Math.max(1, fine - timeline.apertura)));
  return (
    <div style={{ position: 'absolute', inset: 0, width: LARGHEZZA_SLIDE, opacity: vis, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: AREA.x, top: 1006, fontFamily: FONT, fontSize: 26, fontWeight: 700, color: C.inchiostro, fontVariantNumeric: 'tabular-nums' }}>
        {String(cur + 1).padStart(2, '0')}<span style={{ color: C.inchiostro3, fontWeight: 500 }}> / {String(sc.length).padStart(2, '0')}</span>
      </div>
      <div style={{ position: 'absolute', left: x0, top: 1019, width: x1 - x0, height: 6, borderRadius: 3, background: alpha(C.inchiostro, 0.1), overflow: 'hidden' }}>
        <div style={{ width: `${(p * 100).toFixed(2)}%`, height: '100%', background: C.primario }} />
      </div>
      <Grain opacity={0.03} />
    </div>
  );
};

// ───────────── avatar: colonna destra (640×1080) o riquadro sovrapposto in basso a destra ─────────────
// Il video avatar è generato da HeyGen sulla stessa traccia voce del video (sigla compresa), quindi parte dal frame 0.
// Nel riquadro d'angolo il video 9:16 si ritaglia tenendo la parte alta (testa e spalle).
// Senza video (anteprima prima che HeyGen finisca) mostra una sagoma segnaposto.
export const ColonnaAvatar: React.FC = () => {
  const f = useF();
  const b = AVATAR_BOX;
  const angolo = POSIZIONE_AVATAR === 'angolo';
  const cornice = angolo ? { borderRadius: 24, boxShadow: `0 18px 48px ${alpha(C.inchiostro, 0.28)}`, opacity: ramp(f, 0, 20, EASE.out) } : {};
  return (
    <div style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, background: C.avatarSfondo, overflow: 'hidden', ...cornice }}>
      {timeline.avatarVideo ? (
        <OffthreadVideo src={staticFile(timeline.avatarVideo)} muted transparent={timeline.avatarTrasparente}
          style={{ width: b.w, height: b.h, objectFit: 'cover', objectPosition: angolo ? 'center top' : 'center' }} />
      ) : (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end', opacity: 0.55 }}>
          <svg width={Math.min(420, b.w * 0.72)} height={Math.min(420, b.w * 0.72) * (760 / 420)} viewBox="0 0 420 760">
            <circle cx={210} cy={250} r={105} fill={alpha(C.inchiostro, 0.12)} />
            <path d="M20 760 C20 520 100 420 210 420 C320 420 400 520 400 760 Z" fill={alpha(C.inchiostro, 0.12)} />
          </svg>
          <div style={{ position: 'absolute', top: angolo ? 28 : 120, fontFamily: FONT, fontSize: angolo ? 22 : 28, fontWeight: 700, letterSpacing: '0.14em', color: C.inchiostro3 }}>AVATAR</div>
        </AbsoluteFill>
      )}
      {/* filo di separazione tra slide e avatar (solo nella colonna) */}
      {!angolo && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, background: alpha(C.inchiostro, 0.08), opacity: ramp(f, 0, 20, EASE.out) }} />}
    </div>
  );
};

// ───────────── segnaposto: scena non ancora creata (anteprima dello storyboard) ─────────────
export const Segnaposto: React.FC<{ indice: number }> = ({ indice }) => {
  const f = useF();
  const s = piano.scene[indice];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: AREA.x, top: AREA.y + 40, width: AREA.w }}>
        <Eyebrow style={rise(f, 6)}>Scena {String(indice + 1).padStart(2, '0')} · {s.forma}</Eyebrow>
        <Words text={s.titolo} at={10} style={{ marginTop: 22, fontSize: TIPO.titolo, fontWeight: 800, color: C.inchiostro, lineHeight: 1.08 }} />
        <div style={{ marginTop: 40, fontFamily: FONT, fontSize: TIPO.piccolo, color: C.inchiostro2, lineHeight: 1.35, ...rise(f, 26) }}>{s.visivo}</div>
      </div>
    </AbsoluteFill>
  );
};
