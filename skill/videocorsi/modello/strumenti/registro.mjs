// Registro del lavoro su un corso: cosa è stato fatto, quando, quanto è durato, quanto è costato.
// Gli script si registrano da soli (vedi _comune.mjs); questo script serve a Claude per il resto e per il riepilogo.
// Uso (<corso> oppure <corso>/<lezione>: il registro è uno per corso, corsi/<corso>/registro.jsonl):
//   node registro.mjs <slug> fase <n> <nome…>                 inizio di una fase del flusso (chiude la precedente)
//   node registro.mjs <slug> nota <tipo> <testo…> [--chiave valore …]
//        tipo: heygen | agente | utente | decisione | revisione | errore | info   (testo sempre in italiano)
//   node registro.mjs <slug> tempo <minuti>                    tempo di lavoro stimato nel riepilogo (per il report)
//   node registro.mjs <slug> crediti <numero> [--momento prima|dopo]   crediti premium HeyGen (get_current_user)
//   node registro.mjs <slug> riepilogo                         scrive out/registro.md e lo stampa
// Mai scrivere nel registro chiavi, indirizzi firmati (upload_url, audio_url, video_url) o dati personali.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaCorso, esci, leggiId, registra } from './_comune.mjs';

const [slug, azione, ...resto] = process.argv.slice(2);
// il registro è del corso: si accetta «corso» o «corso/lezione» (l'evento ricorda la lezione)
const dir = cartellaCorso(String(slug ?? '').split('/')[0]);
if (String(slug).includes('/')) leggiId(slug);
if (!fs.existsSync(dir)) esci(`il corso "${slug}" non esiste (crealo con nuovo-corso.mjs)`);

// separa il testo libero dalle coppie --chiave valore (i numeri restano numeri)
const leggiOpzioni = (args) => {
  const testo = [];
  const dati = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--') && i + 1 < args.length) {
      const v = args[++i];
      dati[args[i - 1].slice(2)] = v !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
    } else testo.push(args[i]);
  }
  return { testo: testo.join(' '), dati };
};

const TIPI = ['heygen', 'agente', 'utente', 'decisione', 'revisione', 'errore', 'info'];

