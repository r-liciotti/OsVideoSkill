// Render del video finale in locale (o in bozza a metà risoluzione) e anteprima nel browser, con os-engine.
// Uso: node render.mjs <corso>/<lezione> [--bozza] [--senza-avatar] [--senza-cache] [--senza-musica]
//      node render.mjs <corso> --tutte [opzioni come sopra] → una lezione alla volta, nell'ordine di corso.json
//      node render.mjs <corso>/<lezione> --studio  → anteprima della lezione nel browser (si chiude con Ctrl+C)
// Il video si rende a pezzi (apertura, una per scena, chiusura) con una cache in
// corsi/<corso>/<lezione>/out/<lezione>[-bozza].pezzi:
// un pezzo con la stessa impronta (vedi pezzi.mjs) non si rifà. --senza-cache rende tutto da capo, senza cache.
// Rifiuta il render finale se mancano scene o, con avatar scelto, il video avatar.
// Prima di ogni render rifà la traccia (suoni.mjs: voce, musica, effetti). --senza-musica: versione senza musica in
// <lezione>[-bozza]-senza-musica.mp4, con la stessa cache dei pezzi del video normale (cambia solo l'audio).
// Con --tutte una lezione già resa si rifà solo nei pezzi cambiati: con la cache, i pezzi uguali si riusano.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { avviaAnteprima } from 'os-engine/anteprima';
import { renderVideo } from 'os-engine/render';
import { RADICE, cartellaLezione, conBlocco, esci, datiRegistro, leggiId, lezioniCorso } from './_comune.mjs';
import { attiva } from './attiva.mjs';
import { pezziCorso } from './pezzi.mjs';
import { improntaTraccia, montaSuoni } from './suoni.mjs';

const args = process.argv.slice(2);
const slug = args[0];

// tutte le lezioni del corso, una alla volta (ognuna in un processo suo: blocco, traccia e registro come da sola)
if (args.includes('--tutte')) {
  if (String(slug).includes('/')) esci('--tutte vuole il nome del corso, senza lezione');
  const lezioni = lezioniCorso(slug);
  const opzioni = args.slice(1).filter((a) => a !== '--tutte');
  for (const [i, l] of lezioni.entries()) {
    console.log(`Lezione ${i + 1} di ${lezioni.length}: ${l.id}`);
    const r = spawnSync(process.execPath, [process.argv[1], l.id, ...opzioni], { stdio: 'inherit' });
    if (r.status !== 0) esci(`render della lezione ${l.id} non riuscito: le lezioni dopo non sono state rese`);
  }
  Object.assign(datiRegistro, { lezioni: lezioni.length });
  process.exit(0);
}
const { lezione } = leggiId(slug);
const bozza = args.includes('--bozza');
const senzaCache = args.includes('--senza-cache');
const senzaMusica = args.includes('--senza-musica');
const INGRESSO = path.join(RADICE, 'src', 'index.ts');

if (args.includes('--studio')) {
  // la pagina dell'anteprima si compila da src/attivo: attiva + compilazione dentro il blocco, poi il blocco si rilascia
  // Ctrl+C durante la compilazione: senza un gestore Node esce senza l'evento 'exit' e il blocco resterebbe per 5 minuti;
  // process.exit lo emette e conBlocco rilascia.
  const esciDurante = { SIGINT: () => process.exit(130), SIGTERM: () => process.exit(143) };
  for (const [s, g] of Object.entries(esciDurante)) process.once(s, g);
  let anteprima;
  try {
    anteprima = await conBlocco(async () => {
      const { dir } = attiva(slug);
      return avviaAnteprima({ ingresso: INGRESSO, composizione: 'Video', publicDir: path.join(dir, 'public') });
    });
  } catch (e) {
    esci(`anteprima non avviata: ${e.message}`);
  }
  for (const [s, g] of Object.entries(esciDurante)) process.off(s, g);
  console.log(`Anteprima del corso ${slug}: ${anteprima.url}`);
  console.log('Aprire l\'indirizzo nel browser. Ctrl+C per chiudere.');
  await new Promise((r) => {
    process.once('SIGINT', r);
    process.once('SIGTERM', r);
  });
  await anteprima.chiudi();
  process.exit(0);
}

