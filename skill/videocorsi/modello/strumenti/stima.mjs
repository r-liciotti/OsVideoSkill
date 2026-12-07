// Due forme:
//   node stima.mjs <corso>/<lezione> [--json]  controlla il piano.json della lezione e stima la durata dalle parole del
//     copione (140 parole/minuto + pause): tabella per scena e totali. Esce 1 se il piano ha errori.
//   node stima.mjs <corso> [--json]  stima dei crediti HeyGen del corso per il riepilogo: minuti di voce (dai copioni
//     delle lezioni che hanno il piano, dalla durata scelta in corso.json per le altre), crediti della voce (metodi B e C),
//     crediti dell'avatar per il livello scelto (metodo B), totale, e il costo di ogni livello dell'avatar per la stessa
//     durata. Un livello non misurato in tariffe.json si stampa «da misurare» e il totale dice «almeno N».
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { segnaErrore, LIVELLI_AVATAR, MAX_CARATTERI_HEYGEN, PAROLE_AL_MINUTO, PAUSA_DOPO, PAUSA_PRIMA, RADICE, cartellaCorso, cartellaLezione, esci, leggiJson, lezioniCorso, paroleCopione, pauseCopione, datiRegistro } from './_comune.mjs';

const FONT = ['Inter', 'Montserrat', 'Roboto', 'Open Sans', 'Poppins', 'Source Sans 3', 'Titillium Web', 'Lato'];
const FORME = ['titolo', 'frase-chiave', 'elenco', 'passi', 'confronto', 'dato', 'definizione', 'domanda', 'schema', 'cartelli', 'citazione', 'riepilogo', 'libera'];
const HEX = /^#[0-9a-fA-F]{6}$/;

const slug = process.argv[2];
const JSON_ = process.argv.includes('--json');

// secondi di voce di uno scena: parole del copione a 140 al minuto più le pause scritte nel copione
const secondiVoce = (testo = '') => (paroleCopione(testo).length / PAROLE_AL_MINUTO) * 60 + pauseCopione(testo);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

if (slug?.includes('/')) stimaLezione(slug);
else stimaCorso(slug);

