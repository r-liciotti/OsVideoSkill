// Crea la cartella di un nuovo corso, diviso in capitoli e lezioni, e vi copia logo e documenti.
// Uso: node nuovo-corso.mjs <corso> --logo <file> --struttura <file.json> [--documenti <file> <file> …]
//   --struttura: { titolo, metodo: 'B'|'C'|'D', videoUnico: true|false, capitoli: [{ titolo, lezioni: [{ id, titolo }] }] }
//                (con videoUnico un solo capitolo con una sola lezione; id delle lezioni: minuscole, numeri e trattini)
// Risultato: corsi/<corso>/corso.json, corsi/<corso>/input/ (i documenti, comuni a tutte le lezioni) e, per ogni lezione,
//            corsi/<corso>/<lezione>/{public/logo.<ext>, public/audio/, scene/, audio/, out/}
import fs from 'node:fs';
import path from 'node:path';
import { RADICE, cartellaCorso, erroriStruttura, esci, leggiJson, scriviJson } from './_comune.mjs';

const args = process.argv.slice(2);
const corso = args[0];
const dir = cartellaCorso(corso);
const val = (k) => (args.indexOf(k) > 0 ? args[args.indexOf(k) + 1] : null);
const logo = val('--logo');
const fileStruttura = val('--struttura');
const iDoc = args.indexOf('--documenti');
const documenti = [];
if (iDoc > 0) for (const a of args.slice(iDoc + 1)) { if (a.startsWith('--')) break; documenti.push(a); }

if (!logo) esci('serve --logo <file> (png, svg, jpg o webp)');
if (!fs.existsSync(logo)) esci(`logo non trovato: ${logo}`);
const ext = path.extname(logo).toLowerCase();
if (!['.png', '.svg', '.jpg', '.jpeg', '.webp'].includes(ext)) esci(`formato logo non supportato: ${ext}`);
if (!fileStruttura) esci('serve --struttura <file.json> con capitoli e lezioni');
const struttura = leggiJson(fileStruttura);
const errori = erroriStruttura(struttura);
if (errori.length) esci(`struttura del corso non valida:\n  - ${errori.join('\n  - ')}`);
if (fs.existsSync(path.join(dir, 'corso.json'))) esci(`il corso "${corso}" esiste già: scegli un altro nome o lavora su quello`);
for (const d of documenti) if (!fs.existsSync(d)) esci(`documento non trovato: ${d}`);

fs.mkdirSync(path.join(dir, 'input'), { recursive: true });
for (const d of documenti) fs.copyFileSync(d, path.join(dir, 'input', path.basename(d)));
const lezioni = struttura.capitoli.flatMap((c) => c.lezioni);
for (const l of lezioni) {
  const dl = path.join(dir, l.id);
  for (const sub of ['public/audio', 'scene', 'audio', 'out']) fs.mkdirSync(path.join(dl, sub), { recursive: true });
  fs.copyFileSync(logo, path.join(dl, 'public', `logo${ext}`));
}
scriviJson(path.join(dir, 'corso.json'), struttura);

console.log(`Corso creato in ${path.relative(RADICE, dir)}: ${struttura.capitoli.length} capitoli, ${lezioni.length} lezioni (metodo ${struttura.metodo}${struttura.videoUnico ? ', video unico' : ''})`);
console.log(`  logo: public/logo${ext} in ogni lezione`);
console.log(`  documenti: ${documenti.length ? documenti.map((d) => path.basename(d)).join(', ') : 'nessuno'}`);
