// Icone a tratto (griglia 48×48, linea uniforme): ogni icona è una lista di path che si disegnano in sequenza
// (draw-svg-trace in versione icona). `p` 0→1 = progresso del disegno; i path si sovrappongono del 40%.
import React from 'react';
import { C } from './tema';

const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
const spokes = (cx: number, cy: number, r0: number, r1: number, n: number, rot = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return `M${(cx + Math.cos(a) * r0).toFixed(2)} ${(cy + Math.sin(a) * r0).toFixed(2)} L${(cx + Math.cos(a) * r1).toFixed(2)} ${(cy + Math.sin(a) * r1).toFixed(2)}`;
  });

export const ICONS: Record<string, string[]> = {
  shield: ['M24 4 L40 10 V22 C40 33 33 40 24 44 C15 40 8 33 8 22 V10 Z'],
  shieldCheck: ['M24 4 L40 10 V22 C40 33 33 40 24 44 C15 40 8 33 8 22 V10 Z', 'M16 24 L22 30 L33 18'],
  check: ['M10 25 L20 35 L38 14'],
  helmet: ['M10 32 C10 20 16 12 24 12 C32 12 38 20 38 32', 'M24 12 V21', 'M18 14 V22', 'M30 14 V22', 'M5 32 H43 V36 H5 Z'],
  eye: ['M4 24 C10 14 17 10 24 10 C31 10 38 14 44 24 C38 34 31 38 24 38 C17 38 10 34 4 24 Z', circ(24, 24, 6)],
  warning: ['M24 5 L45 41 H3 Z', 'M24 17 V29', 'M24 34.5 V35'],
  person: [circ(24, 13, 7), 'M10 43 C10 32 16 26 24 26 C32 26 38 32 38 43'],
  users: [circ(17, 15, 6), 'M5 41 C5 31 10 26 17 26 C24 26 29 31 29 41', circ(33, 13, 5), 'M31 23 C37 23 43 28 43 37'],
  refresh: ['M39 17 A16 16 0 1 0 40 28', 'M40 6 V17 H29'],
  key: [circ(15, 31, 8), 'M21 25 L41 5', 'M35 11 L40 16', 'M30 16 L34 20'],
  arrowDown: ['M24 6 V40', 'M12 28 L24 40 L36 28'],
  arrowUp: ['M24 42 V8', 'M12 20 L24 8 L36 20'],
  arrowRight: ['M6 24 H40', 'M30 14 L40 24 L30 34'],
  book: ['M24 12 C18 8 10 8 5 10 V38 C10 36 18 36 24 40 C30 36 38 36 43 38 V10 C38 8 30 8 24 12 Z', 'M24 12 V40'],
  tools: ['M31 5 C25 5 21 10 22 16 L6 32 C4 34 4 37 6 39 L9 42 C11 44 14 44 16 42 L32 26 C38 27 43 23 43 17 L37 21 L31 19 L29 13 Z'],
  gear: [circ(24, 24, 12), circ(24, 24, 5), ...spokes(24, 24, 12, 18, 8, Math.PI / 8)],
  flag: ['M12 44 V5', 'M12 7 H38 L31 16 L38 25 H12'],
  search: [circ(20, 20, 13), 'M29.5 29.5 L43 43'],
  target: [circ(24, 24, 19), circ(24, 24, 12), circ(24, 24, 5)],
  clock: [circ(24, 24, 19), 'M24 12 V24 L32 29'],
  doc: ['M11 4 H30 L38 12 V44 H11 Z', 'M30 4 V12 H38', 'M17 21 H32', 'M17 28 H32', 'M17 35 H27'],
  scale: ['M24 5 V41', 'M14 43 H34', 'M7 11 H41', 'M7 11 L2 25 H12 Z', 'M41 11 L36 25 H46 Z'],
  building: ['M4 43 H44', 'M8 43 V19 L19 13 V43', 'M19 43 V6 H39 V43', 'M25 13 H33', 'M25 21 H33', 'M25 29 H33', 'M13 27 V28', 'M13 34 V35'],
  glove: ['M14 43 V24 C14 21 19 21 19 24 V11 C19 8 24 8 24 11 V9 C24 6 29 6 29 9 V12 C29 9 34 9 34 12 V30 C34 38 30 43 24 43 Z', 'M19 24 V29', 'M24 11 V27', 'M29 12 V27', 'M34 22 L38 18 C40 16 43 18 41 21 L34 32'],
  checklist: ['M9 5 H39 V44 H9 Z', 'M15 15 L18 18 L23 13', 'M27 16 H33', 'M15 26 L18 29 L23 24', 'M27 27 H33', 'M15 37 H33'],
  exit: ['M9 44 V5 H30 V44', 'M30 24 H44', 'M38 18 L44 24 L38 30', 'M23 23 V26'],
  heart: ['M24 41 C10 31 6 23 6 16 C6 10 11 6 16 6 C20 6 23 9 24 12 C25 9 28 6 32 6 C37 6 42 10 42 16 C42 23 38 31 24 41 Z'],
  bolt: ['M27 4 L10 27 H23 L20 44 L38 19 H25 Z'],
  flame: ['M24 44 C14 44 9 37 9 30 C9 21 17 17 18 8 C24 12 26 17 25 22 C28 20 30 17 30 14 C36 19 39 25 39 31 C39 38 33 44 24 44 Z'],
  noise: ['M7 18 H15 L25 10 V38 L15 30 H7 Z', 'M31 18 C34 21 34 27 31 30', 'M36 13 C42 19 42 29 36 35'],
  flask: ['M17 4 H31', 'M20 4 V18 L8 39 C7 41 8 44 11 44 H37 C40 44 41 41 40 39 L28 18 V4', 'M13 31 H35'],
  box: ['M5 15 L24 7 L43 15 V35 L24 43 L5 35 Z', 'M5 15 L24 23 L43 15', 'M24 23 V43', 'M14 11 L33 19'],
  ladder: ['M14 3 V45', 'M32 3 V45', 'M14 11 H32', 'M14 20 H32', 'M14 29 H32', 'M14 38 H32'],
  gavel: ['M9 17 L21 5 L31 15 L19 27 Z', 'M25 21 L42 38', 'M5 44 H27'],
  org: ['M18 3 H30 V13 H18 Z', 'M24 13 V21', 'M9 21 H39', 'M9 21 V29', 'M24 21 V29', 'M39 21 V29', 'M3 29 H15 V39 H3 Z', 'M18 29 H30 V39 H18 Z', 'M33 29 H45 V39 H33 Z'],
  cap: ['M3 18 L24 8 L45 18 L24 28 Z', 'M11 22 V32 C11 36 17 40 24 40 C31 40 37 36 37 32 V22', 'M45 18 V31'],
  plus: ['M24 9 V39', 'M9 24 H39'],
  hands: [circ(12, 14, 5), circ(36, 14, 5), circ(24, 10, 5), 'M3 36 C3 28 7 23 12 23 C15 23 17 24 19 26', 'M45 36 C45 28 41 23 36 23 C33 23 31 24 29 26', 'M14 44 C14 31 18 21 24 21 C30 21 34 31 34 44'],
  ruler: ['M4 30 L30 4 L44 18 L18 44 Z', 'M12 22 L16 26', 'M17 17 L21 21', 'M22 12 L26 16', 'M27 7 L31 11'],
  route: [circ(10, 38, 5), circ(38, 10, 5), 'M15 38 H30 C35 38 38 35 38 30 C38 25 35 22 30 22 H18 C13 22 10 19 10 14 C10 9 13 6 18 6 H33'],
  calendar: ['M6 10 H42 V43 H6 Z', 'M6 19 H42', 'M15 5 V14', 'M33 5 V14', 'M14 27 H18', 'M22 27 H26', 'M30 27 H34', 'M14 35 H18', 'M22 35 H26'],
  // aggiunte dopo il corso TrueSkills (07/12): gli agenti le avevano disegnate a mano nelle scene
  mail: ['M5 11 H43 V37 H5 Z', 'M5 11 L24 27 L43 11'],
  badge: [circ(24, 18, 13), 'M19 18 L23 22 L30 14', 'M16 28 L12 44 L19 40 L24 44 L29 40 L36 44 L32 28'],
  lock: ['M10 22 H38 V43 H10 Z', 'M16 22 V15 C16 10 19.5 6 24 6 C28.5 6 32 10 32 15 V22', 'M24 30 V35'],
  bulb: ['M18 34 C18 29 11 26 11 18 C11 11 17 5 24 5 C31 5 37 11 37 18 C37 26 30 29 30 34 Z', 'M18 39 H30', 'M20 44 H28'],
  bell: ['M10 35 C13 31 13 27 13 20 C13 13 18 8 24 8 C30 8 35 13 35 20 C35 27 35 31 38 35 Z', 'M24 4 V8', 'M20 39 C20 42 22 44 24 44 C26 44 28 42 28 39'],
  hand: ['M14 44 C10 39 8 34 8 29 V23 C8 20 12 20 12 23 V28', 'M12 28 V10 C12 7 17 7 17 10 V24', 'M17 24 V7 C17 4 22 4 22 7 V24', 'M22 24 V8 C22 5 27 5 27 8 V24', 'M27 24 V12 C27 9 32 9 32 12 V31 C32 38 28 44 21 44 H14'],
  image: ['M5 9 H43 V39 H5 Z', circ(16, 19, 4), 'M5 33 L17 24 L26 31 L33 25 L43 33'],
  laurel: ['M20 43 C10 38 5 28 9 12', 'M28 43 C38 38 43 28 39 12', 'M8.5 20 C3 19 2 14 3 12 C7 13 9 16 8.5 20 Z', 'M39.5 20 C45 19 46 14 45 12 C41 13 39 16 39.5 20 Z', 'M10 28 C5 29 2 25 2 23 C6 23 9 25 10 28 Z', 'M38 28 C43 29 46 25 46 23 C42 23 39 25 38 28 Z', 'M14 35 C10 37 6 35 5 33 C9 32 12 33 14 35 Z', 'M34 35 C38 37 42 35 43 33 C39 32 36 33 34 35 Z'],
};

