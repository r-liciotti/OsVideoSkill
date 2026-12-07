// Carica su Vimeo (account del cliente) i video MP4 del corso: privati, a pezzi (tus) e riprendibili, poi aspetta che
// Vimeo li elabori. Il link di ogni video resta in corsi/<corso>/pubblicazione.json, da cui parte la pubblicazione su Elite.
// Uso: node strumenti/vimeo.mjs <corso>   (stampa «N%: …»; esce 0 quando ogni video è pronto, 1 se serve rilanciarlo)
//
// Regole: il token viaggia solo nell'intestazione delle richieste a Vimeo, mai verso il link di caricamento (già
// autorizzato da Vimeo), mai in un messaggio, nel registro o in pubblicazione.json. Nessun reindirizzamento è seguito.
// Non si cancella mai niente: un MP4 cambiato o un caricamento scaduto diventano una nuova versione dello stesso video.
// Solo per i test: VIDEOCORSI_VIMEO_API, VIDEOCORSI_VIMEO_PEZZO (byte per PATCH), VIDEOCORSI_VIMEO_ATTESA (secondi
// massimi di elaborazione), VIDEOCORSI_VIMEO_INTERVALLO (secondi tra due controlli), VIDEOCORSI_TIMEOUT_MS.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRASI_VIMEO, leggiChiavi, normalizzaEliteUrl, verificaVimeo } from './chiavi.mjs';
import { cartellaCorso, datiRegistro, esci, leggiJson } from './_comune.mjs';
import { leggiPubblicazione, leggiTestiElite, scriviPubblicazione, videoDaPubblicare } from './pubblicazione.mjs';

const MB = 1024 * 1024;
const numero = (v, predefinito) => (Number.isFinite(Number(v)) && Number(v) >= 0 && v !== undefined && v !== '' ? Number(v) : predefinito);
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const megabyte = (b) => `${Math.ceil(b / MB)} MB`;

// Errore con una frase già pronta per il cliente (mai il messaggio di fetch: potrebbe citare indirizzi)
class ErroreCliente extends Error {}
const RILANCIA = 'rilancia lo stesso comando per riprendere da dove si è fermato';

// Impronta SHA-256 letta a flusso
const impronta = (file) => new Promise((resolve, reject) => {
  const h = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('error', reject).on('end', () => resolve(h.digest('hex')));
});

// Un pezzo del file, letto da `da`: mai il file intero in memoria
const leggiPezzo = async (file, da, lunghezza) => {
  const f = await fs.promises.open(file, 'r');
  try {
    const buf = Buffer.alloc(lunghezza);
    let letti = 0;
    while (letti < lunghezza) {
      const { bytesRead } = await f.read(buf, letti, lunghezza - letti, da + letti);
      if (!bytesRead) break;
      letti += bytesRead;
    }
    return buf.subarray(0, letti);
  } finally {
    await f.close();
  }
};

// ───────────── Chiamate a Vimeo ─────────────
const crea = (token) => {
  const base = (process.env.VIDEOCORSI_VIMEO_API || 'https://api.vimeo.com').replace(/\/+$/, '');
  const attesa = numero(process.env.VIDEOCORSI_TIMEOUT_MS, 0);
  const prova = async (indirizzo, opzioni, lungo = false) => {
    try {
      return await fetch(indirizzo, { ...opzioni, redirect: 'manual', signal: AbortSignal.timeout(attesa || (lungo ? 15 * 60_000 : 30_000)) });
    } catch {
      throw new ErroreCliente(`la connessione con Vimeo si è interrotta: controlla Internet e ${RILANCIA}`);
    }
  };
  // API di Vimeo: con il token. Restituisce { stato, corpo }
  const api = async (metodo, percorso, corpo) => {
    const r = await prova(`${base}${percorso}`, {
      method: metodo,
      headers: { Authorization: `bearer ${token}`, Accept: 'application/vnd.vimeo.*+json;version=3.4', ...(corpo ? { 'Content-Type': 'application/json' } : null) },
      ...(corpo ? { body: JSON.stringify(corpo) } : null),
    });
    let json = null;
    try { json = await r.json(); } catch { /* nessun corpo JSON */ }
    return { stato: r.status, corpo: json };
  };
  // Link di caricamento (tus): senza token, è già autorizzato da Vimeo
  const tus = async (metodo, link, intestazioni, corpo) => {
    const r = await prova(link, { method: metodo, headers: { 'Tus-Resumable': '1.0.0', ...intestazioni }, ...(corpo ? { body: corpo } : null) }, true);
    return { stato: r.status, offset: r.headers.get('upload-offset') };
  };
  return { api, tus };
};

