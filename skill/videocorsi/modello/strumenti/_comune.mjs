// Funzioni condivise dagli script della skill. Solo Node (niente bash/Python): devono girare uguali su Mac e Windows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { durataAudio as durataAudioMotore, ffmpeg as ffmpegMotore } from 'os-engine/ffmpeg';
import { scriviReport } from './report.mjs';

export const FPS = 30;
export const PAROLE_AL_MINUTO = 140; // italiano parlato, ritmo da formazione
export const PAUSA_PRIMA = 0.7;
export const PAUSA_DOPO = 0.4;
export const MAX_CARATTERI_HEYGEN = 5000;

// cartella di lavoro = la cartella che contiene strumenti/ (il modello della skill vi è copiato da prepara.mjs)
export const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Un corso (corsi/<corso>/corso.json) è diviso in capitoli e lezioni; ogni lezione ha la sua cartella
// corsi/<corso>/<lezione>/ con piano, timeline, scene, audio, public e out: è l'unità che si rende in un video.
// Una lezione si indica con «corso/lezione». Nomi di corso e lezione: minuscole, numeri e trattini.
export const NOME = /^[a-z0-9][a-z0-9-]*$/;

// cartella del corso: corsi/<corso>
export const cartellaCorso = (corso) => {
  if (!corso || !NOME.test(corso)) esci(`nome corso non valido: "${corso ?? ''}" (solo minuscole, numeri e trattini)`);
  return path.join(RADICE, 'corsi', corso);
};

// «corso/lezione» → { corso, lezione }; un id senza «/» è un errore (si indica sempre la lezione)
export const leggiId = (id) => {
  const parti = String(id ?? '').split('/');
  if (parti.length !== 2) esci(`indica corso/lezione (per esempio sicurezza/lezione-1), non "${id ?? ''}"`);
  const [corso, lezione] = parti;
  if (!NOME.test(corso) || !NOME.test(lezione)) esci(`lezione non valida: "${id}" (corso/lezione, solo minuscole, numeri e trattini)`);
  return { corso, lezione };
};

// cartella della lezione: corsi/<corso>/<lezione>
export const cartellaLezione = (id) => {
  const { corso, lezione } = leggiId(id);
  return path.join(RADICE, 'corsi', corso, lezione);
};

// corso.json: { titolo, metodo: 'B'|'C'|'D', videoUnico, capitoli: [{ titolo, lezioni: [{ id, titolo }] }],
// durata? (minuti di tutto il corso, scelti nelle domande), avatar? (livello dell'avatar per il metodo B) }.
// Restituisce l'elenco degli errori (vuoto se va bene).
export const METODI = ['B', 'C', 'D'];
// livelli dell'avatar offerti dal connettore HeyGen (chiavi di tariffe.json)
export const LIVELLI_AVATAR = ['avatar_iii', 'heygen-avatar-6-turbo', 'heygen-avatar-6'];
export const erroriStruttura = (s) => {
  const errori = [];
  if (!s || typeof s !== 'object') return ['la struttura deve essere un oggetto JSON'];
  if (!s.titolo || typeof s.titolo !== 'string') errori.push('manca il titolo del corso');
  if (!METODI.includes(s.metodo)) errori.push(`metodo "${s.metodo ?? ''}" non valido (${METODI.join(', ')}; il metodo A arriverà più avanti)`);
  if (typeof s.videoUnico !== 'boolean') errori.push('videoUnico deve essere true o false');
  if (s.durata !== undefined && !(typeof s.durata === 'number' && s.durata > 0)) errori.push('durata deve essere un numero di minuti maggiore di zero');
  if (s.avatar !== undefined && !LIVELLI_AVATAR.includes(s.avatar)) errori.push(`livello dell'avatar "${s.avatar}" non valido (${LIVELLI_AVATAR.join(', ')})`);
  if (s.avatar !== undefined && s.metodo !== 'B') errori.push("il livello dell'avatar serve solo con il metodo B");
  if (!Array.isArray(s.capitoli) || !s.capitoli.length) return [...errori, 'serve almeno un capitolo'];
  const visti = new Set();
  s.capitoli.forEach((c, i) => {
    if (!c?.titolo) errori.push(`capitolo ${i + 1}: manca il titolo`);
    if (!Array.isArray(c?.lezioni) || !c.lezioni.length) return errori.push(`capitolo ${i + 1}: nessuna lezione`);
    for (const l of c.lezioni) {
      if (!NOME.test(l?.id ?? '')) errori.push(`lezione "${l?.id ?? ''}": nome non valido (solo minuscole, numeri e trattini)`);
      else if (visti.has(l.id)) errori.push(`lezione "${l.id}" ripetuta`);
      visti.add(l?.id);
      if (!l?.titolo) errori.push(`lezione "${l?.id ?? ''}": manca il titolo`);
    }
  });
  if (s.videoUnico && (s.capitoli.length !== 1 || s.capitoli[0].lezioni?.length !== 1)) errori.push('con videoUnico il corso ha un solo capitolo con una sola lezione');
  return errori;
};