// ───────────── stima dei crediti del corso ─────────────
function stimaCorso(corso) {
  const dir = cartellaCorso(corso);
  const struttura = leggiJson(path.join(dir, 'corso.json'));
  const tariffe = leggiJson(path.join(path.dirname(fileURLToPath(import.meta.url)), 'tariffe.json'));
  const lezioni = lezioniCorso(corso);
  const lezioniStimate = lezioni.map((l) => {
    const piano = path.join(l.dir, 'piano.json');
    if (fs.existsSync(piano)) {
      const scene = leggiJson(piano).scene ?? [];
      return { id: l.id, minuti: scene.reduce((a, s) => a + secondiVoce(s.testo), 0) / 60, fonte: 'copioni' };
    }
    if (!struttura.durata) esci(`la lezione ${l.id} non ha ancora i copioni e corso.json non ha la durata scelta: aggiungi "durata" (minuti di tutto il corso)`);
    return { id: l.id, minuti: struttura.durata / lezioni.length, fonte: 'durata' };
  });
  const minuti = lezioniStimate.reduce((a, l) => a + l.minuti, 0);
  // per eccesso (una stima di costo non deve stare sotto), senza far salire 33,000000001 a 34
  const crediti = (alMinuto) => (alMinuto == null ? null : Math.ceil(Math.round(minuti * alMinuto * 100) / 100));
  const conVoce = struttura.metodo === 'B' || struttura.metodo === 'C';
  const voce = conVoce ? crediti(tariffe.crediti.voce) : 0;
  const livelli = Object.fromEntries(LIVELLI_AVATAR.map((k) => [k, crediti(tariffe.crediti[k])]));
  const avatar = struttura.metodo === 'B' ? (struttura.avatar ? livelli[struttura.avatar] : null) : 0;
  const risultato = {
    corso,
    metodo: struttura.metodo,
    livello: struttura.avatar ?? null,
    lezioni: lezioniStimate,
    minuti: Math.round(minuti * 100) / 100,
    crediti: { voce, avatar, totale: voce + (avatar ?? 0), almeno: avatar === null },
    livelli: struttura.metodo === 'B' ? livelli : {},
  };
  // dati piatti: il registro li stampa come «chiave valore»
  Object.assign(datiRegistro, { minuti: risultato.minuti, creditiVoce: voce, creditiAvatar: avatar, creditiTotale: risultato.crediti.totale, almeno: risultato.crediti.almeno });
  if (JSON_) return console.log(JSON.stringify(risultato, null, 2));

  const nome = (k) => tariffe.nomi?.[k] ?? k;
  const valore = (n) => (n === null ? 'da misurare' : String(n));
  console.log(`Corso: ${struttura.titolo} (metodo ${struttura.metodo}, ${lezioni.length} lezioni)`);
  for (const l of lezioniStimate) console.log(`  ${l.id}  ${mmss(l.minuti * 60)}  ${l.fonte === 'copioni' ? '(dai copioni)' : '(dalla durata scelta)'}`);
  console.log(`Durata stimata della voce: ${mmss(minuti * 60)}`);
  if (!conVoce) return console.log('Crediti HeyGen: nessuno (il metodo D non usa HeyGen)');
  console.log('Crediti HeyGen stimati:');
  console.log(`  voce: ${voce}`);
  if (struttura.metodo === 'B') console.log(`  avatar (${struttura.avatar ? nome(struttura.avatar) : 'livello da scegliere'}): ${valore(avatar)}`);
  console.log(`  totale: ${risultato.crediti.almeno ? `almeno ${risultato.crediti.totale}` : risultato.crediti.totale}`);
  if (struttura.metodo === 'B') {
    console.log("Costo dell'avatar per livello, per questa durata:");
    for (const k of LIVELLI_AVATAR) console.log(`  ${nome(k)}: ${valore(livelli[k])}`);
  }
}

