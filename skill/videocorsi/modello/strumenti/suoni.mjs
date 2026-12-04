// Musica di sottofondo ed effetti sonori del corso (piani/2026-12-02-musica-effetti-design.md).
// Voce, musica ed effetti si mescolano con FFmpeg in un'unica traccia, public/audio/voce.wav: lo stesso file che il
// video suona già (timeline.audio), così la cache dei pezzi non cambia. I file di partenza stanno in corsi/<slug>/audio/.
// Effetti e brani vengono da os-engine (os-engine/suoni): l'elenco con licenza e indirizzo sta nel motore, i file si
// scaricano con `npx os-engine-strumenti`. Non serve nient'altro (niente video-shotcraft).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { elencoSuoni, percorsoSuono } from 'os-engine/suoni';
import { durataAudio, ffmpeg, norm } from './_comune.mjs';
import { aggiungiFile } from './pezzi.mjs';

// Volumi (0–1) e dissolvenze (secondi) del mix: valori di partenza, da tarare ascoltando.
export const VOLUMI = { musicaSottoVoce: 0.12, musicaPiena: 0.35, effetto: 0.5, limite: 0.95 };
export const DISSOLVENZE = { entrata: 1, uscita: 2, rampa: 1, incrocio: 2 };

// Id di un suono di os-engine (sfx/<categoria>/<nome>, bgm/<nome>, musica/<id>) da quello scritto in un suoni.json di prima:
//   sfx/<c>/<f>.mp3 → sfx/<c>/<f>    bgm/<f>.mp3 → bgm/<f>    libreria:<id> → musica/<id>    shotcraft:<nome> → bgm/<nome>
// Un id nuovo resta com'è. Va applicato a ogni suono letto da suoni.json: i corsi già fatti continuano a funzionare.
export function idSuono(vecchio) {
  if (vecchio.startsWith('libreria:')) return `musica/${vecchio.slice('libreria:'.length)}`;
  if (vecchio.startsWith('shotcraft:')) return `bgm/${vecchio.slice('shotcraft:'.length)}`;
  if (/^(sfx|bgm)\/.+\.mp3$/.test(vecchio)) return vecchio.slice(0, -'.mp3'.length);
  return vecchio;
}

// 'libreria' e 'shotcraft' sono le fonti dei corsi fatti prima di os-engine/suoni: restano valide.
const FONTI = ['utente', 'os-engine', 'libreria', 'shotcraft', 'mixkit'];

// corsi/<slug>/suoni.json → { musica, effetti }. Senza il file: niente musica e niente effetti.
//   musica:  null | { fonte: utente|os-engine|mixkit (o le vecchie libreria|shotcraft), file (relativo al corso), titolo, autore?, licenza, url? }
//   effetti: [{ scena (id, 'apertura' o 'chiusura'), parola? + occorrenza? | frame? (relativo alla scena),
//              file (id di un effetto di os-engine, es. sfx/transition/whoosh-fast; i vecchi .mp3 valgono ancora), volume?, nota }]
export function leggiSuoni(dir) {
  const file = path.join(dir, 'suoni.json');
  if (!fs.existsSync(file)) return { musica: null, effetti: [] };
  let dati;
  try {
    dati = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`suoni.json non leggibile: ${e.message}`);
  }
  const musica = dati.musica ?? null;
  if (musica !== null) {
    if (!FONTI.includes(musica.fonte)) throw new Error(`suoni.json: fonte della musica "${musica.fonte}" non valida (ammesse: ${FONTI.join(', ')})`);
    for (const campo of ['file', 'titolo', 'licenza']) if (typeof musica[campo] !== 'string' || !musica[campo]) throw new Error(`suoni.json: alla musica manca "${campo}"`);
  }
  const effetti = dati.effetti ?? [];
  if (!Array.isArray(effetti)) throw new Error('suoni.json: "effetti" deve essere un elenco');
  effetti.forEach((e, i) => {
    for (const campo of ['scena', 'file', 'nota']) if (typeof e?.[campo] !== 'string' || !e[campo]) throw new Error(`suoni.json: all'effetto ${i + 1} manca "${campo}"`);
  });
  return { musica, effetti };
}