// lezioni del corso in ordine: [{ id: 'corso/lezione', lezione, titolo, capitolo (da 1), titoloCapitolo, dir }]
export const lezioniCorso = (corso) => {
  const struttura = leggiJson(path.join(cartellaCorso(corso), 'corso.json'));
  return struttura.capitoli.flatMap((c, i) =>
    c.lezioni.map((l) => ({ id: `${corso}/${l.id}`, lezione: l.id, titolo: l.titolo, capitolo: i + 1, titoloCapitolo: c.titolo, dir: path.join(RADICE, 'corsi', corso, l.id) })),
  );
};

export const leggiJson = (file) => {
  if (!fs.existsSync(file)) esci(`manca il file ${path.relative(RADICE, file)}`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    esci(`JSON non valido in ${path.relative(RADICE, file)}: ${e.message}`);
  }
};

export const scriviJson = (file, dati) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(dati, null, 2) + '\n');
};

export function esci(msg) {
  segnaErrore(msg);
  console.error(`ERRORE: ${msg}`);
  process.exit(1);
}

// Chrome caduto appena partito: os-engine non riesce ad aprire la scheda («fetch failed» su /json/new, in
// render/render.mjs) o perde la connessione al primo comando («Page.enable: connessione con Chrome chiusa»).
// Su Windows succede dentro l'ambiente protetto di Claude, dove il processo della scheda grafica va in crash
// (report del PC di prova del 04/12/2026): col processore di solito parte, altrimenti va lanciato fuori.
export const chromeCaduto = (errore) => /fetch failed|connessione con Chrome chiusa|ECONNREFUSED|Target closed/i.test(String(errore?.message ?? errore ?? ''));
export const FUORI_DA_CLAUDE = 'succede dentro l\'ambiente protetto di Claude: non riprovare, va lanciato fuori (su Windows da PowerShell)';

// FFmpeg/FFprobe LGPL di os-engine (nella cartella degli strumenti, `npx os-engine-strumenti`): nessuna installazione
// separata sul computer del cliente. Eseguito direttamente, senza shell, uguale su Mac e Windows.
// ffmpeg(args): `-hide_banner -v error -y` più gli argomenti; restituisce lo stdout, lancia l'errore se FFmpeg fallisce.
export const ffmpeg = (args) => ffmpegMotore(args);
export const durataAudio = (file) => {
  try {
    return durataAudioMotore(file);
  } catch (e) {
    esci(`durata non leggibile per ${file}: ${e.stderr?.toString().trim() || e.message}`);
  }
};

// parole del copione: tolte le pause <break …/>, normalizzate come in src/motore/tempi.tsx
export const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
export const paroleCopione = (testo) => testo.replace(/<break[^>]*\/>/g, ' ').split(/\s+/).map((w) => ({ grezza: w, n: norm(w) })).filter((w) => w.n);
export const pauseCopione = (testo) => [...testo.matchAll(/<break\s+time="([\d.]+)s"\s*\/>/g)].reduce((a, m) => a + parseFloat(m[1]), 0);

// Tempi delle parole stimati: distribuisce la durata della voce in proporzione ai caratteri di ogni parola
// (più una quota fissa per lo spazio). Errore tipico ±0,3–0,5 s su scene di 30–60 s.
export const stimaTempiParole = (testo, durataVoce) => {
  const parole = paroleCopione(testo);
  const pesi = parole.map((w) => w.n.length + 1.5);
  const tot = pesi.reduce((a, b) => a + b, 0) || 1;
  let t = 0;
  return parole.map((w, i) => {
    const start = t;
    t += (pesi[i] / tot) * durataVoce;
    return { parola: w.n, start };
  });
};

