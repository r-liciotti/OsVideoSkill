#!/usr/bin/env node
// Preparazione della cartella di lavoro del cliente: modello della skill, motore os-engine, strumenti, verifica.
// Gira PRIMA che esistano node_modules: importa solo moduli node:*.
// Uso: node prepara.mjs [--cartella <dir>] [--controlla]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Dipendenze del modello (slide e font), con le versioni con cui è provato. Il motore arriva dall'indirizzo di skill.json.
// Niente typescript: il cliente non compila a mano, il controllo dei tipi è un test del repository.
const DIPENDENZE_MODELLO = {
  '@fontsource/inter': '5.3.0',
  '@fontsource/lato': '5.3.0',
  '@fontsource/montserrat': '5.3.0',
  '@fontsource/open-sans': '5.3.0',
  '@fontsource/poppins': '5.3.0',
  '@fontsource/roboto': '5.3.0',
  '@fontsource/source-sans-3': '5.3.1',
  '@fontsource/titillium-web': '5.3.0',
  react: '19.2.7',
  'react-dom': '19.2.7',
};

// skill.json: versione della skill e motore (versione e indirizzo dell'archivio). VIDEOCORSI_MOTORE_URL sostituisce
// l'indirizzo (test e sviluppo: per esempio un archivio locale file:…).
export function leggiConfigurazione(dirSkill) {
  const config = JSON.parse(fs.readFileSync(path.join(dirSkill, 'skill.json'), 'utf8'));
  if (process.env.VIDEOCORSI_MOTORE_URL) config.motore = { ...config.motore, url: process.env.VIDEOCORSI_MOTORE_URL };
  return config;
}

// Cartella di lavoro predefinita: Documenti/Videocorsi (su Mac e Windows la cartella si chiama Documents sul disco).
// VIDEOCORSI_CARTELLA la sostituisce.
export function cartellaLavoroPredefinita({ piattaforma = process.platform, casa = os.homedir() } = {}) {
  if (process.env.VIDEOCORSI_CARTELLA) return path.resolve(process.env.VIDEOCORSI_CARTELLA);
  const p = piattaforma === 'win32' ? path.win32 : path.posix;
  return p.join(casa, 'Documents', 'Videocorsi');
}

// package.json della cartella di lavoro: il motore dall'archivio HTTPS (mai github: o git+ssh, che sul PC del cliente
// chiederebbero git), le dipendenze del modello con le loro versioni.
export function packageCliente(config) {
  return {
    name: 'videocorsi-lavoro',
    private: true,
    type: 'module',
    description: 'Cartella di lavoro della skill videocorsi: generata da prepara.mjs, non modificare a mano.',
    dependencies: { 'os-engine': config.motore.url, ...DIPENDENZE_MODELLO },
  };
}

// ───────────── Stato della preparazione: <cartella>/.videocorsi/stato.json ─────────────
// { versioneSkill, versioneMotore, passi: { <passo>: { ok: true, data, secondi } | { ok: false, data, errore } } }
export const PASSI = ['modello', 'dipendenze', 'strumenti', 'verifica'];
const cartellaStato = (cartella) => path.join(cartella, '.videocorsi');
const fileStato = (cartella) => path.join(cartellaStato(cartella), 'stato.json');
export const fileLog = (cartella) => path.join(cartellaStato(cartella), 'preparazione.log');

export function leggiStato(cartella) {
  try {
    const stato = JSON.parse(fs.readFileSync(fileStato(cartella), 'utf8'));
    return { ...stato, passi: stato.passi ?? {} };
  } catch {
    return { passi: {} };
  }
}

// scrittura atomica: un'interruzione a metà non lascia uno stato illeggibile
function scriviStato(cartella, stato) {
  fs.mkdirSync(cartellaStato(cartella), { recursive: true });
  const provvisorio = `${fileStato(cartella)}.${process.pid}.tmp`;
  fs.writeFileSync(provvisorio, JSON.stringify(stato, null, 2) + '\n');
  fs.renameSync(provvisorio, fileStato(cartella));
}

