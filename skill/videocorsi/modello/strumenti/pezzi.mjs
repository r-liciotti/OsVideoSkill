// Pezzi del video e loro impronte, per la cache del render di os-engine (renderVideo con `pezzi` e `cache`).
// Un pezzo si rifà solo se la sua impronta è nuova, quindi l'impronta è prudente: nel dubbio cambia.
//  - comune a tutti i pezzi: codice (src/ tranne src/attivo/), package-lock.json, public/ del corso tranne la voce,
//    file di aiuto di scene/ (quelli che non sono <id>.tsx di una scena), piano e timeline senza l'elenco delle scene;
//    numero di scene (footer «07 / 21», creaScena(…, i, n));
//  - propria di ogni pezzo: posizione, piano, timeline e file .tsx delle scene che il pezzo può mostrare: ogni scena
//    la cui Sequence ([da, da + durata + TR)) tocca i fotogrammi del pezzo; la scena k+1 se l'uscita di una di queste
//    scene k ([da + durata, da + durata + TR), l'unico tratto dove conta `prossima = tipo(k+1)`) cade nel pezzo, e la
//    prima scena se vi cade l'uscita dell'apertura ([apertura, apertura + TR)); per prudenza, sempre la scena prima e
//    quella dopo della scena del pezzo. Con una scena più corta di TR la sua uscita cade nel pezzo prima, che dipende
//    così anche dalla scena due posti più in là. I file delle scene NON entrano nel comune, altrimenti ogni ritocco
//    rifarebbe tutto. Apertura e chiusura non sono scene: il loro codice è in src/, quindi nel comune.
// src/attivo/ è rigenerato da attiva.mjs a ogni render; la voce (timeline.audio) non si vede nel video. Non contano
// i file di sistema (.DS_Store, Thumbs.db, ._*) né, in public/, le cartelle che il motore crea accanto ai video.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const VERSIONE = 1;

// File che il sistema operativo lascia nelle cartelle (Finder, Esplora risorse): non cambiano i pixel.
const SPAZZATURA = (nome) => nome === '.DS_Store' || nome === 'Thumbs.db' || nome.startsWith('._');
// Cartelle che os-engine crea in public/ accanto ai video (fotogrammi estratti, anche temporanei, e il loro blocco):
// derivano dal video, che è già nell'impronta. Stessa espressione di os-engine/render/compila.mjs.
const FOTOGRAMMI_MOTORE = /\.frames(-alfa)?(\.parziale-\d+-\d+|\.blocco)?$/;

// Durata della transizione tra scene, in fotogrammi: deve essere uguale a `TR` in src/Video.tsx (lo controlla un test).
// I giunti tra i pezzi stanno DOPO la transizione (da + TR): a ogni pezzo l'encoder riparte con un fotogramma chiave
// e, con il bitrate basso, i fotogrammi subito dopo vengono sacrificati. Se il giunto cadesse dentro la transizione
// (movimento su tutto lo schermo) il testo risulterebbe a blocchi.
export const TR = 22;

// Tutti i file sotto `cartella` (percorsi relativi con "/"), in ordine stabile. Cartella assente: nessun file.
function elencaFile(cartella, escludi = () => false) {
  const trovati = [];
  const visita = (assoluta, relativa) => {
    if (!fs.existsSync(assoluta)) return;
    for (const voce of fs.readdirSync(assoluta, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const rel = relativa ? `${relativa}/${voce.name}` : voce.name;
      if (escludi(rel, voce)) continue;
      if (voce.isDirectory()) visita(path.join(assoluta, voce.name), rel);
      else if (voce.isFile() && !SPAZZATURA(voce.name)) trovati.push(rel);
    }
  };
  visita(cartella, '');
  return trovati;
}

// Aggiunge all'hash il contenuto di un file letto a blocchi da 1 MB: un file grande (la traccia audio di un'ora, circa
// 690 MB, o il video dell'avatar) non si carica mai intero in memoria.
const BLOCCO = 1024 * 1024;
export function aggiungiFile(h, file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.allocUnsafe(BLOCCO);
    let letti;
    while ((letti = fs.readSync(fd, buf, 0, BLOCCO, null)) > 0) h.update(buf.subarray(0, letti));
  } finally {
    fs.closeSync(fd);
  }
  return h;
}

