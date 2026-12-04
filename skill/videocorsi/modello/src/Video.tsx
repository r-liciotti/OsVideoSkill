// Composizione completa. Ogni scena è uno "strato" in una <Sequence> (frame locali da 0) con il proprio sfondo:
// al cambio, la nuova scena entra sopra la precedente secondo la sua transizione
// (spinta = bottom-push-stack-wipe: sale dal basso e spinge fuori la vecchia, 22f bezier(0.12,0.9,0.2,1)).
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { DATI } from './attivo/dati';
import { SCENE } from './attivo/scene';
import { Apertura, Chiusura, ColonnaAvatar, Footer, Logo, Segnaposto, Sfondo } from './motore/Cornice';
import { bezier, ramp, useF } from './motore/kit';
import { CON_AVATAR, LARGHEZZA_SLIDE } from './motore/tema';
import { ScenaProvider, creaScena } from './motore/tempi';

export const TR = 22;
const HEAVY = bezier(0.12, 0.9, 0.2, 1);
const { piano, timeline } = DATI;

type Tipo = 'spinta' | 'dissolvenza' | 'stacco';

// Strato: entra secondo la propria transizione, esce secondo quella dello strato successivo.
const Strato: React.FC<{ durata: number; entra: Tipo | null; prossima: Tipo | null; children: React.ReactNode }> = ({ durata, entra, prossima, children }) => {
  const f = useF();
  const inP = entra === 'spinta' ? ramp(f, 0, TR, HEAVY) : 1;
  const op = entra === 'dissolvenza' ? ramp(f, 0, TR, HEAVY) : 1;
  const outP = prossima === 'spinta' ? ramp(f, durata, TR, HEAVY) : 0;
  const y = (1 - inP) * 1080 - outP * 1080;
  return (
    <AbsoluteFill style={{ width: LARGHEZZA_SLIDE, transform: `translateY(${y.toFixed(2)}px)`, opacity: op, overflow: 'hidden' }}>
      {entra === 'spinta' && inP < 1 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: -56, height: 56, background: 'linear-gradient(0deg, rgba(20,15,10,0.16), rgba(20,15,10,0))' }} />
      )}
      {children}
    </AbsoluteFill>
  );
};

export const Video: React.FC = () => {
  const sc = timeline.scene;
  const tipo = (i: number): Tipo => piano.scene[i]?.transizione ?? 'spinta';
  const ultima = sc[sc.length - 1];
  const fineScene = ultima ? ultima.da + ultima.durata : timeline.apertura;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* area slide: tutto ciò che sta qui dentro è ritagliato, quindi non può invadere la colonna avatar */}
      <AbsoluteFill style={{ width: LARGHEZZA_SLIDE, overflow: 'hidden' }}>
        <Sequence durationInFrames={timeline.apertura + TR} name="Apertura">
          <Strato durata={timeline.apertura} entra={null} prossima={sc.length ? tipo(0) : 'spinta'}><Apertura /></Strato>
        </Sequence>
        {sc.map((t, i) => {
          const Comp = SCENE[t.id];
          const ctx = creaScena(piano.scene[i], t, i, sc.length);
          return (
            <Sequence key={t.id} from={t.da} durationInFrames={t.durata + TR} name={`${t.id} ${piano.scene[i].titolo}`}>
              <Strato durata={t.durata} entra={tipo(i)} prossima={i + 1 < sc.length ? tipo(i + 1) : 'spinta'}>
                <Sfondo seme={i + 1} />
                <ScenaProvider value={ctx}>{Comp ? <Comp /> : <Segnaposto indice={i} />}</ScenaProvider>
              </Strato>
            </Sequence>
          );
        })}
        <Sequence from={fineScene} name="Chiusura">
          <Strato durata={timeline.chiusura} entra="spinta" prossima={null}><Chiusura /></Strato>
        </Sequence>
        <Logo />
        <Footer />
      </AbsoluteFill>
      {CON_AVATAR && <ColonnaAvatar />}
      {timeline.audio && <Audio src={staticFile(timeline.audio)} />}
    </AbsoluteFill>
  );
};
