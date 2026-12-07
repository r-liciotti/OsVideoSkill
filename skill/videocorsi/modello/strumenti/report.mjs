// Report di controllo del corso: corsi/<corso>/out/report.md, per capire subito se è andato tutto bene.
// In cima l'esito («Tutto a posto» o «Da controllare: …»), poi i controlli ✓/✗ (preparazione e versioni, prova del PC,
// per ogni lezione scene, audio, controllo finale, revisione, video; grafica dei render, crediti HeyGen, errori degli
// script con «risolto» o no), la pubblicazione su Vimeo ed Elite se chiesta, i tempi contro la stima del riepilogo e il computer.
// Si aggiorna da solo alla fine di ogni script e di ogni registro.mjs (vedi _comune.mjs), dai dati del registro.
// Uso: node report.mjs <corso>   annota il computer nel registro (la prima volta), riscrive il report e ne stampa l'esito.
// Come il registro: niente chiavi, indirizzi o dati personali (la cartella personale diventa «~»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cartellaStrumenti, versioniStrumenti } from 'os-engine/strumenti';
import { FPS, NOME, RADICE, chromeCaduto, durataTesto, esci, nascondiPercorsi, registra } from './_comune.mjs';
import { informazioniPc } from './pc.mjs';
import { datiTempi, renderFinale, ultimo } from './tempi-dati.mjs';

const leggi = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const cella = (s) => nascondiPercorsi(String(s ?? '')).replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ');
const ora = (ms) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const giorno = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const numero = (n) => Number(n).toLocaleString('it-IT');

export const fileReport = (corso) => path.join(RADICE, 'corsi', corso, 'out', 'report.md');

function eventi(dir) {
  const file = path.join(dir, 'registro.jsonl');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((r) => { try { return [JSON.parse(r)]; } catch { return []; } })
    .map((e) => ({ ...e, ms: Date.parse(e.t) })).filter((e) => Number.isFinite(e.ms)).sort((a, b) => a.ms - b.ms);
}

// ───────────── controlli: [segno, controllo, dettagli]; segno ✓, ✗ o – (non serve) ─────────────
function preparazione() {
  const stato = leggi(path.join(RADICE, '.videocorsi', 'stato.json'));
  const motore = leggi(path.join(RADICE, 'node_modules', 'os-engine', 'package.json'))?.version ?? 'non installato';
  let chrome = '?', ffmpeg = '?';
  try {
    const v = versioniStrumenti();
    chrome = v.chrome?.buildId ?? '?';
    ffmpeg = process.platform === 'win32' ? v.ffmpegWindows?.versione : (v.ffmpegMacPronto?.versione ?? v.ffmpegMac?.ffmpeg?.versione);
  } catch {}
  const versioni = `skill ${stato?.versioneSkill ?? '?'}, os-engine ${motore}, Chrome ${chrome}, FFmpeg ${ffmpeg ?? '?'}, Node ${process.version}`;
  if (!stato) return ['✗', 'Preparazione', `non registrata (manca .videocorsi/stato.json) · ${versioni}`];
  const falliti = ['modello', 'dipendenze', 'strumenti', 'verifica'].filter((p) => stato.passi?.[p]?.ok !== true);
  if (falliti.length) return ['✗', 'Preparazione', `non finita: ${falliti.map((p) => `${p}${stato.passi?.[p]?.errore ? ` (${stato.passi[p].errore})` : ''}`).join(', ')} · ${versioni}`];
  return ['✓', 'Preparazione', `pronta, video di prova riuscito · ${versioni}`];
}

function provaPc() {
  let conf = null;
  try { conf = leggi(path.join(cartellaStrumenti(), 'configurazione-pc.json')); } catch {}
  if (!conf) return ['✗', 'Prova del PC', 'non fatta: i render usano una stima dai core (npx os-engine-strumenti --prova)'];
  if (conf.esito !== 'riuscita') {
    // Chrome caduto appena partito: quasi sempre la prova è stata lanciata dentro l'ambiente protetto di Claude
    const fuori = chromeCaduto(conf.errore) ? '; Chrome si chiude appena parte: lanciala fuori da Claude (su Windows da PowerShell) con npx os-engine-strumenti --prova' : '';
    return ['✗', 'Prova del PC', `non riuscita${conf.errore ? `: ${conf.errore.split('\n')[0]}` : ''}: i render usano una stima dai core${fuori}`];
  }
  const g = conf.grafica ? `, grafica ${conf.grafica.gradino}${conf.grafica.nome ? ` (${conf.grafica.nome})` : ''}` : '';
  const quando = Number.isFinite(Date.parse(conf.data)) ? `, del ${giorno(Date.parse(conf.data))}` : '';
  const { processi, schede } = conf.scelta;
  return ['✓', 'Prova del PC', `${processi} ${processi === 1 ? 'processo' : 'processi'} × ${schede} schede${g}${quando}`];
}

