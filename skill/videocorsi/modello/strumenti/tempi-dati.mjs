// Dati per tarare la stima dei tempi di creazione, ricavati dagli eventi del registro di un corso.
// Modulo senza dipendenze (né os-engine né _comune.mjs): lo usano report.mjs nella cartella di lavoro e gli strumenti
// interni del repository (sviluppo/tempi/), che leggono i report e i registri raccolti dai PC dei colleghi.
// Eventi: quelli di registro.jsonl con in più `ms` (Date.parse di `t`), in ordine di tempo.

export const FPS = 30; // come _comune.mjs (un test controlla che siano uguali)

export const ultimo = (ev, f) => ev.filter(f).at(-1);
// render finale riuscito: non in bozza e non la versione senza musica
export const renderFinale = (e) => e.tipo === 'script' && e.nome === 'render' && e.esito === 'ok' && e.dati?.bozza === false && !/--senza-musica|--bozza/.test(e.argomenti ?? '');

// Dagli eventi del registro (nuovo o ricostruito da un registro.md vecchio, vedi tempi.mjs) le durate delle parti del
// lavoro, in minuti con due decimali (null se il registro non lo dice):
//   domande        fase 1 → fase 2
//   preparazione   fase 2 → primo «… lanciate» degli agenti (piani, stima, audio, musica)
//   scene          primo lancio → ultimo agente finito (nota agente con --minuti); se gli agenti non hanno annotato
//                  la fine, → inizio del primo controllo finale riuscito (fotogrammi --tag finale), altrimenti →
//                  ultima scena segnata fatta (avanzamento --fatto); senza nessuno dei tre, null (mai 0)
//   revisione      fine delle scene → inizio del primo render finale (controllo, revisione, correzioni, effetti)
// `fonti.fineScene` dice da dove viene la fine delle scene: agenti | controllo-finale | avanzamento | null.
//   render         somma dei render finali
//   chiusura       fine dell'ultimo render → ultimo evento (registro, report, consegna)
// `extra` sostituisce ciò che il registro non sa (metodo, lezioni, scene dai piani, prova del PC, versioni).
const min = (sec) => (sec == null || !Number.isFinite(sec) ? null : Math.round((sec / 60) * 100) / 100);
const due = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);
export function datiTempi(ev, extra = {}) {
  if (!ev.length) return null;
  const inizio = ev[0].ms, fine = ev.at(-1).ms;
  const fase = (n) => ev.find((e) => e.tipo === 'fase' && String(e.fase) === n);
  const f1 = fase('1'), f2 = fase('2');
  const agenti = ev.filter((e) => e.tipo === 'agente');
  const lanci = agenti.filter((e) => /lanciat/i.test(e.testo ?? ''));
  const finiti = agenti.filter((e) => e.dati?.minuti != null);
  const dichiarati = lanci.reduce((a, e) => a + (Number(/\((\d+) agent/i.exec(e.testo)?.[1]) || 0), 0);
  const render = ev.filter(renderFinale);
  const inizioRender = render.length ? Math.min(...render.map((e) => e.ms - (e.sec || 0) * 1000)) : null;
  const inizioScene = lanci[0]?.ms ?? null;
  const dopoLancio = (e) => inizioScene != null && e.ms > inizioScene;
  const controlloFinale = ev.find((e) => dopoLancio(e) && e.tipo === 'script' && e.nome === 'fotogrammi' && e.esito === 'ok' && /--tag finale\b/.test(e.argomenti ?? ''));
  const fatte = ev.filter((e) => dopoLancio(e) && e.tipo === 'script' && e.nome === 'avanzamento' && e.esito === 'ok' && /--fatto \S+\/S\d+/.test(e.argomenti ?? ''));
  const [fineScene, fonteFineScene] =
    finiti.length && finiti.at(-1).ms > inizioScene ? [finiti.at(-1).ms, 'agenti']
    : controlloFinale ? [controlloFinale.ms - (controlloFinale.sec || 0) * 1000, 'controllo-finale']
    : fatte.length ? [fatte.at(-1).ms, 'avanzamento']
    : [null, null];
  const fotogrammi = render.reduce((a, e) => a + (Number(e.dati?.fotogrammi) || 0), 0);
  const secRender = render.reduce((a, e) => a + (Number(e.dati?.secRender ?? e.sec) || 0), 0);
  // minuti di video: dai render; senza render, dalla traccia montata (ultima di ogni lezione)
  const audio = new Map(ev.filter((e) => e.tipo === 'script' && e.nome === 'monta-audio' && e.esito === 'ok').map((e) => [e.lezione, e]));
  const secVideo = fotogrammi ? fotogrammi / FPS : [...audio.values()].reduce((a, e) => a + (Number(e.dati?.videoSec) || 0), 0);
  // scene: dai piani se il chiamante li conosce, altrimenti dall'ultima stima riuscita di ogni lezione
  const stime = new Map(ev.filter((e) => e.tipo === 'script' && e.nome === 'stima' && e.esito === 'ok' && (e.argomenti ?? '').split(' ')[0].includes('/') && e.dati?.scene).map((e) => [e.argomenti.split(' ')[0], e.dati.scene]));
  const scene = extra.scene ?? ([...stime.values()].reduce((a, n) => a + n, 0) || null);
  const fasi = {
    domande: f1 ? min(((f2?.ms ?? fine) - f1.ms) / 1000) : null,
    preparazione: f2 && inizioScene ? min((inizioScene - f2.ms) / 1000) : null,
    scene: inizioScene && fineScene ? min((fineScene - inizioScene) / 1000) : null,
    revisione: fineScene && inizioRender ? min((inizioRender - fineScene) / 1000) : null,
    render: render.length ? min(render.reduce((a, e) => a + (e.sec || 0), 0)) : null,
    chiusura: render.length ? min((fine - Math.max(...render.map((e) => e.ms))) / 1000) : null,
  };
  const minutiVideo = secVideo ? min(secVideo) : null;
  const ultimoRender = render.at(-1)?.dati ?? {};
  return {
    formato: 1,
    corso: extra.corso ?? null,
    data: new Date(inizio).toISOString(),
    metodo: extra.metodo ?? (/metodo ([BCD])\b/i.exec(ev.filter((e) => e.tipo === 'utente' || e.tipo === 'decisione').map((e) => e.testo).join(' '))?.[1]?.toUpperCase() ?? null),
    lezioni: extra.lezioni ?? (new Set(ev.map((e) => e.lezione).filter(Boolean)).size || null),
    scene,
    agenti: finiti.length || dichiarati || null,
    minutiVideo,
    fasi,
    totaleMin: min((fine - inizio) / 1000),
    stimatoMin: ultimo(ev, (e) => e.tipo === 'tempo')?.minuti ?? null,
    render: render.length ? { fotogrammi, secondi: secRender, fps: secRender ? Math.round((fotogrammi / secRender) * 10) / 10 : null, grafica: ultimoRender.grafica ?? null, graficaNome: ultimoRender.graficaNome ?? null } : null,
    provaPc: extra.provaPc ?? null,
    pc: extra.pc ?? ultimo(ev, (e) => e.tipo === 'pc')?.pc ?? descrizionePc(ev),
    versioni: extra.versioni ?? {},
    fonti: { fineScene: fonteFineScene },
    rapporti: {
      minutiPerScena: fasi.scene != null && scene ? due(fasi.scene / scene) : null,
      revisionePerMinutoVideo: fasi.revisione != null && minutiVideo ? due(fasi.revisione / minutiVideo) : null,
    },
  };
}
// registri vecchi: il computer era scritto a mano in note «info» (PC: …, Schede grafiche: …)
function descrizionePc(ev) {
  const righe = ev.filter((e) => e.tipo === 'info' && /^(PC|Schede grafiche):/i.test(e.testo ?? '')).map((e) => e.testo);
  return righe.length ? { descrizione: righe.join(' · ') } : null;
}