// Tempi reali di tutte le parole: allinea al copione l'elenco completo di HeyGen ([[parola, inizio], …]).
// Le parole si abbinano in ordine (sottosequenza comune più lunga), così una parola che HeyGen scrive diversa
// non fa slittare le altre. Le parole rimaste senza tempo si distribuiscono tra le due vicine abbinate,
// in proporzione ai caratteri come nella stima. Restituisce anche quante parole hanno un tempo reale.
export const allineaTempiParole = (testo, tempi, durataVoce) => {
  const cp = paroleCopione(testo).map((w) => w.n);
  const hg = tempi.map(([p, t]) => [norm(String(p)), Number(t)]).filter(([p, t]) => p && Number.isFinite(t));
  const n = cp.length;
  const m = hg.length;
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) L[i][j] = cp[i] === hg[j][0] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const reale = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (cp[i] === hg[j][0]) { reale[i] = hg[j][1]; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  // una parola non può iniziare prima della precedente: i tempi fuori ordine tornano senza valore
  let ultimo = -Infinity;
  for (let i = 0; i < n; i++) {
    if (reale[i] === null) continue;
    if (reale[i] < ultimo || reale[i] > durataVoce) reale[i] = null;
    else ultimo = reale[i];
  }
  const pesi = cp.map((w) => w.length + 1.5);
  const start = new Array(n);
  for (let i = 0; i < n; ) {
    if (reale[i] !== null) { start[i] = reale[i]; i++; continue; }
    let k = i;
    while (k < n && reale[k] === null) k++;
    // tra l'inizio della parola precedente (o 0) e l'inizio della successiva abbinata (o la fine della voce)
    // stanno la parola precedente e quelle del buco: ognuna occupa il suo peso
    const da = i > 0 ? start[i - 1] : 0;
    const a = k < n ? reale[k] : durataVoce;
    const pesoPrec = i > 0 ? pesi[i - 1] : 0;
    const tot = pesoPrec + pesi.slice(i, k).reduce((x, y) => x + y, 0);
    let acc = pesoPrec;
    for (let q = i; q < k; q++) { start[q] = da + ((a - da) * acc) / (tot || 1); acc += pesi[q]; }
    i = k;
  }
  return { parole: cp.map((parola, i) => ({ parola, start: start[i] })), abbinate: reale.filter((x) => x !== null).length };
};

export const conPrefisso =(n, cifre = 2) => String(n).padStart(cifre, '0');

