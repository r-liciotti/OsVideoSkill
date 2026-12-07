// Chiavi del cliente per pubblicare: token di Vimeo, indirizzo e chiave di Elite. Stanno in un file sul suo computer
// (fuori dalla cartella di lavoro): questo è l'unico programma che lo legge. Claude non lo apre mai: qui si stampano
// solo gli esiti, mai un valore. Token e chiave viaggiano solo nelle intestazioni, mai negli indirizzi, nei messaggi o nel registro.
// Uso: node strumenti/chiavi.mjs   (crea il file se manca, poi verifica le chiavi)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Percorso del file delle chiavi. env e piattaforma si passano per provare le altre piattaforme.
export const fileChiavi = (env = process.env, piattaforma = process.platform) => {
  if (env.VIDEOCORSI_CHIAVI) return env.VIDEOCORSI_CHIAVI;
  const casa = os.homedir();
  if (piattaforma === 'win32') return path.win32.join(env.APPDATA || path.win32.join(casa, 'AppData', 'Roaming'), 'Videocorsi', 'chiavi.env');
  if (piattaforma === 'darwin') return path.posix.join(casa, 'Library', 'Application Support', 'Videocorsi', 'chiavi.env');
  return path.posix.join(casa, '.config', 'videocorsi', 'chiavi.env');
};

const MODELLO = [
  '# Chiavi per pubblicare i videocorsi. Questo file resta sul tuo computer: non condividerlo.',
  '# Token di Vimeo: vimeo.com/settings/apps, crea un\'app e un token personale con i permessi upload, edit, private, create, interact.',
  'VIMEO_TOKEN=',
  '# Indirizzo del tuo sito Elite, per esempio https://elite.tuodominio.it',
  'ELITE_URL=',
  '# Chiave API di Elite: nel sito Elite, impostazioni, chiavi API (servono i permessi Lettura e Scrittura).',
  'ELITE_API_KEY=',
  '',
].join('\n');

// Crea il file con il modello se manca (0600 su Mac e Linux). Restituisce { file, creato }.
export const creaFileChiavi = (env = process.env, piattaforma = process.platform) => {
  const file = fileChiavi(env, piattaforma);
  if (fs.existsSync(file)) return { file, creato: false };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, MODELLO, { mode: 0o600 });
  if (piattaforma !== 'win32') fs.chmodSync(file, 0o600);
  return { file, creato: true };
};

