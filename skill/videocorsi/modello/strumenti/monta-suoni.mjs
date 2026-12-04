// Rifà la traccia del video (public/audio/voce.wav) da voce sola, musica ed effetti di suoni.json.
// Uso: node monta-suoni.mjs <slug>
// Da lanciare dopo ogni modifica a suoni.json; render.mjs lo fa comunque da solo prima di ogni render.
import { cartellaLezione, datiRegistro, esci } from './_comune.mjs';
import { montaSuoni } from './suoni.mjs';

const slug = process.argv[2];
if (!slug) esci('uso: node monta-suoni.mjs <slug>');
let esito;
try {
  esito = montaSuoni(cartellaLezione(slug));
} catch (e) {
  esci(e.message);
}
Object.assign(datiRegistro, esito);
console.log(`Traccia montata: ${esito.secondi} s, musica ${esito.musica ?? 'nessuna'}, effetti ${esito.effetti}`);