const diLezione = (l) => (e) => e.lezione === l;

function lezione(ev, l, dirLezione, metodo) {
  const righe = [];
  const qui = diLezione(l.id);
  const okDi = (nome) => ultimo(ev, (e) => qui(e) && e.tipo === 'script' && e.nome === nome && e.esito === 'ok');

  // scene: scritte (file .tsx) e segnate fatte nel piano del lavoro
  const piano = leggi(path.join(dirLezione, 'piano.json'));
  if (!piano?.scene?.length) righe.push(['✗', `${l.id} · scene`, 'manca il piano della lezione (piano.json)']);
  else {
    const ids = piano.scene.map((s) => s.id);
    const scritte = ids.filter((id) => fs.existsSync(path.join(dirLezione, 'scene', `${id}.tsx`))).length;
    const lavoro = leggi(path.join(path.dirname(dirLezione), 'lavoro.json'));
    const fatte = lavoro ? ids.filter((id) => lavoro.passi?.some((p) => p.id === `${l.id}/${id}` && p.fatto)).length : 0;
    const bene = scritte === ids.length && fatte === ids.length;
    righe.push([bene ? '✓' : '✗', `${l.id} · scene`, `${scritte} di ${ids.length} scritte, ${lavoro ? `${fatte} di ${ids.length} segnate fatte` : 'piano del lavoro non creato'}`]);
  }

  // audio: voce (o silenzio con D), musica, effetti e i loro crediti
  const audio = okDi('monta-audio');
  const musica = okDi('musica');
  const suoni = okDi('monta-suoni');
  const parti = [];
  let audioBene = Boolean(audio);
  if (!audio) parti.push('audio non montato (monta-audio)');
  else if (metodo === 'D') { parti.push(audio.dati?.senzaVoce ? 'senza voce (metodo D)' : 'voce montata con il metodo D'); audioBene = Boolean(audio.dati?.senzaVoce); }
  else { parti.push(audio.dati?.prova || audio.dati?.senzaVoce ? 'voce mancante (traccia di prova o senza voce)' : 'voce montata'); audioBene = !audio.dati?.prova && !audio.dati?.senzaVoce; }
  parti.push(musica?.dati?.titolo ? `musica ${musica.dati.titolo}` : 'musica: nessuna');
  const effetti = Number(suoni?.dati?.effetti) || 0;
  parti.push(`effetti ${effetti}`);
  if (musica?.dati?.titolo || effetti) {
    const crediti = fs.existsSync(path.join(dirLezione, 'out', 'crediti-audio.md'));
    parti.push(crediti ? `crediti in out/crediti-audio.md` : 'mancano i crediti audio (out/crediti-audio.md)');
    audioBene &&= crediti;
  }
  righe.push([audioBene ? '✓' : '✗', `${l.id} · audio`, parti.join(', ')]);

  if (metodo === 'B') {
    const avatar = okDi('scarica-avatar');
    righe.push([avatar ? '✓' : '✗', `${l.id} · avatar`, avatar ? `video avatar di ${avatar.dati?.avatarSec ?? '?'} s` : 'video avatar non scaricato']);
  }

  const finale = ultimo(ev, (e) => qui(e) && e.tipo === 'script' && e.nome === 'fotogrammi' && e.esito === 'ok' && /--tag finale/.test(e.argomenti ?? ''));
  righe.push([finale ? '✓' : '✗', `${l.id} · controllo finale`, finale ? `fogli di tutta la lezione alle ${ora(finale.ms)}` : 'fogli di controllo di tutta la lezione non fatti (fotogrammi --tag finale)']);

  const revisione = ultimo(ev, (e) => e.tipo === 'revisione' && (!e.lezione || e.lezione === l.id));
  righe.push([revisione ? '✓' : '✗', `${l.id} · revisione indipendente`, revisione ? revisione.testo : 'non annotata nel registro (nota revisione)']);

  const video = ultimo(ev, (e) => qui(e) && renderFinale(e));
  if (!video) righe.push(['✗', `${l.id} · video`, 'non ancora reso']);
  else {
    const esiste = Boolean(video.dati?.file) && fs.existsSync(path.join(RADICE, video.dati.file));
    const durata = video.dati?.fotogrammi ? `, ${mmss(video.dati.fotogrammi / FPS)}` : '';
    righe.push([esiste ? '✓' : '✗', `${l.id} · video`, `${String(video.dati?.file ?? '').replace(/\\/g, '/')}${esiste ? '' : ' (file non trovato)'}${durata}, ${numero(video.dati?.mb ?? 0)} MB, reso in ${durataTesto(video.sec ?? 0)}`]);
  }
  return righe;
}