// Blocco su src/attivo: più agenti lanciano fotogrammi.mjs insieme, e ognuno riscrive src/attivo/ prima di
// compilare. Il blocco copre "attiva + compilazione"; dopo, la pagina compilata è una copia e il blocco si rilascia.
// fn riceve `rilascia`: renderFotogrammi/renderVideo di os-engine compilano al loro interno, quindi gli script la
// passano come suAvanzamento (il primo avanzamento arriva a pagina già compilata e caricata) e il blocco non resta
// tenuto per tutto il render. Si rilascia comunque alla fine di fn e all'uscita del processo (esci, Ctrl+C).
// mkdir è atomico su Mac e Windows. Un blocco non rinnovato da più di 5 minuti è di un processo morto e si scavalca:
// chi lo tiene lo rinnova ogni 30 s (una compilazione con molti video da estrarre può durare di più).
export const conBlocco = async (fn) => {
  const blocco = path.join(RADICE, 'src', 'attivo', '.blocco');
  fs.mkdirSync(path.dirname(blocco), { recursive: true });
  const inizio = Date.now();
  for (;;) {
    try { fs.mkdirSync(blocco); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(blocco).mtimeMs > 5 * 60_000) { fs.rmSync(blocco, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() - inizio > 10 * 60_000) esci('src/attivo è occupato da più di 10 minuti');
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  const rinnovo = setInterval(() => { try { const t = new Date(); fs.utimesSync(blocco, t, t); } catch {} }, 30_000);
  rinnovo.unref();
  let tenuto = true;
  const rilascia = () => {
    if (!tenuto) return;
    tenuto = false;
    clearInterval(rinnovo);
    process.off('exit', rilascia);
    fs.rmSync(blocco, { recursive: true, force: true });
  };
  process.on('exit', rilascia);
  try { return await fn(rilascia); } finally { rilascia(); }
};

// ───────────── Registro del lavoro: corsi/<slug>/registro.jsonl, una riga JSON per evento ─────────────
// Gli script si registrano da soli all'uscita (nome, durata, esito, errore, datiRegistro). Claude aggiunge
// fasi, chiamate HeyGen, agenti e decisioni con registro.mjs. Indirizzi e intestazioni non si scrivono mai:
// gli upload_url e i link di download HeyGen contengono codici temporanei.
export const datiRegistro = {};
let ultimoErrore = null;
// il motivo dell'errore che il registro scrive per questo script (esci lo segna da sé; serve a chi esce con exit(1))
export const segnaErrore = (msg) => { ultimoErrore = msg; };
const avvioScript = Date.now();
const nomeScript = path.basename(process.argv[1] ?? '');

// Il registro è uno per corso (corsi/<corso>/registro.jsonl): con «corso/lezione» l'evento porta anche la lezione.
export const registra = (id, evento) => {
  const [corso, lezione] = String(id).split('/');
  const dir = path.join(RADICE, 'corsi', corso);
  if (!fs.existsSync(dir)) return;
  fs.appendFileSync(path.join(dir, 'registro.jsonl'), JSON.stringify({ t: new Date().toISOString(), ...(lezione ? { lezione } : null), ...evento }) + '\n');
};

// La cartella personale del cliente contiene il suo nome utente (C:/Users/<nome>, /Users/<nome>): diventa «~», ovunque
// compaia in un testo (con / o \\; su Windows senza badare a maiuscole).
const CASA = os.homedir().replace(/[\\/]+$/, '');
const casaRe = CASA ? new RegExp(`${CASA.split(/[\\/]/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\\\/]')}(?=[\\\\/]|$|[^\\w.-])`, process.platform === 'win32' ? 'gi' : 'g') : null;
export const nascondiPercorsi = (testo) => (casaRe ? String(testo).replace(casaRe, '~') : String(testo));
const oscura = (a) => (/^https?:\/\//.test(a) ? '(indirizzo nascosto)' : /^[\w-]+:\s/.test(a) ? '(intestazione nascosta)' : nascondiPercorsi(a));

// durata leggibile: «45 s», «3 min 05 s», «1 h 02 min»
export const durataTesto = (sec) => {
  sec = Math.round(sec);
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return m < 60 ? `${m} min ${String(s).padStart(2, '0')} s` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
};
// corso (o corso/lezione) dagli argomenti dello script: un id «corso/lezione», un nome di corso esistente o un percorso
// dentro corsi/
const slugDagliArgomenti = (args) => {
  for (const a of args) {
    const m = a.replace(/\\/g, '/').match(/(?:^|\/)corsi\/([a-z0-9][a-z0-9-]*)(?:\/([a-z0-9][a-z0-9-]*))?(?:\/|$)/);
    if (m) return m[2] && fs.existsSync(path.join(RADICE, 'corsi', m[1], m[2])) && fs.statSync(path.join(RADICE, 'corsi', m[1], m[2])).isDirectory() ? `${m[1]}/${m[2]}` : m[1];
    const [corso, lezione, ...altro] = a.split('/');
    if (!altro.length && NOME.test(corso) && (lezione === undefined || NOME.test(lezione)) && fs.existsSync(path.join(RADICE, 'corsi', corso))) return a;
  }
  return null;
};

// percorsi reali: argv[1] può passare da un collegamento (sul Mac /var → /private/var), il modulo no
const reale = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
// All'uscita di ogni script degli strumenti: l'evento nel registro (registro.mjs scrive i suoi da sé) e il report di
// controllo riscritto (report.mjs), così è sempre aggiornato anche se il lavoro si ferma a metà.
if (nomeScript.endsWith('.mjs') && path.dirname(reale(process.argv[1])) === path.dirname(reale(fileURLToPath(import.meta.url)))) {
  process.on('exit', (codice) => {
    const args = process.argv.slice(2);
    const slug = slugDagliArgomenti(args);
    if (!slug) return;
    // report.mjs e tempi.mjs leggono soltanto: un loro evento sposterebbe la fine del lavoro nei tempi del report
    if (nomeScript === 'tempi.mjs') return;
    if (nomeScript !== 'registro.mjs' && nomeScript !== 'report.mjs') try {
      registra(slug, {
        tipo: 'script', nome: nomeScript.replace(/\.mjs$/, ''), argomenti: args.map(oscura).join(' '),
        sec: Math.round((Date.now() - avvioScript) / 100) / 10, esito: codice === 0 ? 'ok' : 'errore',
        ...(ultimoErrore ? { errore: nascondiPercorsi(ultimoErrore) } : null), ...(Object.keys(datiRegistro).length ? { dati: datiRegistro } : null),
      });
    } catch { /* il registro non deve mai far fallire uno script */ }
    try { scriviReport(slug.split('/')[0]); } catch { /* nemmeno il report */ }
  });
}
