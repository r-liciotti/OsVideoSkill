// Sceglie la musica di sottofondo del corso e la scrive in corsi/<slug>/suoni.json (gli effetti restano com'erano).
// Uso:
//   node musica.mjs elenco                                   brani di os-engine (tranquilli e ritmati)
//   node musica.mjs scegli <slug> <id>                       es. musica/chillax, bgm/cat-walk (valgono anche libreria:chillax e shotcraft:cat-walk)
//   node musica.mjs utente <slug> <file> --titolo "…" [--autore "…"] [--licenza "…"]
//   node musica.mjs mixkit <slug> <indirizzo> --titolo "…" --autore "…"   solo https://assets.mixkit.co/, dopo il sì dell'utente
//   node musica.mjs nessuna <slug>
// Il file scelto si copia in corsi/<slug>/audio/musica.<ext>. Se il corso ha già timeline.json, la traccia si rimonta.
// Nel registro vanno comando, fonte e titolo: gli indirizzi stanno solo in suoni.json e nei crediti.
import fs from 'node:fs';
import path from 'node:path';
import { elencoSuoni, percorsoSuono, suonoPresente } from 'os-engine/suoni';
import { cartellaLezione, datiRegistro, esci } from './_comune.mjs';
import { idSuono, leggiSuoni, montaSuoni } from './suoni.mjs';

const FORMATI = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'];
const [comando, ...resto] = process.argv.slice(2);
const opzione = (nome) => {
  const i = resto.indexOf(nome);
  return i >= 0 ? resto[i + 1] : undefined;
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// Brani di os-engine: i tranquilli (musica/<id>) e i ritmati (bgm/<nome>), con licenza e indirizzo dell'elenco del motore.
function brani() {
  return elencoSuoni().filter((v) => v.tipo !== 'effetto').map((v) => ({
    id: v.id, fonte: 'os-engine', titolo: v.titolo, autore: v.autore, tono: v.tono ?? 'energico', durata: v.durata, licenza: v.licenza, url: v.url, presente: suonoPresente(v.id),
  }));
}

function corso(slug) {
  const dir = cartellaLezione(slug);
  if (!fs.existsSync(dir)) esci(`la lezione "${slug}" non esiste`);
  return dir;
}

// Copia il brano in audio/musica.<ext> (togliendo un'eventuale musica precedente con un'altra estensione).
function copia(dir, sorgente, ext = path.extname(sorgente).toLowerCase()) {
  if (!FORMATI.includes(ext)) esci(`formato audio non supportato: ${ext} (ammessi: ${FORMATI.join(' ')})`);
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  for (const f of FORMATI) fs.rmSync(path.join(dir, 'audio', `musica${f}`), { force: true });
  const dest = path.join(dir, 'audio', `musica${ext}`);
  if (Buffer.isBuffer(sorgente)) fs.writeFileSync(dest, sorgente);
  else fs.copyFileSync(sorgente, dest);
  return `audio/musica${ext}`;
}

// Scrive la musica in suoni.json, conserva gli effetti e, se i tempi ci sono già, rimonta la traccia.
function imposta(dir, musica) {
  let suoni;
  try {
    suoni = leggiSuoni(dir);
  } catch (e) {
    esci(e.message);
  }
  fs.writeFileSync(path.join(dir, 'suoni.json'), `${JSON.stringify({ musica, effetti: suoni.effetti }, null, 2)}\n`);
  if (fs.existsSync(path.join(dir, 'timeline.json'))) {
    try {
      montaSuoni(dir);
    } catch (e) {
      esci(e.message);
    }
  }
  Object.assign(datiRegistro, { comando, fonte: musica?.fonte ?? null, titolo: musica?.titolo ?? null });
  console.log(musica ? `Musica: ${musica.titolo}${musica.autore ? ` — ${musica.autore}` : ''} (${musica.fonte}, ${musica.licenza})` : 'Musica: nessuna');
}

const [slug, valore] = resto;
if (comando === 'elenco') {
  const elenco = brani();
  if (!elenco.length) console.log('Nessun brano nell\'elenco di os-engine.');
  if (elenco.some((b) => !b.presente)) console.log('Alcuni brani non sono scaricati (npx os-engine-strumenti): sono segnati con (non scaricato).');
  const larghezza = Math.max(0, ...elenco.map((b) => b.id.length)) + 2;
  for (const b of elenco) {
    const durata = b.durata;
    console.log(`${b.id.padEnd(larghezza)} ${b.tono.padEnd(13)} ${mmss(durata).padStart(5)}  ${b.titolo}${b.autore ? ` — ${b.autore}` : ''}${b.presente ? '' : ' (non scaricato)'}`);
  }
} else if (comando === 'scegli') {
  const dir = corso(slug);
  const b = brani().find((x) => x.id === idSuono(valore ?? ''));
  if (!b) esci(`brano "${valore}" non disponibile: vedi node musica.mjs elenco`);
  let percorso;
  try {
    percorso = percorsoSuono(b.id);
  } catch (e) {
    esci(e.message);
  }
  const file = copia(dir, percorso);
  imposta(dir, { fonte: b.fonte, id: b.id, file, titolo: b.titolo, ...(b.autore ? { autore: b.autore } : {}), licenza: b.licenza, url: b.url });
} else if (comando === 'utente') {
  const dir = corso(slug);
  if (!valore || !fs.existsSync(valore)) esci(`file non trovato: ${valore ?? ''}`);
  const titolo = opzione('--titolo');
  if (!titolo) esci('serve --titolo "…"');
  const autore = opzione('--autore');
  const file = copia(dir, valore);
  imposta(dir, { fonte: 'utente', file, titolo, ...(autore ? { autore } : {}), licenza: opzione('--licenza') ?? "fornita dall'utente" });
} else if (comando === 'mixkit') {
  const dir = corso(slug);
  if (!/^https:\/\/assets\.mixkit\.co\/\S+$/.test(valore ?? '')) esci('si scarica solo da indirizzi https://assets.mixkit.co/ (licenza Mixkit)');
  const titolo = opzione('--titolo');
  const autore = opzione('--autore');
  if (!titolo || !autore) esci('servono --titolo "…" e --autore "…"');
  const risposta = await fetch(valore);
  if (!risposta.ok) esci(`download non riuscito: ${risposta.status}`);
  const file = copia(dir, Buffer.from(await risposta.arrayBuffer()), path.extname(new URL(valore).pathname).toLowerCase() || '.mp3');
  imposta(dir, { fonte: 'mixkit', file, titolo, autore, licenza: 'Mixkit License', url: valore });
} else if (comando === 'nessuna') {
  imposta(corso(slug), null);
} else {
  esci('uso: node musica.mjs elenco | scegli <slug> <id> | utente <slug> <file> --titolo … | mixkit <slug> <indirizzo> --titolo … --autore … | nessuna <slug>');
}