// Effetti di suoni.json → [{ file, frame (globale), volume }], con i tempi delle parole di timeline.json:
// se la voce cambia, gli effetti la seguono.
export function risolviEffetti(effetti, timeline) {
  return effetti.map((e) => {
    const conParola = e.parola !== undefined;
    const conFrame = e.frame !== undefined;
    if (conParola === conFrame) throw new Error(`effetto in ${e.scena}: serve una sola tra "parola" e "frame"`);
    let inizio;
    let durata;
    let scena = null;
    if (e.scena === 'apertura') [inizio, durata] = [0, timeline.apertura];
    else if (e.scena === 'chiusura') [inizio, durata] = [timeline.totale - timeline.chiusura, timeline.chiusura];
    else {
      scena = timeline.scene.find((s) => s.id === e.scena);
      if (!scena) throw new Error(`effetto: la scena ${e.scena} non c'è nella timeline`);
      [inizio, durata] = [scena.da, scena.durata];
    }
    let frame;
    if (conParola) {
      if (!scena) throw new Error(`effetto in ${e.scena}: "parola" vale solo per le scene, non per apertura e chiusura`);
      const cercata = norm(e.parola);
      const occorrenza = e.occorrenza ?? 1;
      const trovate = scena.parole.filter(([p]) => p === cercata);
      if (trovate.length < occorrenza) throw new Error(`effetto in ${e.scena}: la parola "${e.parola}" non c'è${occorrenza > 1 ? ` ${occorrenza} volte` : ''} nel copione della scena`);
      frame = inizio + trovate[occorrenza - 1][1];
    } else {
      if (!Number.isInteger(e.frame) || e.frame < 0 || e.frame >= durata) throw new Error(`effetto in ${e.scena}: frame ${e.frame} fuori dalla scena (0–${durata - 1})`);
      frame = inizio + e.frame;
    }
    return { file: idSuono(e.file), frame, volume: e.volume ?? VOLUMI.effetto };
  });
}

const sec = (n) => Number(n.toFixed(6));

// Volume della musica nel tempo (espressione di FFmpeg in t, secondi). Senza voce: piena per tutto il video.
// Con la voce: piena nella sigla e nella chiusura, bassa sotto il parlato, con un passaggio graduale tra le due.
function volumeMusica(timeline) {
  const { musicaPiena: P, musicaSottoVoce: B } = VOLUMI;
  if (timeline.senzaVoce) return String(P);
  const r = DISSOLVENZE.rampa;
  const A = sec(timeline.apertura / timeline.fps);
  const C = sec((timeline.totale - timeline.chiusura) / timeline.fps);
  return `if(lt(t,${A}),${P},if(lt(t,${A + r}),${P}+(${B - P})*(t-${A})/${r},if(lt(t,${C - r}),${B},if(lt(t,${C}),${B}+(${P - B})*(t-${C - r})/${r},${P}))))`;
}

// Crediti per la consegna: brano ed effetti usati, con licenza e indirizzo (qui sì: non è il registro).
function scriviCrediti(dir, musica, usati, nomeFile) {
  const righe = ['# Crediti audio', '', '## Musica', ''];
  if (musica) righe.push(`- ${[musica.titolo, musica.autore, musica.licenza, musica.url].filter(Boolean).join(' — ')}`);
  else righe.push('- nessuna');
  righe.push('', '## Effetti sonori', '');
  if (usati.length) for (const [file, voce] of usati) righe.push(`- ${voce.titolo} (\`${file}\`) — ${voce.licenza} — ${voce.url}`);
  else righe.push('- nessuno');
  fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'out', nomeFile), `${righe.join('\n')}\n`);
}

// Secondi di silenzio in testa al brano (sotto -40 dB), meno un piccolo margine per non tagliare l'attacco.
// Molti brani partono dopo qualche secondo di silenzio: senza toglierlo la sigla (3 s) resterebbe muta.
export function silenzioIniziale(file) {
  const righe = String(ffmpeg(['-t', '30', '-i', file, '-af', 'silencedetect=n=-40dB:d=0.1,ametadata=mode=print:file=-', '-f', 'null', '-']));
  const inizio = righe.match(/lavfi\.silence_start=(-?[\d.]+)/);
  const fine = righe.match(/lavfi\.silence_end=([\d.]+)/);
  if (!inizio || !fine || Number(inizio[1]) > 0.05) return 0;
  return Math.max(0, sec(Number(fine[1]) - 0.1));
}

