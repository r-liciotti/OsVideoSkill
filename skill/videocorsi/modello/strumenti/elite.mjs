// Elite (LMS del cliente): elenco degli istruttori, copertina del corso e creazione del corso in bozza, con capitoli e
// lezioni che incorporano i video già caricati su Vimeo (vedi vimeo.mjs).
// I testi del corso (titolo, descrizione, introduzione, istruttore, categoria, tag, copertina) si leggono da
// corsi/<corso>/testi-elite.json, scritto da Claude: questo programma lo legge soltanto. L'esito va in pubblicazione.json.
// Uso: node strumenti/elite.mjs istruttori
//      node strumenti/elite.mjs copertina <corso>   (JPEG 1280×720 col titolo del corso e il marchio della prima lezione →
//                                                    corsi/<corso>/copertina.jpg; se il disegno non riesce, fotogramma a 2 s dal primo video)
//      node strumenti/elite.mjs pubblica <corso>    (crea il corso in bozza e salva l'esito in pubblicazione.json)
//
// Regole: la chiave viaggia solo nell'intestazione X-Elite-Api-Key, mai in un indirizzo, in un messaggio, nel registro o in
// pubblicazione.json. Nessun reindirizzamento è seguito (fetch inoltrerebbe la chiave a un altro sito). Di un errore di
// fetch non si stampa mai il messaggio (potrebbe citare indirizzi): solo frasi per il cliente.
// Solo per i test: VIDEOCORSI_TIMEOUT_MS.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRASI_ELITE, leggiChiavi, normalizzaEliteUrl, verificaElite } from './chiavi.mjs';
import os from 'node:os';
import { RADICE, cartellaCorso, conBlocco, datiRegistro, esci, ffmpeg, leggiJson, lezioniCorso } from './_comune.mjs';
import { attivaCartella } from './attiva.mjs';
import { leggiPubblicazione, leggiTestiElite, riferimentoCorso, scriviPubblicazione, videoDaPubblicare } from './pubblicazione.mjs';

const API = '/api/method/os_lms.os_lms.elite_api.v1.';
const CONTROLLA = 'Controlla le chiavi con node strumenti/chiavi.mjs';
const MB = 1024 * 1024;
const ALTEZZA_COPERTINA = 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2';

const fraseChiavi = (motivo) => `Elite: ${FRASI_ELITE[motivo] ?? FRASI_ELITE.rete}. ${CONTROLLA}`;
const NON_RAGGIUNGIBILE = 'Elite non raggiungibile: controlla Internet e riprova';

// Una chiamata a Elite: { stato, corpo } (corpo null se non è JSON) oppure { rete: true }. Mai un reindirizzamento seguito.
const chiama = async (base, chiave, metodo, percorso, corpo) => {
  try {
    const r = await fetch(`${base}${API}${percorso}`, {
      method: metodo,
      headers: { 'X-Elite-Api-Key': chiave, ...(corpo ? { 'Content-Type': 'application/json' } : null) },
      ...(corpo ? { body: JSON.stringify(corpo) } : null),
      redirect: 'manual',
      signal: AbortSignal.timeout(Number(process.env.VIDEOCORSI_TIMEOUT_MS) || 60_000),
    });
    let json = null;
    try { json = await r.json(); } catch { /* corpo non JSON */ }
    return { stato: r.status, corpo: json };
  } catch {
    return { rete: true };
  }
};

const chiaviElite = () => {
  const { eliteUrl, eliteChiave } = leggiChiavi();
  if (!eliteUrl || !eliteChiave) esci(`mancano l'indirizzo o la chiave di Elite nel file delle chiavi. ${CONTROLLA}`);
  const n = normalizzaEliteUrl(eliteUrl);
  if (!n) esci(fraseChiavi('indirizzo'));
  return { base: n.url, chiave: eliteChiave };
};

// 403: il server dice quale permesso manca; un 403 sconosciuto vale come chiave non valida
const frase403 = (r) => {
  const codice = r.corpo?.error;
  if (codice === 'missing_read_permission') return fraseChiavi('lettura');
  if (codice === 'missing_write_permission') return fraseChiavi('scrittura');
  return fraseChiavi('non-valida');
};

// Errori comuni a ogni chiamata: rete, reindirizzamento, chiave non valida o senza un permesso
const erroriComuni = (r) => {
  if (r.rete) esci(NON_RAGGIUNGIBILE);
  if (r.stato >= 300 && r.stato < 400) esci(fraseChiavi('indirizzo'));
  if (r.stato === 401) esci(fraseChiavi('non-valida'));
  if (r.stato === 403) esci(frase403(r));
};

