// Font del marchio, inclusi nel progetto (@fontsource, licenza OFL-1.1): niente rete durante il render e testo
// uguale su Mac e Windows. I CSS si importano staticamente, quindi l'elenco è chiuso: per aggiungere un font,
// installarlo con `npm install --save-exact @fontsource/<nome>` e importare qui i pesi che esistono davvero
// (i file <peso>.css del pacchetto). Ogni <peso>.css contiene tutti i sottoinsiemi con il loro unicode-range:
// il browser scarica solo quelli dei caratteri usati (latin e latin-ext per l'italiano).
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/600.css';
import '@fontsource/roboto/700.css';
import '@fontsource/roboto/800.css';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/500.css';
import '@fontsource/open-sans/600.css';
import '@fontsource/open-sans/700.css';
import '@fontsource/open-sans/800.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/500.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import '@fontsource/source-sans-3/800.css';
import '@fontsource/titillium-web/400.css';
import '@fontsource/titillium-web/600.css';
import '@fontsource/titillium-web/700.css';
import '@fontsource/titillium-web/900.css';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@fontsource/lato/900.css';

// `load` resta per compatibilità: i CSS sopra sono già nel pacchetto, non c'è nulla da caricare.
const nessunCaricamento = () => {};
const LOADERS: Record<string, { family: string; load: () => void }> = {
  Inter: { family: 'Inter', load: nessunCaricamento },
  Montserrat: { family: 'Montserrat', load: nessunCaricamento },
  Roboto: { family: 'Roboto', load: nessunCaricamento },
  'Open Sans': { family: 'Open Sans', load: nessunCaricamento },
  Poppins: { family: 'Poppins', load: nessunCaricamento },
  'Source Sans 3': { family: 'Source Sans 3', load: nessunCaricamento },
  'Titillium Web': { family: 'Titillium Web', load: nessunCaricamento },
  Lato: { family: 'Lato', load: nessunCaricamento },
};

export const FONT_DISPONIBILI = Object.keys(LOADERS);

export const caricaFont = (nome: string) => {
  const l = LOADERS[nome] ?? LOADERS.Inter;
  l.load();
  return `"${l.family}", "Helvetica Neue", Arial, sans-serif`;
};