// Impronta di un gruppo di file: percorso relativo + contenuto, in ordine ordinato.
export function hashFile(cartella, file) {
  const h = createHash('sha256');
  for (const rel of [...file].sort()) {
    h.update(`${rel}\0`);
    aggiungiFile(h, path.join(cartella, rel));
    h.update('\0');
  }
  return h.digest('hex');
}

const hashCartella = (cartella, escludi) => hashFile(cartella, elencaFile(cartella, escludi));

export function pezziCorso({ radice, dir, piano, timeline }) {
  const sceneT = timeline.scene;
  const idScena = new Set(piano.scene.map((s) => `${s.id}.tsx`));
  const audio = timeline.audio ? String(timeline.audio).split(path.sep).join('/') : null;
  const lock = path.join(radice, 'package-lock.json');

  const { scene: _p, ...pianoSenzaScene } = piano;
  const { scene: _t, ...timelineSenzaScene } = timeline;
  const comune = {
    src: hashCartella(path.join(radice, 'src'), (rel) => rel === 'attivo' || rel.startsWith('attivo/')),
    lock: fs.existsSync(lock) ? createHash('sha256').update(fs.readFileSync(lock)).digest('hex') : null,
    public: hashCartella(path.join(dir, 'public'), (rel, voce) => rel === audio || (voce.isDirectory() && FOTOGRAMMI_MOTORE.test(voce.name))),
    aiuto: hashCartella(path.join(dir, 'scene'), (rel) => idScena.has(rel)),
    piano: pianoSenzaScene,
    timeline: timelineSenzaScene,
    numeroScene: sceneT.length,
  };

  const fileScena = (id) => {
    const file = path.join(dir, 'scene', `${id}.tsx`);
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  };
  // Scene che il pezzo [da, a) della scena `centro` (-1: apertura, n: chiusura) può mostrare, con la loro posizione k.
  const vicine = (centro, da, a) => {
    const scelte = new Set([centro - 1, centro, centro + 1]);
    const tocca = (inizio, fine) => inizio < a && fine > da;
    // uscita dell'apertura (dentro la sua Sequence [0, apertura + TR)): dipende dal tipo della prima scena
    if (tocca(timeline.apertura, timeline.apertura + TR)) scelte.add(0);
    sceneT.forEach((s, k) => {
      if (tocca(s.da, s.da + s.durata + TR)) scelte.add(k);
      // uscita della scena k: dipende dal tipo della scena k+1
      if (tocca(s.da + s.durata, s.da + s.durata + TR)) scelte.add(k + 1);
    });
    return [...scelte]
      .filter((k) => k >= 0 && k < sceneT.length)
      .sort((x, y) => x - y)
      .map((k) => ({ k, piano: piano.scene[k], timeline: sceneT[k], file: fileScena(sceneT[k].id) }));
  };
  const impronta = (centro, da, a) =>
    createHash('sha256').update(JSON.stringify({ v: VERSIONE, comune, vicine: vicine(centro, da, a) })).digest('hex');

  const n = sceneT.length;
  const fineScene = n ? sceneT.at(-1).da + sceneT.at(-1).durata : timeline.apertura;
  // estremi dei pezzi: n + 2 pezzi, quindi n + 3 giunti; con `sposta` i giunti stanno dopo la transizione
  const giunti = (sposta) => {
    if (!n) return [0, timeline.apertura, timeline.totale];
    return [0, ...sceneT.map((s) => s.da + sposta), fineScene + sposta, timeline.totale];
  };
  const valido = (g) => g.every((x, i) => i === 0 || x > g[i - 1]);
  let g = giunti(n ? TR : 0);
  if (!valido(g)) g = giunti(0);
  if (!n) g = giunti(0);
  const nomi = ['apertura', ...sceneT.map((s) => s.id), 'chiusura'];
  return nomi.map((nome, i) => ({ nome, da: g[i], a: g[i + 1], impronta: impronta(i - 1, g[i], g[i + 1]) }));
}