const testo = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').slice(0, 200);

// ───────────── istruttori ─────────────
const istruttori = async () => {
  const { base, chiave } = chiaviElite();
  const righe = [];
  const PER_PAGINA = 100;
  for (let pagina = 1; pagina <= 1000; pagina++) {
    const r = await chiama(base, chiave, 'GET', `list_instructors?page=${pagina}&page_length=${PER_PAGINA}`);
    erroriComuni(r);
    const m = r.corpo?.message;
    if (r.stato !== 200 || !Array.isArray(m?.data)) esci(`Elite non ha dato l'elenco degli istruttori (codice ${r.stato}): riprova più tardi`);
    for (const i of m.data) righe.push(`${testo(i.user)} — ${testo(i.full_name)}`);
    if (!m.data.length || righe.length >= Number(m.total)) break;
  }
  if (!righe.length) esci('su Elite non c\'è nessun istruttore: creane uno nel sito Elite');
  console.log(righe.join('\n'));
};

// ───────────── copertina ─────────────
const COPERTINA = 'copertina.jpg';
const cercaFile = (corso, valore) => {
  if (!valore || typeof valore !== 'string') return null;
  const candidati = path.isAbsolute(valore) ? [valore] : [path.join(RADICE, valore), path.join(cartellaCorso(corso), valore)];
  return candidati.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
};
const relativo = (f) => path.relative(RADICE, f).split(path.sep).join('/');

const estraiCopertina = (corso, video) => {
  const fuori = path.join(cartellaCorso(corso), COPERTINA);
  const prova = (tempo) => {
    fs.rmSync(fuori, { force: true });
    try { ffmpeg(['-ss', tempo, '-i', video, '-frames:v', '1', '-vf', ALTEZZA_COPERTINA, '-q:v', '3', fuori]); } catch { /* si controlla il file */ }
    return fs.existsSync(fuori) && fs.statSync(fuori).size > 0;
  };
  // un video più corto di 2 secondi non ha quel fotogramma: si prende il primo
  if (!prova('2') && !prova('0')) esci(`non riesco a estrarre un fotogramma dal video "${relativo(video)}": controlla che si apra`);
  return fuori;
};

// La copertina disegnata: composizione Copertina del modello (src/Copertina.tsx), col marchio della prima lezione e il
// titolo del corso (quello di testi-elite.json, altrimenti quello di corso.json). Restituisce il file, o null se non riesce
// (lezione senza tempi, Chrome che non parte…): allora si usa un fotogramma del video.
const disegnaCopertina = async (corso) => {
  const prima = lezioniCorso(corso)[0];
  const titolo = leggiTestiElite(corso).titolo || leggiJson(path.join(cartellaCorso(corso), 'corso.json')).titolo;
  if (!prima || !titolo || !fs.existsSync(path.join(prima.dir, 'timeline.json'))) return null;
  const temporanea = fs.mkdtempSync(path.join(os.tmpdir(), 'videocorsi-copertina-'));
  const fuori = path.join(cartellaCorso(corso), COPERTINA);
  try {
    const { renderFotogrammi } = await import('os-engine/render');
    const [png] = await conBlocco(async (rilascia) => {
      attivaCartella(prima.dir, { nome: prima.id });
      return renderFotogrammi({
        ingresso: path.join(RADICE, 'src', 'index.ts'), publicDir: path.join(prima.dir, 'public'),
        composizione: 'Copertina', props: { titolo }, fotogrammi: [0], cartella: temporanea, schede: 1, suAvanzamento: rilascia,
      });
    });
    fs.rmSync(fuori, { force: true });
    ffmpeg(['-i', png, '-frames:v', '1', '-vf', ALTEZZA_COPERTINA, '-q:v', '3', fuori]);
    return fs.existsSync(fuori) && fs.statSync(fuori).size > 0 ? fuori : null;
  } catch {
    return null;
  } finally {
    fs.rmSync(temporanea, { recursive: true, force: true });
  }
};