// { vimeoToken, eliteUrl, eliteChiave }: stringhe vuote se mancano. Non stampa niente.
export const leggiChiavi = () => {
  const valori = {};
  try {
    for (const riga of fs.readFileSync(fileChiavi(), 'utf8').split(/\r?\n/)) {
      const m = riga.match(/^\s*([A-Z_]+)\s*=(.*)$/);
      if (m) valori[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2').trim();
    }
  } catch { /* file mancante o illeggibile: valori vuoti */ }
  return { vimeoToken: valori.VIMEO_TOKEN ?? '', eliteUrl: valori.ELITE_URL ?? '', eliteChiave: valori.ELITE_API_KEY ?? '' };
};

// «elite.esempio.it», «https://elite.esempio.it/lms/courses»… → { url: 'https://host[:porta]', dominio } o null.
// http:// diventa https:// tranne per localhost e 127.0.0.1.
export const normalizzaEliteUrl = (testo) => {
  let t = String(testo ?? '').trim();
  if (!t) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `https://${t}`;
  let u;
  try { u = new URL(t); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const locale = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (!locale && !u.hostname.includes('.')) return null;
  return { url: `${locale ? u.protocol : 'https:'}//${u.host}`, dominio: u.hostname };
};

// Mai seguire un reindirizzamento: fetch inoltra le intestazioni personalizzate (la chiave Elite) anche a un altro sito.
// GET JSON: { stato, corpo } oppure { rete: true }. Nessun messaggio d'errore di fetch esce da qui (potrebbe citare indirizzi).
const richiesta = async (indirizzo, intestazioni) => {
  try {
    const r = await fetch(indirizzo, { headers: intestazioni, redirect: 'manual', signal: AbortSignal.timeout(Number(process.env.VIDEOCORSI_TIMEOUT_MS) || 15_000) });
    let corpo = null;
    try { corpo = await r.json(); } catch { /* corpo non JSON */ }
    return { stato: r.status, corpo };
  } catch {
    return { rete: true };
  }
};

// Token e chiavi viaggiano in un'intestazione: solo caratteri ASCII visibili (un carattere invisibile incollato per errore
// farebbe fallire la richiesta e apparire come «non raggiungibile»).
const ASCII_VISIBILE = /^[\x21-\x7e]+$/;

// Vimeo: { ok, motivo?, spazioLibero?, account? }. motivo: non-valida | abbonamento | permessi | rete
export const verificaVimeo = async (tokenGrezzo) => {
  const token = String(tokenGrezzo ?? '').trim();
  if (!ASCII_VISIBILE.test(token)) return { ok: false, motivo: 'non-valida' }; // niente richiesta: un carattere strano non può stare in un'intestazione
  const base = (process.env.VIDEOCORSI_VIMEO_API || 'https://api.vimeo.com').replace(/\/+$/, '');
  const intestazioni = { Authorization: `bearer ${token}`, Accept: 'application/vnd.vimeo.*+json;version=3.4' };
  const me = await richiesta(`${base}/me`, intestazioni);
  if (me.rete) return { ok: false, motivo: 'rete' };
  if (me.stato === 401 || me.stato === 403) return { ok: false, motivo: 'non-valida' };
  if (me.stato !== 200) return { ok: false, motivo: 'rete' };
  const account = me.corpo?.account;
  const spazioLibero = me.corpo?.upload_quota?.space?.free;
  if (account === 'basic' || account === 'free') return { ok: false, motivo: 'abbonamento', account, spazioLibero };
  const verifica = await richiesta(`${base}/oauth/verify`, intestazioni);
  if (verifica.rete) return { ok: false, motivo: 'rete' };
  if (verifica.stato === 401) return { ok: false, motivo: 'non-valida' };
  if (verifica.stato !== 200) return { ok: false, motivo: 'rete' };
  const scope = String(verifica.corpo?.scope ?? '').split(/\s+/);
  if (!['upload', 'edit', 'private', 'create', 'interact'].every((s) => scope.includes(s))) return { ok: false, motivo: 'permessi', account, spazioLibero };
  return { ok: true, account, spazioLibero };
};

// Le frasi per il cliente, una per motivo di verificaVimeo: le usano questo comando e vimeo.mjs.
export const FRASI_VIMEO = { 'non-valida': 'non valida', abbonamento: 'serve un abbonamento a pagamento', permessi: 'mancano i permessi (upload, edit, private, create, interact)', rete: 'non raggiungibile' };

// Elite: { ok, motivo?, permessi? }. motivo: non-valida | lettura | scrittura | indirizzo (reindirizzamento) | rete
// Servono la lettura (elenco degli istruttori) e la scrittura (creazione del corso).
export const verificaElite = async (url, chiaveGrezza) => {
  const chiave = String(chiaveGrezza ?? '').trim();
  if (!ASCII_VISIBILE.test(chiave)) return { ok: false, motivo: 'non-valida' };
  const r = await richiesta(`${url.replace(/\/+$/, '')}/api/method/os_lms.os_lms.elite_api.v1.ping`, { 'X-Elite-Api-Key': chiave });
  if (r.rete) return { ok: false, motivo: 'rete' };
  if (r.stato >= 300 && r.stato < 400) return { ok: false, motivo: 'indirizzo' };
  if (r.stato === 401 || r.stato === 403) return { ok: false, motivo: 'non-valida' };
  const m = r.corpo?.message;
  if (r.stato !== 200 || m?.status !== 'ok') return { ok: false, motivo: 'rete' };
  const permessi = m.permissions ?? {};
  if (!permessi.read) return { ok: false, motivo: 'lettura', permessi };
  if (!permessi.write) return { ok: false, motivo: 'scrittura', permessi };
  return { ok: true, permessi };
};

// Le frasi per il cliente, una per motivo di verificaElite: le usano questo comando ed elite.mjs.
export const FRASI_ELITE = { 'non-valida': 'non valida', lettura: 'senza permesso di lettura', scrittura: 'senza permesso di scrittura', indirizzo: 'indirizzo non valido', rete: 'non raggiungibile' };

const reale = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };

const principale = async () => {
  const { file, creato } = creaFileChiavi();
  console.log(`${creato ? 'Creato il file delle chiavi' : 'File delle chiavi'}: ${file}`);
  if (creato) console.log('Aprilo con un editor di testo, incolla le chiavi dopo il segno = e salva; poi rilancia questo comando.');
  const { vimeoToken, eliteUrl, eliteChiave } = leggiChiavi();
  let tutto = true;
  const riga = (testo, ok) => { console.log(testo); if (!ok) tutto = false; };

  if (!vimeoToken) riga('Vimeo: manca', false);
  else {
    const v = await verificaVimeo(vimeoToken);
    riga(`Vimeo: ${v.ok ? 'presente e valida' : FRASI_VIMEO[v.motivo]}`, v.ok);
  }

  if (!eliteUrl || !eliteChiave) riga('Elite: manca', false);
  else {
    const n = normalizzaEliteUrl(eliteUrl);
    if (!n) riga('Elite: indirizzo non valido', false);
    else {
      const e = await verificaElite(n.url, eliteChiave);
      riga(`Elite: ${e.ok ? 'presente e valida, con permessi di lettura e scrittura' : FRASI_ELITE[e.motivo]}`, e.ok);
    }
  }
  process.exitCode = tutto ? 0 : 1;
};

if (process.argv[1] && reale(process.argv[1]) === reale(fileURLToPath(import.meta.url))) await principale();