// Passi da fare, in ordine. Nuova versione della skill: tutto; nuova versione del motore: dalle dipendenze in poi;
// altrimenti dal primo passo non riuscito o mancante in poi (ogni passo si appoggia su quelli prima).
export function passiDaFare(stato, config) {
  let da = PASSI.findIndex((p) => stato.passi?.[p]?.ok !== true);
  if (da < 0) da = PASSI.length;
  if (stato.versioneSkill !== config.versione) da = 0;
  else if (stato.versioneMotore !== config.motore.versione) da = Math.min(da, PASSI.indexOf('dipendenze'));
  return PASSI.slice(da);
}

// ───────────── Modello: le parti gestite dalla skill ─────────────
// Sostituisce src/, strumenti/, tsconfig.json e prova/ con quelli della skill e scrive package.json.
// Non tocca corsi/ (i corsi del cliente), .videocorsi/ (stato e log) né node_modules/.
// prova/: il corso del video di prova (verifica.mjs), che non sta in corsi/
export const PARTI_GESTITE = ['src', 'strumenti', 'tsconfig.json', 'prova'];
export function installaModello(cartella, dirSkill) {
  const modello = path.join(dirSkill, 'modello');
  fs.mkdirSync(cartella, { recursive: true });
  for (const parte of PARTI_GESTITE) {
    const destinazione = path.join(cartella, parte);
    fs.rmSync(destinazione, { recursive: true, force: true });
    fs.cpSync(path.join(modello, parte), destinazione, { recursive: true });
  }
  fs.writeFileSync(path.join(cartella, 'package.json'), JSON.stringify(packageCliente(leggiConfigurazione(dirSkill)), null, 2) + '\n');
}