const copertina = async (corso) => {
  const cliente = cercaFile(corso, leggiTestiElite(corso).copertina);
  // un'immagine data dal cliente non si tocca
  if (cliente && path.resolve(cliente) !== path.resolve(cartellaCorso(corso), COPERTINA)) {
    console.log(`Copertina già scelta, non la cambio: ${relativo(cliente)}`);
    return;
  }
  const disegnata = await disegnaCopertina(corso);
  if (disegnata) return console.log(`Copertina col titolo del corso: ${relativo(disegnata)}`);
  let video;
  try { video = videoDaPubblicare(corso); } catch (e) { esci(e.message); }
  console.log(`Copertina estratta dal video (non sono riuscito a disegnarla col titolo del corso): ${relativo(estraiCopertina(corso, video[0].file))}`);
};

// ───────────── pubblica ─────────────
const LINK_VIMEO = /^https:\/\/vimeo\.com\/\d+(\/[A-Za-z0-9]+)?$/;

// Il punto del corso indicato da Elite in `parameter` (numeri già da 1, come li conta Elite), in italiano semplice:
// { t: «il titolo del capitolo 2», g: 'm' | 'f' | 'p' }. Un valore sconosciuto resta com'è.
const FISSI = {
  titolo: ['il titolo del corso', 'm'], descrizione: ['la descrizione', 'f'], introduzione: ['l\'introduzione', 'f'], copertina: ['la copertina', 'f'],
  categoria: ['la categoria', 'f'], istruttore: ['l\'istruttore', 'm'], tag: ['i tag', 'p'], capitoli: ['i capitoli', 'p'], riferimento: ['il riferimento del corso', 'm'],
};
const dove = (parametro) => {
  const p = String(parametro ?? '').trim();
  if (Object.hasOwn(FISSI, p)) return { t: FISSI[p][0], g: FISSI[p][1] };
  const m = p.match(/^capitoli\[(\d+)\](?:\.(titolo|lezioni)(?:\[(\d+)\](?:\.(titolo|video))?)?)?$/);
  if (!m) return { t: testo(p) || 'un campo', g: 'm' };
  const [, cap, campo, lez, campoLez] = m;
  if (!campo) return { t: `il capitolo ${cap}`, g: 'm' };
  if (campo === 'titolo') return { t: `il titolo del capitolo ${cap}`, g: 'm' };
  if (!lez) return { t: `le lezioni del capitolo ${cap}`, g: 'p' };
  const luogo = `capitolo ${cap}, lezione ${lez}`;
  if (campoLez === 'titolo') return { t: `il titolo del ${luogo}`, g: 'm' };
  if (campoLez === 'video') return { t: `il video del ${luogo}`, g: 'm', video: true };
  return { t: `la lezione ${lez} del capitolo ${cap}`, g: 'f' };
};

// Frase per il cliente da un errore 4xx di create_course
const fraseErrore = (r) => {
  if (r.stato === 401) return fraseChiavi('non-valida');
  const codice = r.corpo?.error;
  const d = dove(r.corpo?.parameter);
  if (r.stato === 403) return frase403(r);
  switch (codice) {
    case 'invalid_instructor': return 'l\'istruttore scelto non può essere usato: scegline un altro';
    case 'unknown_category': {
      const nomi = Array.isArray(r.corpo?.categorie) ? r.corpo.categorie.map(testo).join(', ') : '';
      return `la categoria non esiste su Elite${nomi ? `; quelle esistenti sono: ${nomi}` : ''}`;
    }
    case 'too_long': return `${d.t} ${d.g === 'p' ? 'sono troppo lunghi' : d.g === 'f' ? 'è troppo lunga' : 'è troppo lungo'}`;
    case 'invalid_text': return `${d.t} ${d.g === 'p' ? 'contengono' : 'contiene'} caratteri che Elite non accetta (per esempio < o >, a capo nei titoli, virgole nei tag)`;
    case 'missing_field': return `${d.g === 'p' ? 'mancano' : 'manca'} ${d.t}`;
    case 'too_many_items': return `${d.t}: troppi elementi`;
    case 'invalid_reference': return 'il riferimento del corso non è valido: scrivi a chi ti assiste';
    case 'invalid_video': return d.video ? `${d.t} non è valido` : `un link video non è valido (${d.t})`;
    case 'invalid_image': return 'la copertina non è un\'immagine PNG o JPEG valida (massimo 2 MB)';
    default: return `Elite ha rifiutato il corso (${testo(codice) || `codice ${r.stato}`})`;
  }
};

// Titolo di capitolo o lezione: al massimo 130 caratteri, tagliato a fine parola quando si può
const troncaTitolo = (t) => {
  const s = String(t ?? '');
  if (s.length <= 130) return s;
  const spazio = s.slice(0, 131).lastIndexOf(' ');
  return (spazio > 0 ? s.slice(0, spazio) : s.slice(0, 130)).trimEnd();
};

