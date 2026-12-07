// Primitive condivise da tutte le scene (nate da un corso di prova, rese generiche sul brand).
// Tutto è funzione pura del frame: niente Math.random / Date. Movimento "fiducia professionale":
// ingressi ease-out, uscite ease-in brevi verso l'alto, overshoot solo sui piccoli pop.
import React, { useId } from 'react';
import { useCurrentFrame } from 'remotion';
import { EASE, bezier, mix, ramp, softShadow } from './Polish';
import { AREA, C, FONT, TIPO } from './tema';
import { useScena } from './tempi';

export { EASE, bezier, mix, ramp };
export const useF = () => useCurrentFrame();
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

// Forma delle card: angolo in alto a sinistra più arrotondato, gli altri più vivi
export const raggio = (r: number) => `${r}px ${Math.round(r * 0.3)}px ${Math.round(r * 0.3)}px ${Math.round(r * 0.3)}px`;

// ───────────── finestra di un beat: monta/smonta + uscita morbida verso l'alto ─────────────
export const Beat: React.FC<{ from: number; to: number; exit?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  from, to, exit = 14, children, style,
}) => {
  const f = useF();
  if (f < from - 1 || f > to) return null;
  const o = ramp(f, to - exit, exit, EASE.exit);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: 1 - o, transform: `translateY(${(-36 * o).toFixed(2)}px)`, filter: o > 0.01 ? `blur(${(o * 6).toFixed(2)}px)` : undefined, ...style }}>
      {children}
    </div>
  );
};

