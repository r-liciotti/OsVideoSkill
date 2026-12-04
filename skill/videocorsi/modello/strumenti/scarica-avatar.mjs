// Scarica il video avatar completato da HeyGen e lo collega al video.
// Uso: node scarica-avatar.mjs <slug> <video_url> [--trasparente]
//   --trasparente: il video è un webm con sfondo trasparente (outputFormat "webm" su avatar con matting)
import fs from 'node:fs';
import path from 'node:path';
import { FPS, cartellaLezione, durataAudio, esci, leggiJson, scriviJson, datiRegistro } from './_comune.mjs';

const [slug, url] = process.argv.slice(2);
const trasparente = process.argv.includes('--trasparente');
const dir = cartellaLezione(slug);
if (!url?.startsWith('https://')) esci('serve l\'indirizzo del video restituito da get_video');
const fileTimeline = path.join(dir, 'timeline.json');
const timeline = leggiJson(fileTimeline);

const r = await fetch(url);
if (!r.ok) esci(`download fallito: HTTP ${r.status}`);
const ext = trasparente || (r.headers.get('content-type') ?? '').includes('webm') ? 'webm' : 'mp4';
const nome = `avatar.${ext}`;
const dest = path.join(dir, 'public', nome);
fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));

const dur = durataAudio(dest);
const atteso = timeline.totale / FPS;
const scarto = dur - atteso;
Object.assign(datiRegistro, { avatarSec: Math.round(dur * 10) / 10, scartoSec: Math.round(scarto * 100) / 100, trasparente });
console.log(`Video avatar: ${dur.toFixed(2)} s, traccia voce: ${atteso.toFixed(2)} s (scarto ${scarto.toFixed(2)} s)`);
if (Math.abs(scarto) > 1.5) console.log('AVVISO: lo scarto supera 1,5 s: controllare che HeyGen abbia usato voce-heygen.mp3 di questa versione.');

scriviJson(fileTimeline, { ...timeline, avatarVideo: nome, avatarTrasparente: ext === 'webm' });
console.log(`Collegato public/${nome}${ext === 'webm' ? ' (trasparente)' : ''}.`);
