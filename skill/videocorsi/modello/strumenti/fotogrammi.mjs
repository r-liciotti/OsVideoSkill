// Fotogrammi di controllo: fogli con più istanti affiancati (e, a richiesta, immagini singole a piena risoluzione).
// Uso: node fotogrammi.mjs <slug> [--scene S03,S04] [--frame 120 450 …] [--locali] [--rapido] [--singoli] [--tag nome]
//   predefinito: per ogni scena 3 istanti (1 s dopo l'inizio della voce, al 60%, fine scena prima della transizione)
//   --rapido: un istante per scena (fine scena: tutto il contenuto visibile)
//   --frame:  frame globali scelti a mano; con --locali e una sola --scene, frame locali di quella scena
//   --scene:  le scene non elencate appaiono come segnaposto (così gli agenti in parallelo non si disturbano)
// Risultato: corsi/<slug>/out/qa/<tag>/foglio-01.png … (6 istanti per foglio) e, con --singoli, fNNNNN.png
// Le immagini le produce os-engine (renderFotogrammi): composizione Foglio per i fogli, Video per i singoli.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderFotogrammi } from 'os-engine/render';
import { FUORI_DA_CLAUDE, RADICE, cartellaLezione, chromeCaduto, conBlocco, esci, leggiJson } from './_comune.mjs';
import { attiva } from './attiva.mjs';

const args = process.argv.slice(2);
const slug = args[0];
const val = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const filtro = val('--scene')?.split(',');
// qui si legge soltanto: src/attivo si scrive più sotto, dentro il blocco
const dir = cartellaLezione(slug);
const timeline = leggiJson(path.join(dir, 'timeline.json'));

let scelti = [];
const iFrame = args.indexOf('--frame');
if (iFrame > 0) {
  const nums = args.slice(iFrame + 1).filter((a) => /^\d+$/.test(a)).map(Number);
  if (args.includes('--locali')) {
    const s = timeline.scene.find((x) => x.id === filtro?.[0]);
    if (!s || filtro.length !== 1) esci('--locali vuole una sola scena: --scene Sxx');
    scelti = nums.map((n) => ({ fr: s.da + n, et: `${s.id} f${n} (glob. ${s.da + n})` }));
  } else scelti = nums.map((n) => ({ fr: n, et: `f${n}` }));
} else {
  for (const s of timeline.scene) {
    if (filtro && !filtro.includes(s.id)) continue;
    const fine = s.da + s.durata - 4;
    if (args.includes('--rapido')) { scelti.push({ fr: fine, et: `${s.id} fine · f${fine}` }); continue; }
    const a = s.da + Math.min(s.durata - 1, s.voceDa + 30);
    const b = s.da + Math.round(s.durata * 0.6);
    scelti.push({ fr: a, et: `${s.id} inizio · f${a}` }, { fr: b, et: `${s.id} 60% · f${b}` }, { fr: fine, et: `${s.id} fine · f${fine}` });
  }
  if (!filtro) {
    const ap = Math.round(timeline.apertura * 0.7);
    const ch = timeline.totale - Math.round(timeline.chiusura * 0.3);
    scelti.unshift({ fr: ap, et: `sigla · f${ap}` });
    scelti.push({ fr: ch, et: `chiusura · f${ch}` });
  }
}
scelti = scelti.filter((s) => s.fr >= 0 && s.fr < timeline.totale);
if (!scelti.length) { console.error('nessun frame da controllare'); process.exit(1); }

const tag = val('--tag') ?? new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const out = path.join(dir, 'out', 'qa', tag);
fs.mkdirSync(out, { recursive: true });

const INGRESSO = path.join(RADICE, 'src', 'index.ts');
const publicDir = path.join(dir, 'public');

// Ogni render compila la pagina da src/index.ts, che legge src/attivo: il blocco copre attiva + compilazione.
// renderFotogrammi chiama suAvanzamento la prima volta a pagina già compilata e caricata: lì il blocco si rilascia
// e gli altri agenti possono attivare il loro corso mentre qui si fanno gli screenshot.
// Se Chrome cade appena parte (chromeCaduto: su Windows il processo della scheda grafica, per esempio dentro
// l'ambiente protetto di Claude) si riprova una volta col processore: per i fogli la scheda non serve.
let grafica; // assente: come da configurazione del PC; 'processore' dopo una caduta
const rendi = async (parametri) => {
  const prova = () =>
    conBlocco(async (rilascia) => {
      attiva(slug, { solo: filtro });
      return renderFotogrammi({ ingresso: INGRESSO, publicDir, ...parametri, ...(grafica ? { grafica } : null), suAvanzamento: rilascia });
    });
  try {
    return await prova();
  } catch (e) {
    if (grafica || !chromeCaduto(e)) throw e;
    console.log(`Chrome si è chiuso appena partito (${e.message.split('\n')[0]}): riprovo col processore…`);
    grafica = 'processore';
    return prova();
  }
};

console.log('Preparo la pagina…');
const PER_FOGLIO = 6;
const temporanea = fs.mkdtempSync(path.join(os.tmpdir(), 'videocorsi-fogli-'));
try {
  for (let i = 0; i < scelti.length; i += PER_FOGLIO) {
    const gruppo = scelti.slice(i, i + PER_FOGLIO);
    const props = { frames: gruppo.map((g) => g.fr), etichette: gruppo.map((g) => g.et) };
    const cartella = path.join(temporanea, String(i / PER_FOGLIO + 1));
    // il foglio è un'immagine sola: Foglio blocca ogni riquadro sul suo istante (Freeze), si scatta il fotogramma 0
    const [png] = await rendi({ composizione: 'Foglio', props, fotogrammi: [0], cartella, schede: 1 });
    const file = path.join(out, `foglio-${String(i / PER_FOGLIO + 1).padStart(2, '0')}.png`);
    fs.copyFileSync(png, file);
    console.log(`foglio ${path.relative(RADICE, file)}: ${gruppo.map((g) => g.et).join(' | ')}`);
  }

  if (args.includes('--singoli')) {
    const fotogrammi = [...new Set(scelti.map((s) => s.fr))];
    // fNNNNN.png direttamente nella cartella del tag
    const file = await rendi({ composizione: 'Video', fotogrammi, cartella: out, schede: Math.min(4, fotogrammi.length) });
    for (const f of file) console.log(`singolo ${path.relative(RADICE, f)}`);
  }
} catch (e) {
  fs.rmSync(temporanea, { recursive: true, force: true }); // esci termina il processo: il finally non girerebbe
  esci(chromeCaduto(e)
    ? `fotogrammi non riusciti: Chrome si chiude appena parte, anche col processore (${e.message.split('\n')[0]}). Di solito ${FUORI_DA_CLAUDE}`
    : `fotogrammi non riusciti: ${e.message}`);
} finally {
  fs.rmSync(temporanea, { recursive: true, force: true });
}