function grafica(ev) {
  // per ogni lezione conta solo l'ultimo render: uno rifatto sostituisce il precedente
  const ultimi = new Map();
  for (const e of ev) if (renderFinale(e) && e.dati?.graficaTipo) ultimi.set(e.lezione, e);
  const render = [...ultimi.values()];
  if (!render.length) return ['–', 'Grafica dei render', 'nessun render con questa informazione'];
  // «predefinita» è l'unico gradino del motore su Mac e Linux: nessuna alternativa da provare, quindi niente ✗
  // anche se Chrome non dà il nome della scheda (os-engine render/grafica.mjs, gradini()).
  const unica = (e) => e.dati.grafica === 'predefinita';
  const lenti = render.filter((e) => e.dati.graficaCambiata || (e.dati.graficaTipo !== 'scheda' && !unica(e)));
  // lezioni con la stessa grafica in una sola voce: «l1, l2: predefinita (…)»
  const gruppi = new Map();
  for (const e of render) {
    const descrizione = `${e.dati.grafica}${e.dati.graficaNome ? ` (${e.dati.graficaNome})` : ''}${unica(e) ? ', unica possibile su questo sistema' : ''}${e.dati.graficaCambiata ? ', passata al processore a metà' : ''}`;
    gruppi.set(descrizione, [...(gruppi.get(descrizione) ?? []), e.lezione]);
  }
  const testo = [...gruppi].map(([descrizione, lezioni]) => `${lezioni.join(', ')}: ${descrizione}`).join('; ');
  return lenti.length ? ['✗', 'Grafica dei render', `${testo}: col processore il render è molto più lento`] : ['✓', 'Grafica dei render', testo];
}

function creditiHeygen(ev, metodo, corso) {
  if (metodo !== 'B' && metodo !== 'C') return ['–', 'Crediti HeyGen', 'il metodo D non usa HeyGen'];
  const inizioProduzione = ev.find((e) => e.tipo === 'fase' && String(e.fase) === '2')?.ms ?? Infinity;
  const stime = ev.filter((e) => e.tipo === 'script' && e.nome === 'stima' && e.esito === 'ok' && (e.argomenti ?? '').split(' ')[0] === corso);
  const stima = stime.filter((e) => e.ms < inizioProduzione).at(-1) ?? stime.at(-1);
  const stimati = stima?.dati?.creditiTotale ?? stima?.dati?.stima?.totale;
  const saldi = ev.filter((e) => e.tipo === 'crediti');
  const prima = saldi[0];
  const dopo = saldi.filter((e) => e.momento === 'dopo').at(-1);
  const falliti = ev.filter((e) => e.tipo === 'heygen' && e.dati?.esito && e.dati.esito !== 'ok').length;
  const nonRiuscite = falliti ? `, chiamate non riuscite ${falliti}` : '';
  if (stimati == null) return ['✗', 'Crediti HeyGen', `stima del riepilogo non registrata (stima.mjs ${corso})${nonRiuscite}`];
  if (!prima || !dopo || prima === dopo) return ['✗', 'Crediti HeyGen', `stimati ${stimati}${stima?.dati?.almeno ? ' (almeno)' : ''}; saldo ${!prima ? 'iniziale' : 'finale'} non annotato (registro.mjs ${corso} crediti …)${nonRiuscite}`];
  const consumati = prima.crediti - dopo.crediti;
  const troppi = consumati > stimati * 1.1;
  return [troppi ? '✗' : '✓', 'Crediti HeyGen', `stimati ${stimati}, consumati ${consumati} (saldo ${prima.crediti} → ${dopo.crediti})${troppi ? ': oltre il 10% della stima' : ''}${nonRiuscite}`];
}