if (azione === 'fase') {
  const [n, ...nome] = resto;
  if (!n || !nome.length) esci('uso: registro.mjs <slug> fase <n> <nome>');
  registra(slug, { tipo: 'fase', fase: String(n), nome: nome.join(' ') });
  console.log(`Registro: fase ${n} · ${nome.join(' ')}`);
} else if (azione === 'nota') {
  const [tipo, ...altro] = resto;
  if (!TIPI.includes(tipo)) esci(`tipo di nota non valido: "${tipo ?? ''}" (${TIPI.join(', ')})`);
  const { testo, dati } = leggiOpzioni(altro);
  if (!testo) esci('manca il testo della nota');
  if (Object.values(dati).some((v) => typeof v === 'string' && /^https?:\/\//.test(v))) esci('niente indirizzi nel registro: possono contenere codici temporanei');
  registra(slug, { tipo, testo, ...(Object.keys(dati).length ? { dati } : null) });
  console.log(`Registro: ${tipo} · ${testo}`);
} else if (azione === 'crediti') {
  const { testo, dati } = leggiOpzioni(resto);
  const n = Number(testo);
  if (!Number.isFinite(n)) esci('uso: registro.mjs <slug> crediti <numero> [--momento prima|dopo]');
  registra(slug, { tipo: 'crediti', crediti: n, momento: dati.momento ?? '' });
  console.log(`Registro: crediti premium HeyGen ${n}${dati.momento ? ` (${dati.momento})` : ''}`);
} else if (azione === 'tempo') {
  const minuti = Number(resto[0]);
  if (!(minuti > 0)) esci('uso: registro.mjs <slug> tempo <minuti> (il tempo stimato nel riepilogo)');
  registra(slug, { tipo: 'tempo', minuti });
  console.log(`Registro: tempo stimato ${minuti} min`);
} else if (azione === 'riepilogo') {
  riepilogo();
} else {
  esci('azione sconosciuta: fase, nota, crediti, tempo o riepilogo');
}

function riepilogo() {
  const file = path.join(dir, 'registro.jsonl');
  if (!fs.existsSync(file)) esci('registro vuoto: nessun evento ancora registrato');
  const ev = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((r) => { try { return [JSON.parse(r)]; } catch { return []; } })
    .map((e) => ({ ...e, ms: Date.parse(e.t) })).sort((a, b) => a.ms - b.ms);
  if (!ev.length) esci('registro vuoto');

  const ora = (ms) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const giorno = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const durata = (sec) => {
    sec = Math.round(sec);
    if (sec < 60) return `${sec} s`;
    const m = Math.floor(sec / 60), s = sec % 60;
    return m < 60 ? `${m} min ${String(s).padStart(2, '0')} s` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  };
  // un valore annidato (registri scritti prima che i dati fossero piatti) si stampa come «chiave valore» anche lui
  const valoreTesto = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(valoreTesto).join(' ') : `(${datiTesto(v)})`) : String(v));
  const datiTesto = (d) => (d ? Object.entries(d).map(([k, v]) => `${k} ${valoreTesto(v)}`).join(', ') : '');
  const cella = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');
  const piano = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'corso.json'), 'utf8')); } catch { return null; } })();

  const inizio = ev[0].ms, fine = ev.at(-1).ms;
  const righe = [];
  righe.push(`# Registro · ${piano?.titolo ?? slug}`, '');
  righe.push(`Corso \`${slug}\` · dal ${giorno(inizio)} ${ora(inizio)} al ${giorno(fine)} ${ora(fine)} · **durata totale ${durata((fine - inizio) / 1000)}**`, '');

  // fasi: ogni fase dura fino all'inizio della successiva o all'ultimo evento
  const fasi = ev.filter((e) => e.tipo === 'fase');
  if (fasi.length) {
    righe.push('## Fasi', '', '| Fase | Inizio | Durata |', '|---|---|---|');
    fasi.forEach((f, i) => righe.push(`| ${cella(`${f.fase}. ${f.nome}`)} | ${ora(f.ms)} | ${durata(((fasi[i + 1]?.ms ?? fine) - f.ms) / 1000)} |`));
    righe.push('');
  }
  const faseDi = (ms) => fasi.filter((f) => f.ms <= ms).at(-1)?.fase ?? '';

  // HeyGen: chiamate e crediti
  const hg = ev.filter((e) => e.tipo === 'heygen');
  const crediti = ev.filter((e) => e.tipo === 'crediti');
  if (hg.length || crediti.length) {
    const voce = hg.filter((e) => /speech/.test(e.dati?.strumento ?? ''));
    const avatar = hg.filter((e) => /avatar/.test(e.dati?.strumento ?? ''));
    const secVoce = voce.reduce((a, e) => a + (Number(e.dati?.secondi) || 0), 0);
    const falliti = hg.filter((e) => e.dati?.esito && e.dati.esito !== 'ok');
    righe.push('## HeyGen', '');
    righe.push(`- Chiamate registrate: ${hg.length} (voce ${voce.length}${secVoce ? `, ${durata(secVoce)} di audio` : ''}; avatar ${avatar.length}; non riuscite ${falliti.length})`);
    if (crediti.length) {
      const primo = crediti[0], ultimo = crediti.at(-1);
      righe.push(`- Crediti premium: ${crediti.map((c) => `${c.crediti} alle ${ora(c.ms)}${c.momento ? ` (${c.momento})` : ''}`).join(' → ')}`);
      if (crediti.length > 1) righe.push(`- **Crediti consumati: ${primo.crediti - ultimo.crediti}**`);
    }
    righe.push('- La quota di sintesi vocale non compare nei crediti premium: il consumo della voce va visto nel pannello HeyGen.', '');
  }

  // agenti
  const agenti = ev.filter((e) => e.tipo === 'agente');
  if (agenti.length) {
    const token = agenti.reduce((a, e) => a + (Number(e.dati?.token) || 0), 0);
    righe.push('## Agenti', '', '| Ora | Cosa | Dettagli |', '|---|---|---|');
    for (const a of agenti) righe.push(`| ${ora(a.ms)} | ${cella(a.testo)} | ${cella(datiTesto(a.dati))} |`);
    if (token) righe.push('', `Token usati dagli agenti (dai resoconti): ${token.toLocaleString('it-IT')}`);
    righe.push('');
  }

  // script: quante volte, tempo totale, errori
  const script = ev.filter((e) => e.tipo === 'script');
  if (script.length) {
    const per = new Map();
    for (const s of script) {
      const p = per.get(s.nome) ?? { volte: 0, sec: 0, errori: 0 };
      p.volte++; p.sec += s.sec || 0; if (s.esito !== 'ok') p.errori++;
      per.set(s.nome, p);
    }
    righe.push('## Script', '', '| Script | Volte | Tempo totale | Errori |', '|---|---|---|---|');
    for (const [nome, p] of per) righe.push(`| ${nome} | ${p.volte} | ${durata(p.sec)} | ${p.errori || ''} |`);
    righe.push('');
  }

  // decisioni dell'utente, errori
  const decisioni = ev.filter((e) => e.tipo === 'utente' || e.tipo === 'decisione' || e.tipo === 'revisione');
  if (decisioni.length) {
    righe.push('## Decisioni', '');
    for (const d of decisioni) righe.push(`- ${ora(d.ms)} · ${d.testo}${d.dati ? ` (${datiTesto(d.dati)})` : ''}`);
    righe.push('');
  }
  const errori = ev.filter((e) => e.tipo === 'errore' || (e.tipo === 'script' && e.esito !== 'ok'));
  if (errori.length) {
    righe.push('## Errori', '');
    for (const e of errori) righe.push(`- ${ora(e.ms)} · ${e.tipo === 'script' ? `${e.nome}: ${e.errore ?? 'uscito con errore'}` : e.testo}`);
    righe.push('');
  }

  // cronologia completa
  righe.push('## Cronologia', '', '| Ora | Fase | Tipo | Cosa | Dettagli |', '|---|---|---|---|---|');
  for (const e of ev) {
    const cosa = e.tipo === 'fase' ? `inizio fase ${e.fase}: ${e.nome}`
      : e.tipo === 'script' ? `${e.nome} ${e.argomenti ?? ''}`.trim()
      : e.tipo === 'crediti' ? `crediti premium ${e.crediti}${e.momento ? ` (${e.momento})` : ''}`
      : e.tipo === 'tempo' ? `tempo stimato nel riepilogo: ${e.minuti} min`
      : e.tipo === 'pc' ? `computer: ${[e.pc?.modello, e.pc?.cpu, e.pc?.ramGB && `RAM ${e.pc.ramGB} GB`, ...(e.pc?.schede ?? []).map((s) => s.nome), e.pc?.sistema].filter(Boolean).join(' · ')}` : e.testo;
    const det = e.tipo === 'script' ? [`${durata(e.sec)}`, e.esito !== 'ok' ? `ERRORE: ${e.errore ?? ''}` : '', datiTesto(e.dati)].filter(Boolean).join(' · ') : datiTesto(e.dati);
    righe.push(`| ${ora(e.ms)} | ${faseDi(e.ms)} | ${e.tipo} | ${cella(cosa)} | ${cella(det)} |`);
  }

  const out = path.join(dir, 'out', 'registro.md');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, righe.join('\n') + '\n');
  console.log(righe.join('\n'));
  console.log(`\nScritto ${path.relative(path.dirname(dir), out)}`);
}
