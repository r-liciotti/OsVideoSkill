// Estrae il testo dai documenti Word (.docx), dalle presentazioni (.pptx) e dai file di testo in corsi/<slug>/input/,
// scrivendo un .txt per ciascuno in input/testo/. I PDF non vengono toccati: si leggono direttamente.
// Uso: node testo-documenti.mjs <slug>
// Il .docx è uno zip: qui c'è un lettore minimo (directory centrale + inflate) per non dipendere da altri programmi.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { cartellaCorso } from './_comune.mjs';

const leggiZip = (buf) => {
  // fine della directory centrale: firma 0x06054b50 negli ultimi 64 KB
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('non è un file zip valido');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const voci = new Map();
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('directory centrale danneggiata');
    const metodo = buf.readUInt16LE(p + 10);
    const compresso = buf.readUInt32LE(p + 20);
    const lNome = buf.readUInt16LE(p + 28);
    const lExtra = buf.readUInt16LE(p + 30);
    const lComm = buf.readUInt16LE(p + 32);
    const locale = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + lNome);
    voci.set(nome, () => {
      const inizio = locale + 30 + buf.readUInt16LE(locale + 26) + buf.readUInt16LE(locale + 28);
      const dati = buf.subarray(inizio, inizio + compresso);
      return metodo === 0 ? dati : zlib.inflateRawSync(dati);
    });
    p += 46 + lNome + lExtra + lComm;
  }
  return voci;
};

const entita = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const daDocx = (buf) => {
  const xml = leggiZip(buf).get('word/document.xml')?.().toString('utf8');
  if (!xml) throw new Error('manca word/document.xml');
  return entita(
    xml
      .replace(/<w:tab\/>/g, '\t')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  ).replace(/\n{3,}/g, '\n\n').trim();
};

const daPptx = (buf) => {
  const zip = leggiZip(buf);
  const slide = [...zip.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  return slide.map((k, i) => {
    const xml = zip.get(k)().toString('utf8');
    const testo = entita(xml.replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{2,}/g, '\n').trim();
    return `--- Slide ${i + 1} ---\n${testo}`;
  }).join('\n\n');
};

const dir = cartellaCorso(process.argv[2]);
const input = path.join(dir, 'input');
const out = path.join(input, 'testo');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(input)) {
  const pieno = path.join(input, f);
  if (!fs.statSync(pieno).isFile()) continue;
  const ext = path.extname(f).toLowerCase();
  try {
    let testo = null;
    if (ext === '.docx') testo = daDocx(fs.readFileSync(pieno));
    else if (ext === '.pptx') testo = daPptx(fs.readFileSync(pieno));
    else if (['.txt', '.md'].includes(ext)) testo = fs.readFileSync(pieno, 'utf8');
    else if (ext === '.pdf') { console.log(`PDF   ${f}: leggerlo direttamente`); continue; }
    else { console.log(`SALTO ${f}: formato non gestito (${ext || 'senza estensione'})`); continue; }
    const dest = path.join(out, `${path.basename(f, ext)}.txt`);
    fs.writeFileSync(dest, testo);
    const parole = testo.split(/\s+/).filter(Boolean).length;
    console.log(`OK    ${f} → input/testo/${path.basename(dest)} (${parole} parole)`);
  } catch (e) {
    console.log(`ERRORE ${f}: ${e.message}`);
  }
}
