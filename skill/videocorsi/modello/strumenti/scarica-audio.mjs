// Scarica l'audio di ogni scena generato da HeyGen (gli indirizzi possono scadere: farlo subito).
// Uso: node scarica-audio.mjs <slug>
// Legge corsi/<slug>/audio/heygen.json, scritto dalla skill con i risultati di create_speech_without_player:
//   { "S01": { "audio_url": "…", "duration": 12.34, "engine": "orca", "request_id": "…",
//              "tempiParole": true, "tempi": [["Formare", 0.256], ["il", 0.683], …] }, … }  (tutte le parole)
// Scrive audio/S01.mp3 … e controlla che la durata reale corrisponda a quella dichiarata.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaLezione, durataAudio, esci, leggiJson } from './_comune.mjs';

const dir = cartellaLezione(process.argv[2]);
const piano = leggiJson(path.join(dir, 'piano.json'));
const heygen = leggiJson(path.join(dir, 'audio', 'heygen.json'));

let mancanti = 0;
for (const s of piano.scene) {
  const h = heygen[s.id];
  if (!h?.audio_url) { console.log(`MANCA  ${s.id}: nessun audio in heygen.json`); mancanti++; continue; }
  const ext = (new URL(h.audio_url).pathname.match(/\.(mp3|wav|m4a|aac|ogg)$/i)?.[1] ?? 'mp3').toLowerCase();
  const dest = path.join(dir, 'audio', `${s.id}.${ext}`);
  if (!fs.existsSync(dest)) {
    const r = await fetch(h.audio_url);
    if (!r.ok) esci(`${s.id}: download fallito (HTTP ${r.status}). L'indirizzo potrebbe essere scaduto: chiedere all'utente prima di rigenerare.`);
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  }
  const reale = durataAudio(dest);
  const scarto = Math.abs(reale - (h.duration ?? reale));
  console.log(`${scarto > 0.3 ? 'AVVISO' : 'OK    '} ${s.id}: ${reale.toFixed(2)} s${scarto > 0.3 ? ` (HeyGen dichiarava ${h.duration} s)` : ''}`);
  h.file = path.basename(dest);
  h.durataReale = reale;
}
fs.writeFileSync(path.join(dir, 'audio', 'heygen.json'), JSON.stringify(heygen, null, 2) + '\n');
if (mancanti) esci(`${mancanti} scene senza audio`);
console.log('Audio scaricato. Prossimo passo: node monta-audio.mjs ' + process.argv[2]);
