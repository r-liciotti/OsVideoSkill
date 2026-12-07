// Verifica della cartella di lavoro: rende il video di prova (prova/, un corso di una lezione con due scene senza voce,
// circa 4 secondi) e lo controlla. La lancia prepara.mjs come ultimo passo: la skill dice «pronta» solo se riesce.
// Uso: node strumenti/verifica.mjs
// Esce 0 con «Video di prova: ok (N s)» se: il render riesce; la durata del video (FFprobe) è quella della timeline
// ±0,1 s; il fotogramma a metà, in scala di grigi e senza i bordi (logo e piè di pagina), non è uniforme (deviazione
// standard della luminosità > 8). Altrimenti esce 1 con il motivo (riga «ERRORE: …»).
// Il corso di prova si copia ogni volta in .videocorsi/verifica-<pid>/ e si cancella dopo: non compare mai in corsi/.
import fs from 'node:fs';
import path from 'node:path';
import { renderVideo } from 'os-engine/render';
import { durataAudio } from 'os-engine/ffmpeg';
import { FUORI_DA_CLAUDE, RADICE, chromeCaduto, conBlocco, esci, ffmpeg, leggiJson } from './_comune.mjs';
import { attivaCartella } from './attiva.mjs';

export const SOGLIA_UNIFORME = 8;

// Deviazione standard della luminosità (0–255) del fotogramma al secondo `t`, nella parte centrale (60% × 60%).
export function contrastoFotogramma(video, t) {
  const larghezza = 192;
  const altezza = 108;
  const grezzo = ffmpeg(['-ss', t.toFixed(3), '-i', video, '-frames:v', '1', '-vf', `crop=iw*0.6:ih*0.6,scale=${larghezza}:${altezza},format=gray`, '-f', 'rawvideo', 'pipe:1']);
  if (grezzo.length < larghezza * altezza) throw new Error('fotogramma non leggibile');
  let somma = 0;
  let quadrati = 0;
  const n = larghezza * altezza;
  for (let i = 0; i < n; i++) {
    somma += grezzo[i];
    quadrati += grezzo[i] * grezzo[i];
  }
  const media = somma / n;
  return Math.sqrt(Math.max(0, quadrati / n - media * media));
}

async function verifica() {
  const inizio = Date.now();
  const origine = path.join(RADICE, 'prova');
  const corso = leggiJson(path.join(origine, 'corso.json'));
  const lezione = corso.capitoli[0].lezioni[0].id;
  const lavoro = path.join(RADICE, '.videocorsi', `verifica-${process.pid}`);
  // la copia ha la stessa profondità di corsi/<corso>/<lezione>: gli import delle scene (../../../../src/motore) valgono
  const dir = path.join(lavoro, lezione);
  // Ctrl+C o un errore: la copia temporanea non resta
  const pulisci = () => fs.rmSync(lavoro, { recursive: true, force: true });
  process.on('exit', pulisci);
  fs.cpSync(origine, lavoro, { recursive: true });

  const timeline = leggiJson(path.join(dir, 'timeline.json'));
  const secondi = timeline.totale / timeline.fps;
  // traccia del video: silenzio lungo quanto la timeline (il video di prova è senza voce)
  fs.mkdirSync(path.join(dir, 'public', 'audio'), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', secondi.toFixed(6), '-c:a', 'pcm_s16le', path.join(dir, 'public', timeline.audio)]);

  const uscita = path.join(dir, 'out', 'prova.mp4');
  fs.mkdirSync(path.dirname(uscita), { recursive: true });
  const rendi = (grafica) =>
    conBlocco(async (rilascia) => {
      attivaCartella(dir, { nome: 'prova' });
      return renderVideo({ ingresso: path.join(RADICE, 'src', 'index.ts'), composizione: 'Video', uscita, publicDir: path.join(dir, 'public'), ...(grafica ? { grafica } : null), suAvanzamento: rilascia });
    });
  // Chrome caduto appena partito (chromeCaduto in _comune.mjs): si riprova una volta col processore. Se riesce la
  // cartella di lavoro è pronta; la scheda grafica la sceglie poi ogni render.
  let conProcessore = false;
  try {
    try {
      await rendi();
    } catch (e) {
      if (!chromeCaduto(e)) throw e;
      console.error(`Chrome si è chiuso appena partito (${e.message.split('\n')[0]}): riprovo col processore`);
      conProcessore = true;
      await rendi('processore');
    }
  } catch (e) {
    // i dettagli (per esempio gli errori di compilazione) vanno nel log di prepara.mjs; il motivo è l'ultima riga
    console.error(e.stack ?? e.message);
    const primaRiga = e.message.split('\n')[0];
    esci(chromeCaduto(e)
      ? `il render del video di prova non è riuscito: Chrome si chiude appena parte (${primaRiga}). Di solito ${FUORI_DA_CLAUDE}`
      : `il render del video di prova non è riuscito: ${primaRiga}`);
  }
  if (!fs.existsSync(uscita)) esci('il render non ha prodotto il video di prova');

  let durata;
  try {
    durata = durataAudio(uscita);
  } catch {
    esci('la durata del video di prova non si legge');
  }
  if (Math.abs(durata - secondi) > 0.1) esci(`il video di prova dura ${durata.toFixed(2)} s invece di ${secondi.toFixed(2)} s`);

  const contrasto = contrastoFotogramma(uscita, secondi / 2);
  if (contrasto <= SOGLIA_UNIFORME) esci(`il video di prova è uno schermo uniforme (contrasto ${contrasto.toFixed(1)}): le slide non si disegnano`);

  console.log(`Video di prova: ok (${Math.max(1, Math.round((Date.now() - inizio) / 1000))} s${conProcessore ? ', col processore: qui la scheda grafica fa cadere Chrome' : ''})`);
}

await verifica();