// ───────────── blur-slide: y + blur + opacity sullo stesso progresso, parola per parola ─────────────
// Testo con *parole in evidenza* (asterischi) e "|" per andare a capo.
export const Words: React.FC<{
  text: string; at: number; each?: number; dur?: number; dy?: number; blur?: number;
  style?: React.CSSProperties; accent?: string; accentStyle?: React.CSSProperties; align?: 'left' | 'center';
}> = ({ text, at, each = 3, dur = 22, dy = 40, blur = 14, style, accent = C.primario, accentStyle, align = 'left' }) => {
  const f = useF();
  const lines = text.split('|');
  let k = 0;
  return (
    <div style={{ fontFamily: FONT, textAlign: align, ...style }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ display: 'flex', flexWrap: 'wrap', columnGap: '0.26em', justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
          {ln.trim().split(/\s+/).map((w, wi) => {
            const acc = w.startsWith('*') || w.endsWith('*');
            const clean = w.replace(/\*/g, '');
            const p = ramp(f, at + k++ * each, dur, EASE.out);
            return (
              <span key={wi} style={{
                display: 'inline-block', opacity: p,
                transform: `translateY(${((1 - p) * dy).toFixed(2)}px)`,
                filter: p >= 0.999 ? undefined : `blur(${((1 - p) * blur).toFixed(2)}px)`,
                ...(acc ? { color: accent, ...accentStyle } : null),
              }}>{clean}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// Come Words, ma ogni parola entra quando la voce la dice: cerca nel copione la prima occorrenza
// dopo la parola precedente, a partire da `da` (predefinito: inizio voce). Una parola che la voce
// non dice (sigla scritta, punteggiatura a sé) entra `each` frame dopo la precedente.
export const Voce: React.FC<{
  text: string; da?: number; anticipo?: number; each?: number; dur?: number; dy?: number; blur?: number;
  style?: React.CSSProperties; accent?: string; accentStyle?: React.CSSProperties; align?: 'left' | 'center';
}> = ({ text, da, anticipo = 6, each = 3, dur = 22, dy = 40, blur = 14, style, accent = C.primario, accentStyle, align = 'left' }) => {
  const f = useF();
  const s = useScena();
  let cursore = da ?? s.voceDa;
  let prec = cursore - anticipo;
  const righe = text.split('|').map((ln) => ln.trim().split(/\s+/).map((w) => {
    const pulita = w.replace(/\*/g, '');
    const t = s.wDopo(pulita, cursore);
    if (t !== undefined) cursore = t;
    prec = t !== undefined ? t - anticipo : prec + each;
    return { pulita, acc: w.startsWith('*') || w.endsWith('*'), at: prec };
  }));
  return (
    <div style={{ fontFamily: FONT, textAlign: align, ...style }}>
      {righe.map((parole, li) => (
        <div key={li} style={{ display: 'flex', flexWrap: 'wrap', columnGap: '0.26em', justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
          {parole.map(({ pulita, acc, at }, wi) => {
            const p = ramp(f, at, dur, EASE.out);
            return (
              <span key={wi} style={{
                display: 'inline-block', opacity: p,
                transform: `translateY(${((1 - p) * dy).toFixed(2)}px)`,
                filter: p >= 0.999 ? undefined : `blur(${((1 - p) * blur).toFixed(2)}px)`,
                ...(acc ? { color: accent, ...accentStyle } : null),
              }}>{pulita}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// riga unica che emerge (etichette, chip, sottotitoli)
export const rise = (f: number, at: number, dur = 20, dy = 28): React.CSSProperties => {
  const p = ramp(f, at, dur, EASE.out);
  return { opacity: p, transform: `translateY(${((1 - p) * dy).toFixed(2)}px)`, filter: p >= 0.999 ? undefined : `blur(${((1 - p) * 10).toFixed(2)}px)` };
};

// rivelazione da sinistra + salita + dissolvenza, il contenuto non si deforma
export const Grow: React.FC<{ at: number; dur?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, dur = 20, children, style }) => {
  const f = useF();
  const p = ramp(f, at, dur, EASE.out);
  return (
    <div style={{
      opacity: Math.min(1, p * 1.6), transform: `translateY(${((1 - p) * 30).toFixed(2)}px)`,
      clipPath: p < 1 ? `inset(-80px ${((1 - (0.3 + 0.7 * p)) * 100).toFixed(2)}% -80px -40px)` : undefined, ...style,
    }}>{children}</div>
  );
};

// ───────────── card ─────────────
export const Card: React.FC<{ w?: number | string; h?: number | string; r?: number; tone?: 'bianco' | 'tenue' | 'primario' | 'scuro'; children?: React.ReactNode; style?: React.CSSProperties; lift?: number }> = ({
  w, h, r = 36, tone = 'bianco', children, style, lift = 1,
}) => {
  const bg = tone === 'bianco' ? C.bianco : tone === 'tenue' ? C.sfondo2 : tone === 'primario' ? C.primario : C.inchiostro;
  return (
    <div style={{
      position: 'relative', width: w, height: h, borderRadius: raggio(r), background: bg, boxSizing: 'border-box',
      border: tone === 'bianco' ? `1px solid ${C.linea}` : 'none',
      boxShadow: tone === 'tenue' ? 'none' : `inset 0 1px 0 rgba(255,255,255,0.6), ${softShadow(8 + 8 * lift, { color: '#1a1410', strength: 0.7 })}`,
      ...style,
    }}>{children}</div>
  );
};

// pop di una card: sale dal basso, leggera scala
export const pop = (f: number, at: number, dur = 24): React.CSSProperties => {
  const p = ramp(f, at, dur, EASE.snappy);
  return { opacity: Math.min(1, p * 2), transform: `translateY(${((1 - p) * 60).toFixed(2)}px) scale(${mix(0.94, 1, p).toFixed(4)})` };
};

export const Pill: React.FC<{ children: React.ReactNode; tone?: 'primario' | 'bianco' | 'scuro' | 'tenue'; size?: number; style?: React.CSSProperties; icon?: React.ReactNode }> = ({
  children, tone = 'bianco', size = TIPO.piccolo, style, icon,
}) => {
  const map = {
    primario: { bg: C.primario, fg: C.bianco, bd: 'none' },
    bianco: { bg: C.bianco, fg: C.inchiostro, bd: `1px solid ${C.linea}` },
    scuro: { bg: C.inchiostro, fg: C.bianco, bd: 'none' },
    tenue: { bg: C.sfondo2, fg: C.primarioScuro, bd: `1px solid ${C.linea}` },
  }[tone];
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: size * 0.4, padding: `${size * 0.42}px ${size * 0.8}px`, borderRadius: size,
      background: map.bg, color: map.fg, border: map.bd, fontFamily: FONT, fontWeight: 650, fontSize: size, lineHeight: 1,
      boxShadow: tone === 'tenue' ? 'none' : softShadow(6, { color: '#1a1410', strength: 0.5 }), whiteSpace: 'nowrap', ...style,
    }}>{icon}{children}</div>
  );
};

// Sottolineatura a pennarello (marker-underline-title): tratto a larghezza variabile, rivelato da sinistra in 10f
const mulberry32 = (a: number) => () => {
  let t = (a += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const buildStroke = (len: number, seed: number) => {
  const rand = mulberry32(seed);
  const N = 40;
  const top: string[] = [];
  const bot: string[] = [];
  const wob = Array.from({ length: N + 1 }, () => rand() - 0.5);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = t * len;
    const mid = 19 - t * 7 + Math.sin(t * Math.PI * 1.6 + 0.4) * 2.2 + wob[i] * 1.4;
    const wBase = 14 + Math.sin(t * Math.PI) * 6 - Math.max(0, t - 0.86) * 46 - Math.max(0, 0.06 - t) * 70;
    const w = Math.max(2.2, wBase + wob[i] * 3);
    top.push(`${x.toFixed(1)},${(mid - w / 2).toFixed(1)}`);
    bot.push(`${x.toFixed(1)},${(mid + w / 2).toFixed(1)}`);
  }
  return `M${top.join('L')}L${bot.reverse().join('L')}Z`;
};
export const Marker: React.FC<{ at: number; len: number; color?: string; seed?: number; style?: React.CSSProperties; width?: number | string }> = ({ at, len, color = C.primario, seed = 77, style, width }) => {
  const f = useF();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const draw = clamp01((f - at) / 10);
  const e = 1 - Math.pow(1 - draw, 2.2);
  const path = React.useMemo(() => buildStroke(len, seed), [len, seed]);
  if (draw <= 0) return null;
  return (
    <svg width={width ?? len} height={44} viewBox={`0 0 ${len} 44`} preserveAspectRatio="none" style={{ position: 'absolute', overflow: 'visible', ...style }}>
      <defs>
        <clipPath id={`r${uid}`}><rect x={0} y={-20} width={e * (len + 6)} height={60} /></clipPath>
        <filter id={`d${uid}`} x="-5%" y="-40%" width="110%" height="180%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.09 0.5" numOctaves={2} seed={7} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={1.8} xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.9" numOctaves={2} seed={19} result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 11.4" result="holes" />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
      </defs>
      <g clipPath={`url(#r${uid})`}><path d={path} fill={color} fillOpacity={0.9} filter={`url(#d${uid})`} /></g>
    </svg>
  );
};

// Parola timbrata (paper-title-card): scale 1.28→1 + blur 7→0 in 9f
export const Stamp: React.FC<{ text: string; at: number; each?: number; style?: React.CSSProperties; accentStyle?: React.CSSProperties; accent?: string }> = ({
  text, at, each = 4, style, accentStyle, accent = C.primario,
}) => {
  const f = useF();
  const ease = bezier(0.2, 0.75, 0.3, 1);
  let k = 0;
  return (
    <div style={{ fontFamily: FONT, textAlign: 'center', ...style }}>
      {text.split('|').map((ln, li) => (
        <div key={li} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: '0.26em' }}>
          {ln.trim().split(/\s+/).map((w, wi) => {
            const acc = w.includes('*');
            const t = ease(clamp01((f - (at + k++ * each)) / 9));
            return (
              <span key={wi} style={{ display: 'inline-block', opacity: t, transform: `scale(${(1.28 - 0.28 * t).toFixed(4)})`, filter: t < 0.999 ? `blur(${((1 - t) * 7).toFixed(2)}px)` : undefined, ...(acc ? { color: accent, ...accentStyle } : null) }}>
                {w.replace(/\*/g, '')}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// Linea che si disegna (connettori, frecce). p 0→1. Coordinate nell'area slide.
export const DrawLine: React.FC<{ d: string; p: number; color?: string; width?: number; style?: React.CSSProperties; w?: number; h?: number }> = ({
  d, p, color = C.inchiostro3, width = 4, style, w = 1920, h = 1080,
}) => (
  <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style }}>
    <path d={d} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
  </svg>
);

// Etichetta piccola maiuscola (occhiello)
export const Eyebrow: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = C.primario, style }) => (
  <div style={{ fontFamily: FONT, fontSize: TIPO.etichetta, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color, ...style }}>{children}</div>
);

// Deriva lenta per tenere viva l'inquadratura nelle pause (push-in 1→1+amt)
export const drift = (f: number, from: number, to: number, amt = 0.025) => 1 + amt * ramp(f, from, Math.max(1, to - from), EASE.smooth);
// Come drift, per un blocco largo `w` e alto `h` (px) centrato nella zona sicura: lo zoom si ferma prima che il blocco
// esca da AREA. Con un blocco largo quanto AREA resta fermo (drift() lo porterebbe fuori di 20 px per lato).
export const driftDentro = (f: number, from: number, to: number, w: number, h = 0, amt = 0.025) => {
  const max = Math.min(amt, w > 0 ? AREA.w / w - 1 : amt, h > 0 ? AREA.h / h - 1 : amt);
  return drift(f, from, to, Math.max(0, max));
};

// Intestazione di scena: occhiello + titolo a blur-slide, posizionata nella zona sicura
export const Intestazione: React.FC<{ at: number; eyebrow?: string; text: string; x: number; y: number; w: number; size?: number; align?: 'left' | 'center' }> = ({
  at, eyebrow, text, x, y, w, size = TIPO.titolo, align = 'left',
}) => {
  const f = useF();
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, textAlign: align }}>
      {eyebrow && <Eyebrow style={{ ...rise(f, at), textAlign: align }}>{eyebrow}</Eyebrow>}
      <Words text={text} at={at + (eyebrow ? 6 : 0)} align={align} style={{ marginTop: eyebrow ? 20 : 0, fontSize: size, fontWeight: 800, color: C.inchiostro, lineHeight: 1.08, letterSpacing: '-0.02em' }} />
    </div>
  );
};

// Seme deterministico
export const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