// fotogrammi: la lezione (primo argomento) e le scene di --scene (null: tutte). Il resto (--tag, --frame, --singoli…)
// cambia solo cosa si guarda, non se la lezione si compila e Chrome disegna.
function sceneFotogrammi(argomenti) {
  const a = String(argomenti ?? '').split(' ');
  const i = a.indexOf('--scene');
  return { id: a[0], scene: i >= 0 && a[i + 1] ? a[i + 1].split(',') : null };
}
// `ok` (riuscito dopo) supera l'errore `e` dello stesso script: stessi argomenti; per fotogrammi basta la stessa
// lezione con almeno le stesse scene (il giro --tag finale su tutta la lezione chiude le prove scena per scena).
function supera(ok, e) {
  if (ok.nome !== e.nome) return false;
  if (ok.argomenti === e.argomenti) return true;
  if (e.nome !== 'fotogrammi') return false;
  const a = sceneFotogrammi(e.argomenti), b = sceneFotogrammi(ok.argomenti);
  return a.id === b.id && (b.scene === null || (a.scene !== null && a.scene.every((s) => b.scene.includes(s))));
}

// errori degli script: risolto se dopo lo stesso script è riuscito (supera)
function errori(ev) {
  const script = ev.filter((e) => e.tipo === 'script');
  const elenco = script.filter((e) => e.esito !== 'ok').map((e) => ({
    e, risolto: script.some((s) => s.ms >= e.ms && s !== e && s.esito === 'ok' && supera(s, e)),
  }));
  const note = ev.filter((e) => e.tipo === 'errore');
  const aperti = elenco.filter((x) => !x.risolto).length;
  const riga = !elenco.length ? ['✓', 'Errori degli script', 'nessuno']
    : aperti ? ['✗', 'Errori degli script', `${aperti} non ${aperti === 1 ? 'risolto' : 'risolti'} su ${elenco.length}`]
    : ['✓', 'Errori degli script', `${elenco.length}, tutti risolti`];
  if (note.length) riga[2] += `; problemi annotati: ${note.length}`;
  return { riga, elenco, note };
}

const leggiProvaPc = () => {
  try {
    const conf = leggi(path.join(cartellaStrumenti(), 'configurazione-pc.json'));
    if (conf?.esito !== 'riuscita') return null;
    return { processi: conf.scelta.processi, schede: conf.scelta.schede, grafica: conf.grafica?.gradino ?? null };
  } catch { return null; }
};

function sezioneTempi(d) {
  const r = ['## Dati per la stima dei tempi', ''];
  const t = (m) => (m == null ? '?' : durataTesto(m * 60));
  const n = (x) => (x == null ? '?' : numero(x));
  const quanti = (x, uno, tanti) => `${n(x)} ${x === 1 ? uno : tanti}`;
  r.push(`Metodo ${d.metodo ?? '?'} · ${quanti(d.lezioni, 'lezione', 'lezioni')} · ${quanti(d.scene, 'scena', 'scene')} · ${quanti(d.agenti, 'agente', 'agenti')} · ${quanti(d.minutiVideo, 'minuto', 'minuti')} di video`);
  r.push('', `- Domande e riepilogo: ${t(d.fasi.domande)}`);
  r.push(`- Preparazione (piani, audio, musica): ${t(d.fasi.preparazione)}`);
  const fonte = { 'controllo-finale': 'fine presa dal primo controllo finale: gli agenti non l\'hanno annotata', avanzamento: 'fine presa dall\'ultima scena segnata fatta: gli agenti non l\'hanno annotata' }[d.fonti?.fineScene];
  const sceneNonMisurate = d.fasi.scene == null ? ' (non misurata: manca la nota «finita» degli agenti)' : '';
  r.push(`- Scrittura delle scene: ${t(d.fasi.scene)}${d.rapporti.minutiPerScena != null ? ` (${numero(d.rapporti.minutiPerScena)} min per scena)` : ''}${fonte ? ` (${fonte})` : sceneNonMisurate}`);
  r.push(`- Revisione e correzioni: ${t(d.fasi.revisione)}${d.rapporti.revisionePerMinutoVideo != null ? ` (${numero(d.rapporti.revisionePerMinutoVideo)} min per minuto di video)` : ''}`);
  r.push(`- Render: ${t(d.fasi.render)}${d.render?.fps ? ` (${numero(d.render.fps)} fotogrammi/s, grafica ${d.render.grafica ?? '?'})` : ''}${d.provaPc ? `, ${d.provaPc.processi} processi × ${d.provaPc.schede} schede` : ''}`);
  r.push(`- Chiusura e consegna: ${t(d.fasi.chiusura)}`);
  r.push(`- Totale: ${t(d.totaleMin)}${d.stimatoMin != null ? ` contro ${d.stimatoMin} min stimati nel riepilogo` : ''}`);
  r.push('', 'Da copiare per tarare la stima dei tempi:', '', '```json', JSON.stringify(d, null, 2), '```', '');
  return r;
}