export const Icon: React.FC<{ name: keyof typeof ICONS | string; size?: number; p?: number; color?: string; stroke?: number; style?: React.CSSProperties }> = ({
  name, size = 96, p = 1, color = C.inchiostro, stroke = 2.4, style,
}) => {
  const paths = ICONS[name] ?? [];
  const n = paths.length;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ overflow: 'visible', display: 'block', ...style }}>
      {paths.map((d, i) => {
        // ogni path occupa 1/(n*0.6+0.4) del tempo, con sovrapposizione 40%
        const span = 1 / (n * 0.6 + 0.4);
        const q = Math.min(1, Math.max(0, (p - i * 0.6 * span) / span));
        if (q <= 0) return null;
        return <path key={i} d={d} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - q} />;
      })}
    </svg>
  );
};

// Cartelli di sicurezza semplificati (forme e colori della segnaletica, non riproduzioni di cartelli reali)
export const Sign: React.FC<{ kind: 'warning' | 'prohibition' | 'mandatory' | 'emergency'; size?: number; p?: number }> = ({ kind, size = 200, p = 1 }) => {
  const s = Math.min(1, p * 1.4);
  const inner = Math.max(0, (p - 0.35) / 0.65);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible', display: 'block' }}>
      <g transform={`translate(50 50) scale(${(0.7 + 0.3 * s).toFixed(3)}) translate(-50 -50)`} opacity={s}>
        {kind === 'warning' && (
          <>
            <path d="M50 8 L94 86 H6 Z" fill="#FFCC00" stroke="#1B1B1D" strokeWidth={6} strokeLinejoin="round" />
            <path d="M50 38 V62" stroke="#1B1B1D" strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - inner} />
            <circle cx={50} cy={74} r={4.5 * inner} fill="#1B1B1D" />
          </>
        )}
        {kind === 'prohibition' && (
          <>
            <circle cx={50} cy={50} r={42} fill="#fff" stroke="#D7141A" strokeWidth={10} />
            <path d="M22 22 L78 78" stroke="#D7141A" strokeWidth={10} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - inner} />
          </>
        )}
        {kind === 'mandatory' && (
          <>
            <circle cx={50} cy={50} r={46} fill="#1565C0" />
            <g transform="translate(20 22) scale(1.25)" opacity={inner}>
              {ICONS.helmet.map((d, i) => <path key={i} d={d} fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />)}
            </g>
          </>
        )}
        {kind === 'emergency' && (
          <>
            <rect x={6} y={6} width={88} height={88} rx={6} fill="#159447" />
            <g transform="translate(20 20) scale(1.25)" opacity={inner}>
              {ICONS.exit.map((d, i) => <path key={i} d={d} fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />)}
            </g>
          </>
        )}
      </g>
    </svg>
  );
};
