// Monta la traccia voce e calcola i tempi del video (timeline.json).
// Uso: node monta-audio.mjs <slug> [--prova | --senza-voce]
//   normale: usa gli audio scaricati da HeyGen (audio/Sxx.mp3 + audio/heygen.json)
//   --prova: nessuna chiamata a HeyGen, silenzio della durata stimata (140 parole/min) per provare slide e tempi
//            in attesa della voce: il render finale resta bloccato
//   --senza-voce: come --prova, ma il video è senza voce per scelta e si può consegnare (timeline.senzaVoce)
// Ogni scena = [pausa prima][voce][pausa dopo], arrotondata a frame interi. Le pause si fanno con silenzio,
// mai stirando l'audio. Prima della prima scena c'è la sigla, dopo l'ultima la chiusura, entrambe in silenzio.
// Produce:
//   audio/voce-sola.wav          la sola voce (48 kHz mono)
//   public/audio/voce-heygen.mp3 la sola voce, da caricare su HeyGen per l'avatar (parte dal frame 0)
//   timeline.json                tempi di ogni scena e di ogni parola in frame
//   public/audio/voce.wav        traccia del video: voce con musica ed effetti di suoni.json (suoni.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { montaSuoni } from './suoni.mjs';
import { FPS, PAROLE_AL_MINUTO, PAUSA_DOPO, PAUSA_PRIMA, cartellaLezione, esci, ffmpeg, leggiJson, norm, paroleCopione, pauseCopione, scriviJson, stimaTempiParole, allineaTempiParole, datiRegistro } from './_comune.mjs';

const TR = 22; // frame della transizione (src/Video.tsx): una scena non può durare meno
const slug = process.argv[2];
const prova = process.argv.includes('--prova');
const senzaVoce = process.argv.includes('--senza-voce');
if (prova && senzaVoce) esci('--prova e --senza-voce non vanno insieme: --prova aspetta la voce, --senza-voce è un video senza voce');
const silenziosa = prova || senzaVoce;
const dir = cartellaLezione(slug);
const piano = leggiJson(path.join(dir, 'piano.json'));
const heygen = silenziosa ? {} : leggiJson(path.join(dir, 'audio', 'heygen.json'));
const tmp = path.join(dir, 'audio', 'tmp');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.mkdirSync(path.join(dir, 'public', 'audio'), { recursive: true });

const silenzio = (file, frame) => ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', (frame / FPS).toFixed(6), '-c:a', 'pcm_s16le', file]);

const apertura = Math.round((piano.apertura ?? 3) * FPS);
const chiusura = Math.round((piano.chiusura ?? 3) * FPS);
const pezzi = [];
const scene = [];
let t = apertura;

pezzi.push(path.join(tmp, '000-apertura.wav'));
silenzio(pezzi[0], apertura);

