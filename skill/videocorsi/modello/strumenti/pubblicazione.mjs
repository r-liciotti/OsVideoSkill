// Stato della pubblicazione di un corso (Vimeo ed Elite): corsi/<corso>/pubblicazione.json. È un modulo, non un comando:
// lo usano vimeo.mjs ed elite.mjs. Qui non si scrive mai una chiave o un token.
// Il file è solo degli strumenti: Claude non lo modifica mai. I testi del corso che scrive Claude stanno in un altro file,
// corsi/<corso>/testi-elite.json, che gli strumenti leggono soltanto:
// { titolo, descrizione, introduzione, istruttore, categoria, tag, copertina, privacy }  (vedi leggiTestiElite)
//
// Forma di pubblicazione.json:
// { versione: 1, riferimento, cartellaVimeo,
//   video: { <lezione>: { vimeo: '/videos/<id>', link, impronta, dimensione, caricamento (null a caricamento finito), inviati,
//                         stato: 'caricamento' | 'elaborazione' | 'pronto' } },
//   elite: { corso, url, data } | null }
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cartellaCorso, leggiJson, lezioniCorso } from './_comune.mjs';

export const filePubblicazione = (corso) => path.join(cartellaCorso(corso), 'pubblicazione.json');

const vuota = () => ({ versione: 1, riferimento: null, cartellaVimeo: null, video: {}, elite: null });

export const leggiPubblicazione = (corso) => {
  const file = filePubblicazione(corso);
  return fs.existsSync(file) ? { ...vuota(), ...leggiJson(file) } : vuota();
};

// I testi del corso scritti da Claude: corsi/<corso>/testi-elite.json. Solo lettura; manca o è illeggibile → {}.
export const fileTestiElite = (corso) => path.join(cartellaCorso(corso), 'testi-elite.json');
export const leggiTestiElite = (corso) => {
  const file = fileTestiElite(corso);
  if (!fs.existsSync(file)) return {};
  try {
    const t = leggiJson(file);
    return t && typeof t === 'object' && !Array.isArray(t) ? t : {};
  } catch { return {}; }
};

// Scrittura atomica: file temporaneo nella stessa cartella e rinomina, così un'interruzione non lascia un file a metà.
export const scriviPubblicazione = (corso, dati) => {
  const file = filePubblicazione(corso);
  const temporaneo = `${file}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(temporaneo, JSON.stringify(dati, null, 2) + '\n');
    fs.renameSync(temporaneo, file);
  } finally {
    fs.rmSync(temporaneo, { force: true });
  }
};

// <slug-del-corso>-<6 caratteri a-z0-9>: generato la prima volta, poi sempre lo stesso (serve a ritrovare il corso su Elite).
export const riferimentoCorso = (corso) => {
  const dati = leggiPubblicazione(corso);
  if (dati.riferimento) return dati.riferimento;
  const alfabeto = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const casuali = crypto.randomBytes(6);
  const suffisso = Array.from(casuali, (b) => alfabeto[b % alfabeto.length]).join('');
  // Elite accetta ^[a-z0-9][a-z0-9-]{2,80}$: lo slug si accorcia a 70 caratteri (senza trattino finale) prima del suffisso
  const riferimento = `${corso.slice(0, 70).replace(/-+$/, '')}-${suffisso}`;
  scriviPubblicazione(corso, { ...dati, riferimento });
  return riferimento;
};

// Video da pubblicare, nell'ordine del corso: [{ lezione, titolo, capitolo, file }].
// Con videoUnico un solo video con il titolo del corso. Manca un MP4 → errore con il nome della lezione.
export const videoDaPubblicare = (corso) => {
  const struttura = leggiJson(path.join(cartellaCorso(corso), 'corso.json'));
  let lezioni = lezioniCorso(corso);
  if (struttura.videoUnico) lezioni = lezioni.slice(0, 1);
  return lezioni.map((l) => {
    const file = path.join(l.dir, 'out', `${l.lezione}.mp4`);
    if (!fs.existsSync(file)) throw new Error(`manca il video della lezione "${l.lezione}" (${path.relative(path.dirname(path.dirname(cartellaCorso(corso))), file)}): va prima prodotto`);
    return { lezione: l.lezione, titolo: struttura.videoUnico ? struttura.titolo : l.titolo, capitolo: l.titoloCapitolo, file };
  });
};