// Avanzamento su stderr: su un terminale una riga che si aggiorna, altrimenti una riga ogni 5%.
let ultimoPasso = -1;
const stampaAvanzamento = (a) => {
  const restante = a.restanteS == null ? '' : ` · mancano ~${Math.ceil(a.restanteS / 60)} min`;
  const testo = `Render ${a.fatti}/${a.totale} fotogrammi (${a.percentuale}%)${restante}`;
  if (process.stderr.isTTY) process.stderr.write(`\r${testo}   `);
  else {
    const passo = Math.floor(a.percentuale / 5);
    if (passo === ultimoPasso) return;
    ultimoPasso = passo;
    process.stderr.write(`${testo}\n`);
  }
};

// traccia del video sempre aggiornata a suoni.json (pochi secondi; i pezzi non dipendono dall'audio)
try {
  montaSuoni(cartellaLezione(slug), { senzaMusica });
} catch (e) {
  esci(e.message);
}
const traccia = improntaTraccia(cartellaLezione(slug));

let file;
let esito;
try {
  // il blocco copre attiva + compilazione: renderVideo chiama suAvanzamento la prima volta a pagina già compilata
  // e caricata, e lì il blocco si rilascia (gli agenti possono controllare le loro scene durante il render)
  esito = await conBlocco(async (rilascia) => {
    const { dir, piano, timeline, presenti } = attiva(slug);
    if (!bozza) {
      const mancanti = piano.scene.length - presenti.length;
      if (mancanti) esci(`${mancanti} scene non ancora create: per un render di prova usa --bozza`);
      if (piano.avatar && !timeline.avatarVideo && !args.includes('--senza-avatar')) esci('manca il video avatar: scaricalo con scarica-avatar.mjs, oppure usa --senza-avatar');
      if (timeline.prova) esci(`la traccia è quella di prova (silenzio): genera la voce con HeyGen, oppure, per un video senza voce, rilancia monta-audio.mjs ${slug} --senza-voce`);
    }
    fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
    const base = path.join(dir, 'out', `${lezione}${bozza ? '-bozza' : ''}`);
    file = `${base}${senzaMusica ? '-senza-musica' : ''}.mp4`;
    // una cartella di cache per bozza e finale (risoluzioni diverse); la versione senza musica usa quella del video normale
    const cache = `${base}.pezzi`;
    return renderVideo({
      ingresso: INGRESSO,
      composizione: 'Video',
      uscita: file,
      publicDir: path.join(dir, 'public'),
      ...(bozza ? { scala: 0.5 } : {}),
      ...(senzaCache ? {} : { pezzi: pezziCorso({ radice: RADICE, dir, piano, timeline }), cache }),
      suAvanzamento: (a) => {
        rilascia();
        stampaAvanzamento(a);
      },
    });
  });
} catch (e) {
  if (process.stderr.isTTY) process.stderr.write('\n');
  esci(`render non riuscito: ${e.message}`);
}
if (process.stderr.isTTY) process.stderr.write('\n');
// il motore legge la traccia solo alla fine: se un altro render l'ha riscritta, l'audio del video è quello sbagliato
if (improntaTraccia(cartellaLezione(slug)) !== traccia) {
  fs.rmSync(file, { force: true });
  esci('un altro render dello stesso corso ha cambiato la traccia audio durante questo render: video scartato. Rilancia, un render alla volta');
}
Object.assign(datiRegistro, { file: path.relative(RADICE, file), mb: Math.round(fs.statSync(file).size / 1e5) / 10, bozza, fotogrammi: esito.fotogrammi, secRender: Math.round(esito.secondi) });
// grafica usata dal motore (os-engine ≥ 0.4.0): gradino (dedicata, integrata, processore; «predefinita» su Mac), nome WebGL,
// tipo (scheda o processore) e se una scheda si è fermata a metà render
if (esito.grafica) Object.assign(datiRegistro, { grafica: esito.grafica.gradino, graficaNome: esito.grafica.nome, graficaTipo: esito.grafica.tipo, graficaCambiata: Boolean(esito.grafica.cambiata) });
// esito.pezzi c'è solo se il motore ha reso a pezzi (con --senza-cache, o con un motore vecchio, non c'è)
// i conteggi possono arrivare come numero o come elenco di pezzi
const quanti = (v) => (Array.isArray(v) ? v.length : Number(v));
const notaPezzi = esito.pezzi ? `, pezzi riusati ${quanti(esito.pezzi.riusati)}/${quanti(esito.pezzi.riusati) + quanti(esito.pezzi.rifatti)}` : '';
console.log(`Video pronto: ${path.relative(RADICE, file)} (${esito.fotogrammi} fotogrammi in ${Math.round(esito.secondi)} s${notaPezzi})`);