// Mescola voce (audio/voce-sola.wav), musica ed effetti di suoni.json in public/audio/voce.wav, lungo quanto il video.
// Si può rilanciare quante volte si vuole: parte sempre dalla voce sola. senzaMusica: versione senza musica (su richiesta).
// cartella: cartella degli strumenti di os-engine da cui leggere i suoni (di norma quella predefinita, o OS_ENGINE_STRUMENTI).
export function montaSuoni(dir, { cartella, senzaMusica = false } = {}) {
  const fileTimeline = path.join(dir, 'timeline.json');
  if (!fs.existsSync(fileTimeline)) throw new Error('manca timeline.json: lancia prima monta-audio.mjs');
  const timeline = JSON.parse(fs.readFileSync(fileTimeline, 'utf8'));
  const durata = sec(timeline.totale / timeline.fps);
  const voceSola = path.join(dir, 'audio', 'voce-sola.wav');
  const uscita = path.join(dir, 'public', 'audio', 'voce.wav');
  if (!fs.existsSync(voceSola)) {
    // corso montato prima di questa versione: public/audio/voce.wav è ancora la voce pura
    if (!fs.existsSync(uscita)) throw new Error('manca la voce: lancia prima monta-audio.mjs');
    fs.mkdirSync(path.dirname(voceSola), { recursive: true });
    fs.copyFileSync(uscita, voceSola);
    console.log('AVVISO: corso montato con una versione precedente: public/audio/voce.wav copiata in audio/voce-sola.wav');
  }

  const suoni = leggiSuoni(dir);
  const musica = senzaMusica ? null : suoni.musica;
  const effetti = risolviEffetti(suoni.effetti, timeline);
  // effetto → file scaricato da os-engine; un id sconosciuto o un file non ancora scaricato fermano il mix con un errore chiaro
  const voci = new Map(elencoSuoni().map((v) => [v.id, v]));
  const fileEffetti = effetti.map((e) => {
    const voce = voci.get(e.file);
    if (!voce) throw new Error(`effetto sconosciuto: ${e.file} (gli effetti sono quelli di os-engine: sfx/<categoria>/<nome>)`);
    if (voce.tipo !== 'effetto') throw new Error(`${e.file} non è un effetto ma un brano: la musica si sceglie con musica.mjs`);
    return percorsoSuono(e.file, cartella);
  });

  const stereo = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
  const ingressi = ['-i', voceSola];
  // la voce è mono: si copia uguale sui due canali (aformat stereo la abbasserebbe di 3 dB)
  const filtri = [`[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono,pan=stereo|c0=c0|c1=c0[voce]`];
  const tracce = ['[voce]'];
  let n = 1;

  if (musica) {
    const file = path.join(dir, musica.file);
    if (!fs.existsSync(file)) throw new Error(`manca il file della musica: ${musica.file}`);
    const testa = silenzioIniziale(file);
    const brano = durataAudio(file) - testa;
    const x = DISSOLVENZE.incrocio;
    if (brano < durata && brano <= x * 2) throw new Error(`brano troppo corto per ripeterlo (${brano.toFixed(1)} s)`);
    // copie del brano, legate con una dissolvenza incrociata, finché coprono il video
    const copie = brano >= durata ? 1 : 1 + Math.ceil((durata - brano) / (brano - x));
    const pezzi = [];
    for (let k = 0; k < copie; k++) {
      ingressi.push('-i', file);
      const taglio = testa > 0 ? `atrim=start=${testa},asetpts=PTS-STARTPTS,` : '';
      filtri.push(`[${n}:a]${taglio}${stereo}[m${k}]`);
      pezzi.push(`[m${k}]`);
      n++;
    }
    let catena = pezzi[0];
    for (let k = 1; k < copie; k++) {
      filtri.push(`${catena}${pezzi[k]}acrossfade=d=${x}[mx${k}]`);
      catena = `[mx${k}]`;
    }
    filtri.push(`${catena}atrim=end=${durata},volume=eval=frame:volume='${volumeMusica(timeline)}',afade=t=in:d=${DISSOLVENZE.entrata},afade=t=out:st=${sec(durata - DISSOLVENZE.uscita)}:d=${DISSOLVENZE.uscita}[musica]`);
    tracce.push('[musica]');
  }

  effetti.forEach((e, k) => {
    ingressi.push('-i', fileEffetti[k]);
    filtri.push(`[${n}:a]${stereo},volume=${e.volume},adelay=${Math.round((e.frame / timeline.fps) * 1000)}:all=1[e${k}]`);
    tracce.push(`[e${k}]`);
    n++;
  });

  const unione = tracce.length > 1 ? `${tracce.join('')}amix=inputs=${tracce.length}:normalize=0:duration=first` : '[voce]anull';
  filtri.push(`${unione},alimiter=limit=${VOLUMI.limite}:level=0:latency=1,apad,atrim=end=${durata}[uscita]`);

  fs.mkdirSync(path.dirname(uscita), { recursive: true });
  const provvisorio = `${uscita}.parziale.wav`;
  ffmpeg([...ingressi, '-filter_complex', filtri.join(';'), '-map', '[uscita]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', provvisorio]);
  fs.renameSync(provvisorio, uscita);

  const usati = [...new Set(effetti.map((e) => e.file))].map((f) => [f, voci.get(f)]);
  // la versione senza musica ha i suoi crediti: quelli del video normale non si toccano
  scriviCrediti(dir, musica, usati, senzaMusica ? 'crediti-audio-senza-musica.md' : 'crediti-audio.md');
  return { musica: musica?.fonte ?? null, effetti: effetti.length, secondi: Math.round(durata) };
}

// Impronta della traccia del video: render.mjs la confronta prima e dopo il render, così un altro render dello stesso
// corso che riscrive public/audio/voce.wav nel frattempo (es. --senza-musica lanciato insieme) non passa in silenzio.
export function improntaTraccia(dir) {
  const file = path.join(dir, 'public', 'audio', 'voce.wav');
  return fs.existsSync(file) ? aggiungiFile(createHash('sha256'), file).digest('hex') : null;
}