// ───────────── controllo e stima di una lezione ─────────────
function stimaLezione(slug) {
const dir = cartellaLezione(slug);
const piano = leggiJson(path.join(dir, 'piano.json'));
const errori = [];
const avvisi = [];
// metodo del corso: con il D non c'è voce, quindi niente HeyGen né controlli di pronuncia
const fileCorso = path.join(path.dirname(dir), 'corso.json');
const senzaVoce = fs.existsSync(fileCorso) && leggiJson(fileCorso).metodo === 'D';

// ───────────── validazione ─────────────
if (piano.slug !== path.basename(dir)) errori.push(`piano.slug è "${piano.slug}", atteso "${path.basename(dir)}" (il nome della lezione)`);
if (!piano.titolo) errori.push('manca titolo');
if (!piano.logo || !fs.existsSync(path.join(dir, 'public', piano.logo))) errori.push(`logo "${piano.logo}" non trovato in public/`);
if (typeof piano.avatar !== 'boolean') errori.push('avatar deve essere true o false');
if (piano.posizioneAvatar !== undefined && !['lato', 'angolo'].includes(piano.posizioneAvatar)) errori.push(`posizioneAvatar "${piano.posizioneAvatar}" non valida: "lato" (riquadro a destra, predefinito) o "angolo" (sovrapposto in basso a destra)`);
const b = piano.brand ?? {};
for (const k of ['primario', 'primarioScuro', 'sfondo', 'sfondo2', 'inchiostro', 'inchiostro2', 'inchiostro3', 'avatarSfondo']) {
  if (!HEX.test(b[k] ?? '')) errori.push(`brand.${k} deve essere un colore #RRGGBB`);
}
if (!Array.isArray(b.accenti) || b.accenti.some((c) => !HEX.test(c))) errori.push('brand.accenti deve essere un elenco di colori #RRGGBB');
if (!FONT.includes(b.font)) errori.push(`brand.font "${b.font}" non disponibile (scegli tra: ${FONT.join(', ')})`);
if (!Array.isArray(piano.scene) || !piano.scene.length) errori.push('nessuna scena');
const ids = new Set();
(piano.scene ?? []).forEach((s, i) => {
  const atteso = `S${String(i + 1).padStart(2, '0')}`;
  if (s.id !== atteso) errori.push(`scena ${i + 1}: id "${s.id}", atteso "${atteso}" (numerazione continua)`);
  if (ids.has(s.id)) errori.push(`id ripetuto ${s.id}`);
  ids.add(s.id);
  for (const k of ['titolo', 'testo', 'visivo', 'forma']) if (!s[k]) errori.push(`${s.id}: manca ${k}`);
  if (s.forma && !FORME.includes(s.forma)) avvisi.push(`${s.id}: forma "${s.forma}" fuori catalogo`);
  if (!senzaVoce && (s.testo ?? '').length > MAX_CARATTERI_HEYGEN) errori.push(`${s.id}: ${s.testo.length} caratteri, HeyGen ne accetta al massimo ${MAX_CARATTERI_HEYGEN}: dividi la scena`);
  if (/<break\s+time="\d+ms"/.test(s.testo ?? '')) errori.push(`${s.id}: le pause vanno in secondi (<break time="0.5s"/>), non in millisecondi`);
  if (!senzaVoce && /\d/.test((s.testo ?? '').replace(/<break[^>]*\/>/g, ''))) avvisi.push(`${s.id}: il copione contiene cifre: scriverle in lettere se la pronuncia è dubbia (es. "ottantuno del duemilaotto")`);
  const parole = new Set(paroleCopione(s.testo ?? '').map((w) => w.n));
  for (const k of s.parole ?? []) {
    const n = k.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
    if (!parole.has(n)) errori.push(`${s.id}: parola chiave "${k}" assente dal copione`);
  }
});

// ───────────── stima ─────────────
const righe = (piano.scene ?? []).map((s) => {
  const parole = paroleCopione(s.testo ?? '').length;
  const voce = secondiVoce(s.testo);
  const totale = voce + (s.pausaPrima ?? PAUSA_PRIMA) + (s.pausaDopo ?? PAUSA_DOPO);
  return { id: s.id, titolo: s.titolo, parole, caratteri: (s.testo ?? '').length, voce, totale };
});
const voceTot = righe.reduce((a, r) => a + r.voce, 0);
const videoTot = righe.reduce((a, r) => a + r.totale, 0) + (piano.apertura ?? 0) + (piano.chiusura ?? 0);

if (JSON_) {
  console.log(JSON.stringify({ errori, avvisi, scene: righe, voceSec: voceTot, videoSec: videoTot }, null, 2));
} else {
  console.log(`Corso: ${piano.titolo} (${path.relative(RADICE, dir)})`);
  console.log('scena  parole  caratteri  voce   titolo');
  for (const r of righe) console.log(`${r.id.padEnd(6)} ${String(r.parole).padStart(6)}  ${String(r.caratteri).padStart(9)}  ${mmss(r.voce).padStart(5)}  ${r.titolo}`);
  console.log(`\nScene: ${righe.length} · parole: ${righe.reduce((a, r) => a + r.parole, 0)}`);
  console.log(`Durata stimata voce: ${mmss(voceTot)} · video con pause, sigla e chiusura: ${mmss(videoTot)}`);
  if (senzaVoce) console.log('Metodo D: senza voce, il copione dà il tempo di lettura di ogni scena');
  else console.log(`Chiamate di sintesi vocale HeyGen: ${righe.length} (una per scena)`);
  for (const a of avvisi) console.log(`AVVISO: ${a}`);
  for (const e of errori) console.log(`ERRORE: ${e}`);
}
Object.assign(datiRegistro, { scene: righe.length, parole: righe.reduce((a, r) => a + r.parole, 0), voceSec: Math.round(voceTot), videoSec: Math.round(videoTot), avvisi: avvisi.length, errori: errori.length });
if (errori.length) {
  segnaErrore(`${errori[0]}${errori.length > 1 ? ` (e altri ${errori.length - 1})` : ''}`);
  process.exit(1);
}
}