for (const s of piano.scene) {
  const prima = s.pausaPrima ?? PAUSA_PRIMA;
  const dopo = s.pausaDopo ?? PAUSA_DOPO;
  let voce;
  let chiavi = [];
  let tempi = [];
  let tempiParole = false;
  const h = heygen[s.id];
  if (silenziosa) {
    voce = (paroleCopione(s.testo).length / PAROLE_AL_MINUTO) * 60 + pauseCopione(s.testo);
  } else {
    if (!h?.file || !fs.existsSync(path.join(dir, 'audio', h.file))) esci(`${s.id}: audio non scaricato (lancia prima scarica-audio.mjs)`);
    voce = h.durataReale ?? h.duration;
    tempi = h.tempi ?? [];
    chiavi = h.chiavi ?? [];
    tempiParole = !!h.tempiParole;
  }
  const voceDa = Math.round(prima * FPS);
  const voceFine = voceDa + Math.round(voce * FPS);
  const durata = Math.max(TR + 10, Math.ceil((prima + voce + dopo) * FPS));

  // parole: con l'elenco completo di HeyGen (tempi) ogni parola ha il suo tempo reale; senza, stima proporzionale
  // e i tempi reali delle sole parole chiave (chiavi, formato vecchio) sostituiscono la stima
  let stimate;
  let abbinate = null;
  if (tempi.length) {
    ({ parole: stimate, abbinate } = allineaTempiParole(s.testo, tempi, voce));
    const quota = abbinate / stimate.length;
    if (quota < 0.8) console.log(`AVVISO: ${s.id}: solo ${abbinate}/${stimate.length} parole del copione trovate nei tempi HeyGen (le altre sono interpolate). Il testo inviato era identico al piano?`);
    chiavi = [];
  } else stimate = stimaTempiParole(s.testo, voce);
  const perParola = new Map();
  for (const [p, start] of chiavi) {
    const k = norm(p);
    if (!perParola.has(k)) perParola.set(k, []);
    perParola.get(k).push(start);
  }
  const usate = new Map();
  const parole = stimate.map(({ parola, start }) => {
    const reali = perParola.get(parola);
    const i = usate.get(parola) ?? 0;
    usate.set(parola, i + 1);
    const sec = reali && reali[i] !== undefined ? reali[i] : start;
    return [parola, voceDa + Math.round(sec * FPS)];
  });

  const file = path.join(tmp, `${s.id}.wav`);
  if (silenziosa) silenzio(file, durata);
  else ffmpeg(['-i', path.join(dir, 'audio', h.file), '-af', `adelay=${Math.round(prima * 1000)}:all=1,apad`, '-t', (durata / FPS).toFixed(6), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', file]);
  pezzi.push(file);

  scene.push({ id: s.id, da: t, durata, voceDa, voceFine, parole, stimato: abbinate === null && (!tempiParole || chiavi.length === 0), abbinate });
  t += durata;
}

const fine = path.join(tmp, '999-chiusura.wav');
silenzio(fine, chiusura);
pezzi.push(fine);
const totale = t + chiusura;

const lista = path.join(tmp, 'lista.txt');
fs.writeFileSync(lista, pezzi.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
const voceSola = path.join(dir, 'audio', 'voce-sola.wav');
ffmpeg(['-f', 'concat', '-safe', '0', '-i', lista, '-c:a', 'pcm_s16le', voceSola]);
ffmpeg(['-i', voceSola, '-c:a', 'libmp3lame', '-b:a', '128k', path.join(dir, 'public', 'audio', 'voce-heygen.mp3')]);
fs.rmSync(tmp, { recursive: true, force: true });

// il video avatar vale solo per la traccia su cui è stato generato: se la durata cambia va rifatto
const fileTimeline = path.join(dir, 'timeline.json');
const prec = fs.existsSync(fileTimeline) ? leggiJson(fileTimeline) : null;
let avatarVideo = prec?.avatarVideo ?? null;
if (avatarVideo && prec.totale !== totale) {
  console.log(`AVVISO: la traccia voce è cambiata (${prec.totale} → ${totale} frame): il video avatar ${avatarVideo} non è più sincronizzato e viene scollegato.`);
  avatarVideo = null;
}

scriviJson(fileTimeline, {
  fps: FPS,
  prova,
  senzaVoce,
  totale,
  apertura,
  chiusura,
  audio: 'audio/voce.wav',
  avatarVideo,
  avatarTrasparente: avatarVideo ? !!prec?.avatarTrasparente : false,
  scene,
});

// traccia del video: voce con musica ed effetti (suoni.json); senza suoni è la voce sola
try {
  montaSuoni(dir);
} catch (e) {
  esci(e.message);
}

Object.assign(datiRegistro, { prova, senzaVoce, scene: scene.length, videoSec: Math.round(totale / FPS), avatar: !!avatarVideo });
const mmss = (f) => `${Math.floor(f / FPS / 60)}:${String(Math.round((f / FPS) % 60)).padStart(2, '0')}`;
console.log(`${senzaVoce ? 'SENZA VOCE (tempi stimati)' : prova ? 'PROVA (silenzio stimato)' : 'Voce HeyGen'}: ${scene.length} scene, durata ${mmss(totale)} (${totale} frame)`);
for (const s of scene) console.log(`  ${s.id}  da ${String(s.da).padStart(6)}  durata ${String(s.durata).padStart(5)}  voce ${s.voceDa}–${s.voceFine}${s.abbinate !== null ? `  parole reali ${s.abbinate}/${s.parole.length}` : s.stimato ? '  (parole stimate)' : '  (solo parole chiave reali)'}`);
