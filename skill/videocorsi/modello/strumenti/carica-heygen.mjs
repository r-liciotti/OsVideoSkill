// Carica un file nello spazio di HeyGen tramite l'indirizzo firmato restituito da create_asset_upload_batch.
// Uso:
//   node carica-heygen.mjs info <file>                       → dati da passare a create_asset_upload_batch
//   node carica-heygen.mjs put <file> <upload_url> ['Nome: valore' …]  → invia il file (PUT) con le intestazioni restituite
// Nessuna chiave HeyGen passa da qui: l'indirizzo firmato vale solo per quel file e scade da solo.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { esci } from './_comune.mjs';

const TIPI = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4' };
const [azione, file, url, ...intestazioni] = process.argv.slice(2);
if (!file || !fs.existsSync(file)) esci(`file non trovato: ${file ?? ''}`);
const dati = fs.readFileSync(file);
const tipo = TIPI[path.extname(file).toLowerCase()];
if (!tipo) esci(`tipo di file non previsto: ${path.extname(file)}`);

if (azione === 'info') {
  console.log(JSON.stringify({
    filename: path.basename(file),
    content_type: tipo,
    size_bytes: dati.length,
    checksum_sha256: crypto.createHash('sha256').update(dati).digest('hex'),
  }, null, 2));
} else if (azione === 'put') {
  if (!url?.startsWith('https://')) esci('serve l\'upload_url (https) restituito da create_asset_upload_batch');
  const headers = {};
  for (const h of intestazioni) {
    const i = h.indexOf(':');
    if (i < 1) esci(`intestazione non valida: ${h}`);
    headers[h.slice(0, i).trim()] = h.slice(i + 1).trim();
  }
  if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) headers['Content-Type'] = tipo;
  const r = await fetch(url, { method: 'PUT', headers, body: dati });
  if (!r.ok) esci(`caricamento rifiutato: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  console.log(`OK caricato ${path.basename(file)} (${dati.length} byte). Ora chiamare complete_asset_batch.`);
} else {
  esci('azione sconosciuta: usa "info" o "put"');
}