// ───────────── Esecuzione silenziosa ─────────────
// Esegue un comando accodando stdout e stderr al log; a schermo niente. ultimeRighe: le ultime 15, per l'errore.
export function eseguiQuieto(comando, argomenti, { cwd, log, env = process.env }) {
  fs.mkdirSync(path.dirname(log), { recursive: true });
  fs.appendFileSync(log, `\n$ ${path.basename(comando)} ${argomenti.join(' ')}\n`);
  return new Promise((risolvi) => {
    const ultime = [];
    let resto = '';
    const accoda = (pezzo) => {
      fs.appendFileSync(log, pezzo);
      const righe = (resto + pezzo.toString()).split(/\r?\n/);
      resto = righe.pop();
      for (const r of righe) if (r.trim()) ultime.push(r);
      if (ultime.length > 15) ultime.splice(0, ultime.length - 15);
    };
    let figlio;
    try {
      figlio = spawn(comando, argomenti, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) {
      fs.appendFileSync(log, `${e.message}\n`);
      return risolvi({ ok: false, codice: -1, ultimeRighe: [e.message] });
    }
    figlio.stdout.on('data', accoda);
    figlio.stderr.on('data', accoda);
    figlio.on('error', (e) => {
      fs.appendFileSync(log, `${e.message}\n`);
      risolvi({ ok: false, codice: -1, ultimeRighe: [...ultime, e.message].slice(-15) });
    });
    figlio.on('close', (codice, segnale) => {
      if (resto.trim()) ultime.push(resto);
      // come è finito, sempre nel log: un comando che fallisce senza scrivere nulla altrimenti non lascia tracce
      const fine = segnale ? `terminato dal segnale ${segnale}` : `uscito con codice ${codice}`;
      fs.appendFileSync(log, `\n[${fine}]\n`);
      if (codice !== 0 && !ultime.length) ultime.push(fine);
      risolvi({ ok: codice === 0, codice: codice ?? -1, segnale: segnale ?? null, ultimeRighe: ultime.slice(-15) });
    });
  });
}

// npm accanto al Node in uso, eseguito con quel Node: funziona anche con un Node privato fuori dal PATH.
// Mac e Linux: <prefisso>/bin/node e <prefisso>/lib/node_modules/npm; Windows: node.exe e node_modules\npm accanto.
export function npmDi(execPath, piattaforma = process.platform) {
  const p = piattaforma === 'win32' ? path.win32 : path.posix;
  const dir = p.dirname(execPath);
  if (piattaforma === 'win32') return { comando: execPath, argomenti: [p.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')] };
  const standard = p.join(dir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');
  // Homebrew tiene npm fuori dalla cartella di node: il collegamento bin/npm accanto a node porta al suo npm-cli.js
  let cli = standard;
  if (!fs.existsSync(standard)) {
    try {
      const vicino = fs.realpathSync(p.join(dir, 'npm'));
      if (vicino.endsWith('npm-cli.js')) cli = vicino;
    } catch { /* resta quello standard */ }
  }
  return { comando: execPath, argomenti: [cli] };
}

// ───────────── I passi ─────────────
const durata = (secondi) => (secondi < 60 ? `${Math.max(1, Math.round(secondi))} s` : `${Math.round(secondi / 60)} min`);

// Motivo semplice dalle ultime righe di npm: rete, archivio rovinato, altro.
function motivoDipendenze(righe) {
  const testo = righe.join('\n');
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|ECONNRESET|fetch failed|E404|E403|network|socket hang up|certificate/i.test(testo)) {
    return 'non riesco a scaricare il motore (controlla la connessione a internet)';
  }
  if (/TAR_|zlib|gzip|tarball|unexpected end|EINTEGRITY|invalid.*(tar|archive)/i.test(testo)) return "l'archivio del motore scaricato è rovinato";
  return "l'installazione del motore non è riuscita";
}

const DESCRIZIONI = {
  modello: () => 'Copio i file della skill',
  dipendenze: () => 'Scarico e installo il motore',
  // dal motore 0.4.0 FFmpeg per Mac arriva già pronto: niente più compilazione da 10 minuti sui Mac Intel
  strumenti: () => 'Preparo gli strumenti (Chrome, FFmpeg e suoni): circa 2 minuti',
  verifica: () => 'Provo a fare un video di prova',
};

// Un passo: { ok } oppure { ok: false, motivo }.
async function eseguiPasso(passo, { cartella, dirSkill, config, esegui }) {
  const log = fileLog(cartella);
  // Node in uso per primo nel PATH: gli script di npm (per esempio quello di esbuild) chiamano `node`
  const env = { ...process.env, PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH ?? ''}` };
  if (passo === 'modello') {
    installaModello(cartella, dirSkill);
    return { ok: true };
  }
  if (passo === 'dipendenze') {
    const npm = npmDi(process.execPath);
    const r = await esegui(npm.comando, [...npm.argomenti, 'install', '--no-audit', '--no-fund', '--update-notifier=false'], { cwd: cartella, log, env });
    if (!r.ok) return { ok: false, motivo: motivoDipendenze(r.ultimeRighe) };
    let versione = null;
    try {
      versione = JSON.parse(fs.readFileSync(path.join(cartella, 'node_modules', 'os-engine', 'package.json'), 'utf8')).version;
    } catch { /* sotto */ }
    if (versione !== config.motore.versione) return { ok: false, motivo: `il motore installato (${versione ?? 'nessuno'}) non è la versione attesa ${config.motore.versione}` };
    return { ok: true };
  }
  if (passo === 'strumenti') {
    const r = await esegui(process.execPath, [path.join(cartella, 'node_modules', 'os-engine', 'render', 'scarica-strumenti.mjs')], { cwd: cartella, log, env });
    return r.ok ? { ok: true } : { ok: false, motivo: 'non sono riuscita a preparare gli strumenti (Chrome, FFmpeg o i suoni)' };
  }
  if (passo === 'verifica') {
    const r = await esegui(process.execPath, [path.join(cartella, 'strumenti', 'verifica.mjs')], { cwd: cartella, log, env });
    // il motivo lo scrive verifica.mjs in una riga «ERRORE: …»; altre righe (pile di chiamate) non si mostrano
    const motivo = r.ultimeRighe.findLast((riga) => riga.startsWith('ERRORE:'))?.replace(/^ERRORE:\s*/, '');
    return r.ok ? { ok: true } : { ok: false, motivo: `il video di prova non è riuscito${motivo ? ` (${motivo})` : ''}` };
  }
  throw new Error(`passo sconosciuto: ${passo}`);
}

// Prepara la cartella di lavoro: fa i passi che mancano, salva lo stato dopo ognuno. → { pronta, motivo?, fatti }
// esegui: per i test (al posto di eseguiQuieto). stampa: una riga a schermo (predefinito process.stdout).
export async function prepara({ cartella, dirSkill, esegui = eseguiQuieto, stampa = (t) => process.stdout.write(t) }) {
  const config = leggiConfigurazione(dirSkill);
  const stato = leggiStato(cartella);
  const daFare = passiDaFare(stato, config);
  if (!daFare.length) return { pronta: true, fatti: [] };

  // i passi rimessi in gioco perdono il loro «ok» PRIMA di cominciare: un'interruzione non lascia uno stato pronta falso
  for (const p of daFare) delete stato.passi[p];
  Object.assign(stato, { versioneSkill: config.versione, versioneMotore: config.motore.versione });
  scriviStato(cartella, stato);
  fs.appendFileSync(fileLog(cartella), `\n=== ${new Date().toISOString()} preparazione: skill ${config.versione}, motore ${config.motore.versione}, passi ${daFare.join(', ')}\n`);

  for (const passo of daFare) {
    stampa(`${DESCRIZIONI[passo]()}… `);
    const inizio = Date.now();
    let esito;
    try {
      esito = await eseguiPasso(passo, { cartella, dirSkill, config, esegui });
    } catch (e) {
      fs.appendFileSync(fileLog(cartella), `${e.stack ?? e.message}\n`);
      esito = { ok: false, motivo: `errore imprevisto (${e.message})` };
    }
    const secondi = Math.round((Date.now() - inizio) / 100) / 10;
    stato.passi[passo] = esito.ok ? { ok: true, data: new Date().toISOString(), secondi } : { ok: false, data: new Date().toISOString(), errore: esito.motivo };
    scriviStato(cartella, stato);
    if (!esito.ok) {
      stampa('non riuscito\n');
      return { pronta: false, motivo: esito.motivo, fatti: daFare.slice(0, daFare.indexOf(passo)) };
    }
    stampa(`fatto (${durata(secondi)})\n`);
  }
  return { pronta: true, fatti: daFare };
}

// ───────────── Riga di comando ─────────────
const NOMI = { modello: 'i file della skill', dipendenze: 'il motore', strumenti: 'gli strumenti (Chrome, FFmpeg, suoni)', verifica: 'il video di prova' };

async function principale(args) {
  const dirSkill = path.dirname(fileURLToPath(import.meta.url));
  const i = args.indexOf('--cartella');
  const cartella = i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : cartellaLavoroPredefinita();

  if (args.includes('--controlla')) {
    const daFare = passiDaFare(leggiStato(cartella), leggiConfigurazione(dirSkill));
    if (!daFare.length) {
      console.log('Pronta.');
      return 0;
    }
    console.log(`Da preparare: ${daFare.map((p) => NOMI[p]).join(', ')}.`);
    return 1;
  }

  const esito = await prepara({ cartella, dirSkill });
  if (esito.pronta) {
    console.log('Pronta.');
    return 0;
  }
  console.log(`Non pronta: ${esito.motivo}. Dettagli in ${fileLog(cartella)}`);
  return 1;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  principale(process.argv.slice(2)).then((codice) => { process.exitCode = codice; }, (e) => {
    console.log(`Non pronta: errore imprevisto (${e.message}).`);
    process.exitCode = 1;
  });
}
