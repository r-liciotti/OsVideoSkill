// Tempi visti da dentro una scena. Ogni scena gira in una <Sequence>, quindi useCurrentFrame() parte da 0
// all'inizio della scena: tutti i valori qui sono frame LOCALI. Le animazioni si agganciano alle parole
// con w('parola'), mai a numeri nudi, così se l'audio cambia basta rigenerare timeline.json.
import React, { createContext, useContext } from 'react';
import type { ScenaPiano, ScenaTempi } from './tipi';
import { AREA, CON_AVATAR, FPS } from './tema';

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export type Scena = {
  id: string;
  indice: number;
  totaleScene: number;
  titolo: string;
  piano: ScenaPiano;
  durata: number;
  voceDa: number;
  voceFine: number;
  stimato: boolean;
  area: typeof AREA;
  avatar: boolean;
  // frame locale in cui inizia la n-esima occorrenza (da 0) della parola nel copione della scena
  w: (parola: string, n?: number) => number;
  // prima occorrenza della parola che inizia al frame `dopo` o più tardi (undefined se non c'è)
  wDopo: (parola: string, dopo: number) => number | undefined;
  // secondi → frame
  sec: (s: number) => number;
};

const Ctx = createContext<Scena | null>(null);

export const creaScena = (piano: ScenaPiano, tempi: ScenaTempi, indice: number, totaleScene: number): Scena => ({
  id: piano.id,
  indice,
  totaleScene,
  titolo: piano.titolo,
  piano,
  durata: tempi.durata,
  voceDa: tempi.voceDa,
  voceFine: tempi.voceFine,
  stimato: tempi.stimato,
  area: AREA,
  avatar: CON_AVATAR,
  w: (parola, n = 0) => {
    const k = norm(parola);
    const hits = tempi.parole.filter(([p]) => p === k);
    if (!hits[n]) throw new Error(`${piano.id}: parola "${parola}" (occorrenza ${n}) non presente nel copione`);
    return hits[n][1];
  },
  wDopo: (parola, dopo) => tempi.parole.find(([p, t]) => p === norm(parola) && t >= dopo)?.[1],
  sec: (s) => Math.round(s * FPS),
});

export const ScenaProvider: React.FC<{ value: Scena; children: React.ReactNode }> = ({ value, children }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

export const useScena = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useScena() va usato dentro una scena');
  return s;
};