// Pubblicazione su Vimeo ed Elite (fase 3): ✓ con l'indirizzo del corso in bozza; ✗ se iniziata (video su Vimeo o uno
// strumento di pubblicazione lanciato) e il corso su Elite non c'è; – se non chiesta. Mai chiavi: solo l'indirizzo del corso.
function pubblicazione(ev, dir) {
  const dati = leggi(path.join(dir, 'pubblicazione.json'));
  if (dati?.elite?.url) return ['✓', 'Pubblicazione', `corso in bozza su Elite: ${cella(dati.elite.url)}`];
  const video = Object.values(dati?.video ?? {});
  const lanciati = ev.filter((e) => e.tipo === 'script' && (e.nome === 'vimeo' || (e.nome === 'elite' && /^pubblica\b/.test(e.argomenti ?? ''))));
  if (!video.length && !lanciati.length) return ['–', 'Pubblicazione', 'non richiesta'];
  const pronti = video.filter((v) => v?.stato === 'pronto').length;
  const parti = [];
  if (video.length) parti.push(`${pronti} di ${video.length} video pronti su Vimeo`);
  else parti.push('nessun video caricato su Vimeo');
  const ultimoEsito = lanciati.at(-1);
  if (ultimoEsito && ultimoEsito.esito !== 'ok') parti.push(`ultimo tentativo non riuscito: ${cella(ultimoEsito.errore ?? 'uscito con errore')}`);
  const nome = path.basename(dir);
  return ['✗', 'Pubblicazione', `non finita: ${parti.join(', ')}; il corso su Elite non è stato creato (node strumenti/vimeo.mjs ${nome}, poi node strumenti/elite.mjs pubblica ${nome})`];
}