const rifiutata = (r, cosa) => new ErroreCliente(`Vimeo ha rifiutato ${cosa} (codice ${r.stato}): riprova più tardi`);
const ok = (r) => r.stato >= 200 && r.stato < 300;
// Valori che finiscono in un indirizzo con il token: solo la forma attesa (un valore strano potrebbe mandarlo a un altro sito)
const uriValido = (u) => typeof u === 'string' && /^\/videos\/\d+$/.test(u);
const idCartellaValido = (c) => typeof c === 'string' && /^\d+$/.test(c);
const STRANO = 'una risposta di Vimeo o il file pubblicazione.json ha un valore inatteso: non procedo (rilancia più tardi; se succede ancora, scrivi a chi ti assiste)';

// ───────────── Programma ─────────────
const principale = async () => {
  const corso = process.argv[2];
  const cartella = cartellaCorso(corso);
  let video;
  try { video = videoDaPubblicare(corso); } catch (e) { esci(e.message); }
  const struttura = leggiJson(path.join(cartella, 'corso.json'));

  const { vimeoToken, eliteUrl } = leggiChiavi();
  if (!vimeoToken) esci('manca il token di Vimeo: scrivilo nel file delle chiavi (node strumenti/chiavi.mjs ti dice dov\'è)');
  const elite = normalizzaEliteUrl(eliteUrl);
  if (!elite) esci('manca l\'indirizzo del sito Elite (o non è valido) nel file delle chiavi: serve per permettere i video solo lì (node strumenti/chiavi.mjs)');

  const v = await verificaVimeo(vimeoToken);
  if (!v.ok) esci(`Vimeo: ${FRASI_VIMEO[v.motivo] ?? FRASI_VIMEO.rete}. Controlla le chiavi con node strumenti/chiavi.mjs`);

  const dati = leggiPubblicazione(corso);
  if (dati.cartellaVimeo && !idCartellaValido(dati.cartellaVimeo)) esci(STRANO);
  for (const w of video) if (dati.video[w.lezione]?.vimeo && !uriValido(dati.video[w.lezione].vimeo)) esci(STRANO);
  const salva = () => scriviPubblicazione(corso, dati);
  const pubblica = leggiTestiElite(corso).privacy === 'pubblica';
  const { api, tus } = crea(vimeoToken);
  const pezzo = Math.max(1, Math.floor(numero(process.env.VIDEOCORSI_VIMEO_PEZZO, 64 * MB)));

  // Che cosa fare per ogni video
  const piano = [];
  for (const [i, w] of video.entries()) {
    const dimensione = fs.statSync(w.file).size;
    const imp = await impronta(w.file);
    const rec = dati.video[w.lezione];
    const uguale = rec?.vimeo && rec.impronta === imp;
    let azione;
    if (uguale && rec.stato === 'pronto') azione = 'niente';
    else if (uguale && rec.stato === 'elaborazione') azione = 'elabora';
    else if (!rec?.vimeo) azione = 'nuovo';
    else if (uguale && rec.stato === 'caricamento' && rec.caricamento) azione = 'riprendi';
    else azione = 'versione';
    piano.push({ ...w, n: i + 1, dimensione, imp, azione, inviati: azione === 'riprendi' ? rec.inviati ?? 0 : 0 });
  }
  const daCaricare = piano.filter((p) => ['nuovo', 'riprendi', 'versione'].includes(p.azione));
  const mancanti = daCaricare.reduce((a, p) => a + p.dimensione - p.inviati, 0);
  if (typeof v.spazioLibero === 'number' && v.spazioLibero < mancanti) {
    esci(`su Vimeo non c'è abbastanza spazio libero: servono circa ${megabyte(mancanti)}, ne restano ${megabyte(Math.max(0, v.spazioLibero))}. Libera spazio sul tuo account Vimeo e rilancia`);
  }

  // Avanzamento pesato sui byte: 0-90% il caricamento, il resto l'elaborazione
  const totale = daCaricare.reduce((a, p) => a + p.dimensione, 0) || 1;
  const fatti = new Map(daCaricare.map((p) => [p.lezione, p.inviati]));
  let stampata = -1;
  const mostra = (p) => {
    const percento = Math.min(90, Math.floor((90 * [...fatti.values()].reduce((a, b) => a + b, 0)) / totale));
    if (percento !== stampata) { stampata = percento; console.log(`${percento}%: video ${p.n} di ${piano.length} su Vimeo`); }
  };

  const cartellaVimeo = async () => {
    if (dati.cartellaVimeo) return dati.cartellaVimeo;
    const r = await api('POST', '/me/projects', { name: struttura.titolo });
    if (!ok(r) || !r.corpo?.uri) throw rifiutata(r, 'di creare la cartella del corso');
    const id = String(r.corpo.uri).split('/').pop();
    if (!idCartellaValido(id)) throw new ErroreCliente(STRANO);
    dati.cartellaVimeo = id;
    salva();
    return dati.cartellaVimeo;
  };
  // privacy sul dominio di Elite e cartella del corso: richieste ripetibili senza danno
  const impostaVideo = async (uri) => {
    if (!pubblica) {
      const r = await api('PUT', `${uri}/privacy/domains/${encodeURIComponent(elite.dominio)}`);
      if (!ok(r)) throw rifiutata(r, 'di permettere il video sul sito Elite');
    }
    const r = await api('PUT', `/me/projects/${await cartellaVimeo()}/videos/${uri.split('/').pop()}`);
    if (!ok(r)) throw rifiutata(r, 'di mettere il video nella cartella del corso');
  };

  const invia = async (p, rec) => {
    const incoerente = () => new ErroreCliente(`Vimeo ha dato un'informazione incoerente sul caricamento di "${p.titolo}": ${RILANCIA}`);
    let { stato, offset } = await tus('HEAD', rec.caricamento, {});
    if (stato === 404 || stato === 410) return false; // scaduto
    if (stato < 200 || stato >= 300 || offset === null) throw new ErroreCliente(`Vimeo non risponde sul caricamento di "${p.titolo}": ${RILANCIA}`);
    offset = Number(offset);
    if (!Number.isInteger(offset) || offset < 0 || offset > p.dimensione) throw incoerente();
    rec.inviati = offset;
    fatti.set(p.lezione, offset);
    salva();
    mostra(p);
    while (offset < p.dimensione) {
      const buf = await leggiPezzo(p.file, offset, Math.min(pezzo, p.dimensione - offset));
      if (!buf.length) throw new ErroreCliente(`il video "${p.titolo}" è cambiato mentre lo caricavo: rilancia il comando`);
      const r = await tus('PATCH', rec.caricamento, { 'Upload-Offset': String(offset), 'Content-Type': 'application/offset+octet-stream' }, buf);
      if (r.stato === 404 || r.stato === 410) return false;
      if (r.stato < 200 || r.stato >= 300 || r.offset === null) throw new ErroreCliente(`Vimeo ha interrotto il caricamento di "${p.titolo}": ${RILANCIA}`);
      const nuovo = Number(r.offset);
      if (!Number.isInteger(nuovo) || nuovo <= offset || nuovo > p.dimensione) throw incoerente(); // deve avanzare, senza superare la fine
      offset = nuovo;
      rec.inviati = offset;
      fatti.set(p.lezione, offset);
      salva();
      mostra(p);
    }
    return true;
  };

  for (const p of daCaricare) {
    const upload = { approach: 'tus', size: p.dimensione };
    let rec = dati.video[p.lezione];
    const nuovaVersione = async () => {
      const r = await api('POST', `${rec.vimeo}/versions`, { upload, file_name: path.basename(p.file) });
      if (!ok(r) || !r.corpo?.upload?.upload_link) throw rifiutata(r, `di caricare la nuova versione di "${p.titolo}"`);
      Object.assign(rec, { impronta: p.imp, dimensione: p.dimensione, caricamento: r.corpo.upload.upload_link, inviati: 0, stato: 'caricamento' });
      fatti.set(p.lezione, 0);
      salva();
    };
    if (p.azione === 'nuovo') {
      const r = await api('POST', '/me/videos', {
        upload, name: p.titolo,
        // senza commenti né aggiunte alle raccolte di altri: è la lezione di un corso, non un video da social
        privacy: { ...(pubblica ? { view: 'anybody', embed: 'public' } : { view: 'disable', embed: 'whitelist' }), download: false, comments: 'nobody', add: false },
      });
      if (!ok(r)) throw rifiutata(r, `di creare il video "${p.titolo}"`);
      if (!uriValido(r.corpo?.uri)) throw new ErroreCliente(STRANO);
      // il video esiste su Vimeo: si salva subito, anche senza link di caricamento (il prossimo lancio farà una nuova versione)
      const link = r.corpo.upload?.upload_link;
      rec = dati.video[p.lezione] = { vimeo: r.corpo.uri, link: r.corpo.link ?? null, impronta: p.imp, dimensione: p.dimensione, caricamento: link ?? null, inviati: 0, stato: 'caricamento', impostato: false };
      salva();
      if (!link) throw new ErroreCliente(`Vimeo non ha avviato il caricamento di "${p.titolo}": ${RILANCIA}`);
    } else if (p.azione === 'versione') {
      await nuovaVersione();
    }
    // dominio di Elite e cartella: finché non sono riusciti una volta (anche dopo un'interruzione o un MP4 cambiato)
    if (!rec.impostato) {
      await impostaVideo(rec.vimeo);
      rec.impostato = true;
      salva();
    }
    if (!(await invia(p, rec))) {
      await nuovaVersione();
      if (!(await invia(p, rec))) throw new ErroreCliente(`Vimeo non accetta il caricamento di "${p.titolo}": riprova più tardi`);
    }
    // il link di caricamento contiene un codice e serve solo a riprendere: a caricamento finito non resta nel file
    rec.caricamento = null;
    rec.stato = 'elaborazione';
    salva();
  }

  // Elaborazione: Vimeo prepara le versioni del video; si controlla a intervalli finché finisce
  const inElaborazione = piano.filter((p) => dati.video[p.lezione]?.stato === 'elaborazione');
  if (inElaborazione.length) {
    console.log(`${Math.max(stampata, 90)}%: Vimeo elabora i video`);
    const scadenza = Date.now() + numero(process.env.VIDEOCORSI_VIMEO_ATTESA, 3600) * 1000;
    const intervallo = numero(process.env.VIDEOCORSI_VIMEO_INTERVALLO, 15) * 1000;
    let aperti = [...inElaborazione];
    const errori = [];
    for (;;) {
      for (const p of [...aperti]) {
        const rec = dati.video[p.lezione];
        let r;
        try { r = await api('GET', `${rec.vimeo}?fields=transcode.status,link`); } catch (e) { if (e instanceof ErroreCliente) continue; throw e; }
        if (r.stato === 401 || r.stato === 403) throw new ErroreCliente(`Vimeo: ${FRASI_VIMEO['non-valida']}. Controlla le chiavi con node strumenti/chiavi.mjs`);
        if (r.stato === 404) throw new ErroreCliente(`il video "${p.titolo}" non c'è più su Vimeo: controlla il tuo account Vimeo`);
        const stato = r.corpo?.transcode?.status;
        if (ok(r) && stato === 'complete') {
          rec.stato = 'pronto';
          if (r.corpo.link) rec.link = r.corpo.link;
          salva();
          aperti = aperti.filter((x) => x !== p);
        } else if (ok(r) && stato === 'error') {
          // l'impronta si azzera: al prossimo lancio il video si ricarica come nuova versione dello stesso video
          rec.impronta = null;
          rec.stato = 'caricamento';
          rec.inviati = 0;
          salva();
          aperti = aperti.filter((x) => x !== p);
          errori.push(p.titolo);
        }
      }
      if (!aperti.length) break;
      if (Date.now() + intervallo > scadenza) throw new ErroreCliente('Vimeo sta ancora elaborando: riprova più tardi (i video già caricati non si ricaricano)');
      await attendi(intervallo);
    }
    if (errori.length) throw new ErroreCliente(`Vimeo non è riuscito a elaborare ${errori.length === 1 ? 'il video' : 'i video'} ${errori.map((t) => `"${t}"`).join(', ')}: rilancia il comando per ricaricarl${errori.length === 1 ? 'o' : 'i'}`);
  }
  datiRegistro.video = piano.length;
  console.log(`100%: ${piano.length === 1 ? 'il video è pronto' : `${piano.length} video pronti`} su Vimeo`);
};

const reale = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && reale(process.argv[1]) === reale(fileURLToPath(import.meta.url))) {
  try { await principale(); } catch (e) {
    if (e instanceof ErroreCliente) esci(e.message);
    esci('qualcosa è andato storto nel caricamento su Vimeo: rilancia il comando per riprendere');
  }
}
