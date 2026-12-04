// Rende "attivo" un corso: il motore in src/ legge piano, tempi e scene da src/attivo/, generato qui.
// Uso: node attiva.mjs <slug>   (lo chiamano anche fotogrammi.mjs e render.mjs)
// Le scene mancanti in corsi/<slug>/scene/ vengono mostrate come segnaposto (anteprima dello storyboard).
// attiva(slug, { solo: ['S02'] }) importa solo quelle scene: un agente che controlla la sua non dipende
// dai file, magari a metà, degli altri agenti.
import fs from 'node:fs';
import path from 'node:path';
import { RADICE, cartellaLezione, esci, leggiJson } from './_comune.mjs';

export const attiva = (slug, opzioni = {}) => attivaCartella(cartellaLezione(slug), { ...opzioni, nome: slug });

// Come attiva, per una cartella qualsiasi dentro la cartella di lavoro (per esempio il video di prova di verifica.mjs,
// che non sta in corsi/). Gli import di src/attivo/ sono relativi a quella cartella.
export const attivaCartella = (dir, { solo, nome = path.basename(dir) } = {}) => {
  const piano = leggiJson(path.join(dir, 'piano.json'));
  const timeline = leggiJson(path.join(dir, 'timeline.json'));
  const idPiano = piano.scene.map((s) => s.id).join(',');
  const idTempi = timeline.scene.map((s) => s.id).join(',');
  if (idPiano !== idTempi) esci('piano.json e timeline.json hanno scene diverse: rilanciare monta-audio.mjs');

  const presenti = piano.scene.map((s) => s.id).filter((id) => (!solo || solo.includes(id)) && fs.existsSync(path.join(dir, 'scene', `${id}.tsx`)));
  const out = path.join(RADICE, 'src', 'attivo');
  fs.mkdirSync(out, { recursive: true });
  const rel = path.relative(out, dir).split(path.sep).join('/');
  const avviso = '// GENERATO da strumenti/attiva.mjs: non modificare a mano.\n';
  fs.writeFileSync(path.join(out, 'dati.ts'), `${avviso}import type { DatiCorso, Piano, Timeline } from '../motore/tipi';
import piano from '${rel}/piano.json';
import timeline from '${rel}/timeline.json';

export const SLUG = '${nome}';
export const DATI: DatiCorso = { piano: piano as unknown as Piano, timeline: timeline as unknown as Timeline };
`);
  fs.writeFileSync(path.join(out, 'scene.ts'), `${avviso}import type React from 'react';
${presenti.map((id) => `import ${id} from '${rel}/scene/${id}';`).join('\n')}

export const SCENE: Record<string, React.FC> = { ${presenti.join(', ')} };
`);
  return { dir, piano, timeline, presenti };
};

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('attiva.mjs')) {
  const slug = process.argv[2];
  const { piano, presenti } = attiva(slug);
  console.log(`Corso attivo: ${slug} · scene create ${presenti.length}/${piano.scene.length}${presenti.length < piano.scene.length ? ' (le altre appaiono come segnaposto)' : ''}`);
}