// ───────────── report ─────────────
// Riscrive corsi/<corso>/out/report.md. Restituisce { file, esito, daControllare } oppure null se il corso non c'è.
export function scriviReport(corso) {
  if (!NOME.test(corso ?? '')) return null;
  const dir = path.join(RADICE, 'corsi', corso);
  const struttura = leggi(path.join(dir, 'corso.json'));
  if (!struttura) return null;
  const ev = eventi(dir);
  const lezioni = (struttura.capitoli ?? []).flatMap((c) => c.lezioni ?? []);

  const controlli = [preparazione(), provaPc()];
  for (const l of lezioni) controlli.push(...lezione(ev, l, path.join(dir, l.id), struttura.metodo));
  controlli.push(grafica(ev), creditiHeygen(ev, struttura.metodo, corso), pubblicazione(ev, dir));
  const err = errori(ev);
  controlli.push(err.riga);

  const daControllare = controlli.filter((c) => c[0] === '✗').map((c) => c[1]);
  const esito = daControllare.length ? 'Da controllare' : 'Tutto a posto';
  const adesso = Date.now();
  const r = [];
  r.push(`# Report di controllo · ${cella(struttura.titolo ?? corso)}`, '');
  r.push(daControllare.length ? `**Esito: Da controllare**: ${daControllare.join(', ')}` : '**Esito: Tutto a posto**', '');
  r.push(`Corso \`${corso}\` · metodo ${struttura.metodo ?? '?'} · ${lezioni.length} ${lezioni.length === 1 ? 'lezione' : 'lezioni'} · aggiornato il ${giorno(adesso)} alle ${ora(adesso)}`, '');
  r.push('✓ a posto · ✗ da controllare · – non serve', '');
  r.push('## Controlli', '', '|  | Controllo | Dettagli |', '|---|---|---|');
  for (const [s, c, d] of controlli) r.push(`| ${s} | ${cella(c)} | ${cella(d)} |`);
  r.push('');

  if (err.elenco.length || err.note.length) {
    r.push('## Errori', '', '| Ora | Script | Errore | Risolto |', '|---|---|---|---|');
    // errori degli script e problemi annotati insieme, in ordine di ora
    const righe = [
      ...err.elenco.map(({ e, risolto }) => ({ ms: e.ms, riga: `| ${ora(e.ms)} | ${cella(e.nome)} | ${cella(e.errore ?? 'uscito con errore')} | ${risolto ? 'sì' : 'no'} |` })),
      ...err.note.map((e) => ({ ms: e.ms, riga: `| ${ora(e.ms)} | (annotato) | ${cella(e.testo)} | — |` })),
    ];
    for (const { riga } of righe.sort((a, b) => a.ms - b.ms)) r.push(riga);
    r.push('');
  }

  r.push('## Tempi', '');
  const fasi = ev.filter((e) => e.tipo === 'fase');
  const fine = ev.at(-1)?.ms ?? adesso;
  if (fasi.length) {
    r.push('| Fase | Inizio | Durata |', '|---|---|---|');
    fasi.forEach((f, i) => r.push(`| ${cella(`${f.fase}. ${f.nome}`)} | ${ora(f.ms)} | ${durataTesto(((fasi[i + 1]?.ms ?? fine) - f.ms) / 1000)} |`));
    r.push('');
  }
  const totale = ev.length ? (fine - ev[0].ms) / 1000 : 0;
  r.push(`Tempo totale: ${durataTesto(totale)} (dal primo all'ultimo evento del registro).`);
  const render = ev.filter((e) => e.tipo === 'script' && e.nome === 'render' && e.esito === 'ok');
  if (render.length) r.push(`Render: ${render.length}, in tutto ${durataTesto(render.reduce((a, e) => a + (e.sec || 0), 0))}.`);
  const tempo = ultimo(ev, (e) => e.tipo === 'tempo');
  if (tempo) {
    const scarto = Math.round(totale / 60 - tempo.minuti);
    r.push(`Stima del riepilogo: ${tempo.minuti} min · tempo reale ${durataTesto(totale)}: ${scarto === 0 ? 'come previsto' : `${Math.abs(scarto)} min in ${scarto < 0 ? 'meno' : 'più'}`}.`);
  } else r.push(`Stima del riepilogo: non annotata (registro.mjs ${corso} tempo <minuti>).`);
  r.push('');

  const lezioniScene = lezioni.reduce((a, l) => a + (leggi(path.join(dir, l.id, 'piano.json'))?.scene?.length ?? 0), 0);
  const tempi = datiTempi(ev, {
    corso, metodo: struttura.metodo ?? null, lezioni: lezioni.length, scene: lezioniScene || undefined, provaPc: leggiProvaPc(),
    versioni: { skill: leggi(path.join(RADICE, '.videocorsi', 'stato.json'))?.versioneSkill ?? null, motore: leggi(path.join(RADICE, 'node_modules', 'os-engine', 'package.json'))?.version ?? null, node: process.version },
  });
  if (tempi) r.push(...sezioneTempi(JSON.parse(nascondiPercorsi(JSON.stringify(tempi)))));

  r.push('## Computer', '');
  const pc = ultimo(ev, (e) => e.tipo === 'pc')?.pc;
  if (!pc) r.push(`Non ancora raccolte: node strumenti/report.mjs ${corso}`);
  else {
    if (pc.modello) r.push(`- Modello: ${cella(pc.modello)}`);
    r.push(`- Processore: ${cella(pc.cpu)}`, `- RAM ${pc.ramGB} GB`);
    r.push(`- Schede grafiche: ${pc.schede?.length ? pc.schede.map((s) => cella(`${s.nome}${s.driver ? ` (driver ${s.driver})` : ''}`)).join('; ') : 'non lette'}`);
    r.push(`- Sistema: ${cella(pc.sistema)}`);
  }
  r.push('');

  const file = fileReport(corso);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // scrittura atomica: più script (gli agenti) finiscono insieme e riscrivono il report
  const provvisorio = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(provvisorio, r.join('\n'));
    fs.renameSync(provvisorio, file);
  } finally {
    fs.rmSync(provvisorio, { force: true });
  }
  return { file, esito, daControllare };
}

// ───────────── uso da riga di comando ─────────────
const reale = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && reale(process.argv[1]) === reale(fileURLToPath(import.meta.url))) {
  const corso = process.argv[2];
  if (!corso || !NOME.test(corso) || !fs.existsSync(path.join(RADICE, 'corsi', corso, 'corso.json'))) esci(`il corso "${corso ?? ''}" non esiste`);
  // il computer si annota una volta per corso: è lo stesso per tutto il lavoro
  if (!eventi(path.join(RADICE, 'corsi', corso)).some((e) => e.tipo === 'pc')) registra(corso, { tipo: 'pc', pc: informazioniPc() });
  const esito = scriviReport(corso);
  console.log(`${esito.esito}${esito.daControllare.length ? `: ${esito.daControllare.join(', ')}` : ''}`);
  console.log(`Report: ${path.relative(RADICE, esito.file)}`);
}
