// Le lezioni di un corso, in ordine, con lo stato di ognuna.
// Uso: node lezioni.mjs <corso> [--json]
// Stato: piano (piano.json c'è), voce (timeline montata, non di prova), scene N di M (file .tsx presenti / scene del
// piano), video (out/<lezione>.mp4 c'è).
import fs from 'node:fs';
import path from 'node:path';
import { esci, lezioniCorso } from './_comune.mjs';

const [corso] = process.argv.slice(2);
if (!corso) esci('uso: node lezioni.mjs <corso> [--json]');

const leggi = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

const lezioni = lezioniCorso(corso).map((l) => {
  const piano = leggi(path.join(l.dir, 'piano.json'));
  const timeline = leggi(path.join(l.dir, 'timeline.json'));
  const ids = piano?.scene?.map((s) => s.id) ?? [];
  const stato = {
    piano: !!piano,
    voce: !!timeline && !timeline.prova,
    scene: ids.filter((id) => fs.existsSync(path.join(l.dir, 'scene', `${id}.tsx`))).length,
    sceneTotali: ids.length,
    video: fs.existsSync(path.join(l.dir, 'out', `${l.lezione}.mp4`)),
  };
  const { dir: _dir, ...resto } = l;
  return { ...resto, stato };
});

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ corso, lezioni }, null, 2));
} else {
  let capitolo = 0;
  for (const l of lezioni) {
    if (l.capitolo !== capitolo) console.log(`Capitolo ${(capitolo = l.capitolo)}: ${l.titoloCapitolo}`);
    const s = l.stato;
    const parti = [s.piano ? 'piano' : 'senza piano', s.voce ? 'voce' : 'senza voce', `scene ${s.scene} di ${s.sceneTotali}`, s.video ? 'video' : 'senza video'];
    console.log(`  ${l.id}  ${l.titolo} · ${parti.join(' · ')}`);
  }
}