const pubblica = async (corso) => {
  const struttura = leggiJson(path.join(cartellaCorso(corso), 'corso.json'));
  let video;
  try { video = videoDaPubblicare(corso); } catch (e) { esci(e.message); }
  const dati = leggiPubblicazione(corso);
  const link = {};
  for (const w of video) {
    const rec = dati.video[w.lezione];
    if (rec?.stato !== 'pronto') esci('prima carica i video su Vimeo (node strumenti/vimeo.mjs <corso>): non tutti sono pronti');
    if (!LINK_VIMEO.test(String(rec.link ?? ''))) esci(`il link Vimeo della lezione "${w.lezione}" non è valido: rilancia node strumenti/vimeo.mjs`);
    // il video può essere cambiato dopo il caricamento: basta confrontare la dimensione (vimeo.mjs controlla il resto)
    if (fs.statSync(w.file).size !== rec.dimensione) esci(`il video di ${w.lezione} è cambiato: prima rilancia vimeo.mjs`);
    link[w.lezione] = rec.link;
  }

  const c = leggiTestiElite(corso);
  const mancano = ['descrizione', 'introduzione', 'istruttore'].filter((k) => !String(c[k] ?? '').trim());
  if (mancano.length) esci(`in testi-elite.json mancano: ${mancano.join(', ')}`);
  const file = cercaFile(corso, c.copertina) ?? cercaFile(corso, COPERTINA); // facoltativa
  if (file && fs.statSync(file).size > 2 * MB) esci('la copertina supera i 2 MB: usa un\'immagine più piccola');

  const { base, chiave } = chiaviElite();
  const v = await verificaElite(base, chiave);
  if (!v.ok) esci(v.motivo === 'rete' ? NON_RAGGIUNGIBILE : fraseChiavi(v.motivo));

  // con videoUnico il titolo del corso (fino a 140) diventa titolo di capitolo e lezione (fino a 130)
  const titoloUnico = troncaTitolo(struttura.titolo);
  const capitoli = struttura.videoUnico
    ? [{ titolo: titoloUnico, lezioni: [{ titolo: titoloUnico, video: link[video[0].lezione] }] }]
    : struttura.capitoli.map((cap) => ({ titolo: cap.titolo, lezioni: cap.lezioni.map((l) => ({ titolo: l.titolo, video: link[l.id] })) }));
  const corpo = {
    riferimento: riferimentoCorso(corso),
    titolo: c.titolo || struttura.titolo,
    descrizione: c.descrizione,
    introduzione: c.introduzione,
    istruttore: c.istruttore,
    ...(file ? { copertina: { nome: path.basename(file), dati: fs.readFileSync(file).toString('base64') } } : null),
    ...(c.categoria ? { categoria: c.categoria } : null),
    ...(Array.isArray(c.tag) && c.tag.length ? { tag: c.tag } : null),
    capitoli,
  };

  const r = await chiama(base, chiave, 'POST', 'create_course', corpo);
  erroriComuni(r);
  const m = r.corpo?.message;
  if (r.stato !== 200 || !m?.corso) esci(fraseErrore(r));
  const adesso = leggiPubblicazione(corso);
  adesso.elite = { corso: testo(m.corso), url: testo(m.url), data: new Date().toISOString() };
  scriviPubblicazione(corso, adesso);
  datiRegistro.capitoli = capitoli.length;
  datiRegistro.lezioni = capitoli.reduce((a, x) => a + x.lezioni.length, 0);
  console.log(`${m.creato === false ? 'Il corso c\'era già' : 'Corso creato in bozza'}: ${adesso.elite.url}`);
  if (m.creato === false) console.log('Non è stato modificato: le modifiche si fanno a mano su Elite.');
};

const reale = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && reale(process.argv[1]) === reale(fileURLToPath(import.meta.url))) {
  const [comando, corso] = process.argv.slice(2);
  try {
    if (comando === 'istruttori') await istruttori();
    else if (comando === 'copertina' && corso) await copertina(corso);
    else if (comando === 'pubblica' && corso) await pubblica(corso);
    else esci('uso: node strumenti/elite.mjs istruttori | copertina <corso> | pubblica <corso>');
  } catch (e) {
    esci('qualcosa è andato storto con Elite: rilancia il comando');
  }
}
