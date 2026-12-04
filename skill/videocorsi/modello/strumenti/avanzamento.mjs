// Avanzamento del corso in percentuale, con la fase in corso in parole semplici («40%: slide 6 di 15»).
// Uso:
//   node avanzamento.mjs <corso> --crea         crea (o ricrea) corsi/<corso>/lavoro.json dalle lezioni e dal metodo
//   node avanzamento.mjs <corso> --fatto <id>   segna un passo come fatto (id: «l1/voce», «l1/S03», «l1/avatar», «l1/render»)
//   node avanzamento.mjs <corso>                stampa «N%: <fase>»
// Passi e pesi per lezione, in quest'ordine: voce 1 (metodi B e C; con D «--fatto <lezione>/voce» non fa nulla), una slide 1 per scena, avatar 2 (solo B), render 3.
// La percentuale è pesi fatti / pesi totali, per difetto: 100% solo con tutti i passi fatti.
// Ricreare il piano (per esempio dopo aver cambiato le scene) tiene i passi già fatti che esistono ancora.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaCorso, esci, leggiJson, lezioniCorso, scriviJson } from './_comune.mjs';

const PESI = { voce: 1, slide: 1, avatar: 2, render: 3 };

const [corso, azione, argomento] = process.argv.slice(2);
if (!corso || corso.startsWith('--')) esci('uso: node avanzamento.mjs <corso> [--crea | --fatto <passo>]');
const dir = cartellaCorso(corso);
const fileLavoro = path.join(dir, 'lavoro.json');

function crea() {
  const { metodo } = leggiJson(path.join(dir, 'corso.json'));
  const lezioni = lezioniCorso(corso);
  const n = lezioni.length;
  const scene = lezioni.map((l) => {
    const piano = path.join(l.dir, 'piano.json');
    if (!fs.existsSync(piano)) esci(`la lezione ${l.id} non ha ancora il piano (piano.json): prima si scrive il piano di ogni lezione`);
    return leggiJson(piano).scene.map((s) => s.id);
  });
  const totaleSlide = scene.reduce((a, s) => a + s.length, 0);
  const passi = [];
  let slide = 0;
  lezioni.forEach((l, i) => {
    const lezione = `lezione ${i + 1} di ${n}`;
    if (metodo !== 'D') passi.push({ id: `${l.lezione}/voce`, fase: `voce ${lezione}`, peso: PESI.voce });
    for (const s of scene[i]) passi.push({ id: `${l.lezione}/${s}`, fase: `slide ${++slide} di ${totaleSlide}`, peso: PESI.slide });
    if (metodo === 'B') passi.push({ id: `${l.lezione}/avatar`, fase: `avatar ${lezione}`, peso: PESI.avatar });
    passi.push({ id: `${l.lezione}/render`, fase: `render ${lezione}`, peso: PESI.render });
  });
  const fatti = new Set(fs.existsSync(fileLavoro) ? leggiJson(fileLavoro).passi.filter((p) => p.fatto).map((p) => p.id) : []);
  scriviJson(fileLavoro, { passi: passi.map((p) => ({ ...p, fatto: fatti.has(p.id) })) });
}

function lavoro() {
  if (!fs.existsSync(fileLavoro)) esci(`il corso ${corso} non ha ancora il piano del lavoro: lancia avanzamento.mjs ${corso} --crea`);
  return leggiJson(fileLavoro);
}

function stato() {
  const { passi } = lavoro();
  const totale = passi.reduce((a, p) => a + p.peso, 0);
  const fatto = passi.filter((p) => p.fatto).reduce((a, p) => a + p.peso, 0);
  const prossimo = passi.find((p) => !p.fatto);
  if (!prossimo) return '100%: finito';
  // per difetto e mai 100 finché manca un passo
  return `${Math.min(99, Math.floor((fatto * 100) / totale))}%: ${prossimo.fase}`;
}

if (azione === '--crea') {
  crea();
  console.log(stato());
} else if (azione === '--fatto') {
  const dati = lavoro();
  const passo = dati.passi.find((p) => p.id === argomento);
  // il metodo D non ha la voce: segnarla non cambia nulla (non è un errore che interrompe il lavoro)
  if (!passo && /\/voce$/.test(argomento ?? '') && leggiJson(path.join(dir, 'corso.json')).metodo === 'D'
    && lezioniCorso(corso).some((l) => `${l.lezione}/voce` === argomento)) {
    console.log("Con il metodo D non c'è la voce: niente da segnare.");
    console.log(stato());
    process.exit(0);
  }
  if (!passo) esci(`il passo «${argomento ?? ''}» non c'è nel piano del lavoro di ${corso}`);
  passo.fatto = true;
  scriviJson(fileLavoro, dati);
  console.log(stato());
} else if (azione === undefined) {
  console.log(stato());
} else {
  esci(`opzione sconosciuta: ${azione}`);
}
