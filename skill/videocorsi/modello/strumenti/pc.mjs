// Informazioni sul computer per il report di controllo: modello, processore, RAM, schede grafiche, sistema.
// Lette dal sistema (PowerShell su Windows, system_profiler sul Mac), mai scritte a mano. Niente numeri di serie,
// nomi utente o identificativi: solo ciò che serve a capire la velocità dei render.
// informazioniPc() non lancia mai: se il sistema non risponde restano i dati di Node (processore, RAM, sistema).
import { spawnSync } from 'node:child_process';
import os from 'node:os';

const testo = (v) => (v == null ? '' : String(v).trim());
const elenco = (v) => (Array.isArray(v) ? v : v ? [v] : []);

// Dati di Node, uguali ovunque: la base quando il sistema non dice di più.
export function daNode() {
  return {
    modello: '',
    cpu: `${testo(os.cpus()[0]?.model) || 'sconosciuto'} (${os.cpus().length} thread)`,
    ramGB: Math.round(os.totalmem() / 2 ** 30),
    sistema: `${os.type()} ${os.release()} (${process.arch})`,
    schede: [],
  };
}

// Oggetto scritto dal comando PowerShell di WINDOWS qui sotto (una scheda sola arriva come oggetto, non come elenco).
export function daWindows(d) {
  const base = daNode();
  const conti = [d.core && `${d.core} core`, d.thread && `${d.thread} thread`].filter(Boolean).join(', ');
  return {
    modello: [testo(d.produttore), testo(d.modello)].filter(Boolean).join(' '),
    cpu: d.cpu ? `${testo(d.cpu)}${conti ? ` (${conti})` : ''}` : base.cpu,
    ramGB: Number(d.ramGB) || base.ramGB,
    sistema: [testo(d.sistema), testo(d.versione)].filter(Boolean).join(' ') || base.sistema,
    schede: elenco(d.schede).map((s) => ({ nome: testo(s.nome), driver: testo(s.driver) })).filter((s) => s.nome),
  };
}

// JSON di `system_profiler SPHardwareDataType SPDisplaysDataType -json` e versione di macOS (sw_vers).
export function daMac(d, versione) {
  const base = daNode();
  const h = d.SPHardwareDataType?.[0] ?? {};
  const ram = Number.parseInt(testo(h.physical_memory), 10);
  return {
    modello: [testo(h.machine_name), h.machine_model ? `(${testo(h.machine_model)})` : ''].filter(Boolean).join(' '),
    cpu: testo(os.cpus()[0]?.model) ? base.cpu : testo(h.chip_type || h.cpu_type) || base.cpu,
    ramGB: Number.isFinite(ram) ? ram : base.ramGB,
    sistema: versione ? `macOS ${versione}` : base.sistema,
    schede: elenco(d.SPDisplaysDataType).map((s) => ({ nome: testo(s.sppci_model), driver: '' })).filter((s) => s.nome),
  };
}

const WINDOWS = [
  '$c = Get-CimInstance Win32_ComputerSystem; $p = @(Get-CimInstance Win32_Processor); $o = Get-CimInstance Win32_OperatingSystem;',
  '[pscustomobject]@{ produttore = $c.Manufacturer; modello = $c.Model; cpu = $p[0].Name;',
  ' core = ($p | Measure-Object NumberOfCores -Sum).Sum; thread = ($p | Measure-Object NumberOfLogicalProcessors -Sum).Sum;',
  ' ramGB = [math]::Round($c.TotalPhysicalMemory / 1GB); sistema = $o.Caption; versione = $o.Version;',
  ' schede = @(Get-CimInstance Win32_VideoController | ForEach-Object { [pscustomobject]@{ nome = $_.Name; driver = $_.DriverVersion } }) }',
  '| ConvertTo-Json -Depth 3 -Compress',
].join(' ');

const esegui = (comando, args) => {
  const r = spawnSync(comando, args, { encoding: 'utf8', timeout: 20_000, windowsHide: true });
  if (r.status !== 0 || !r.stdout) throw new Error(`${comando} non ha risposto`);
  return r.stdout;
};

export function informazioniPc() {
  try {
    if (process.platform === 'win32') return daWindows(JSON.parse(esegui('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WINDOWS])));
    if (process.platform === 'darwin') {
      return daMac(JSON.parse(esegui('system_profiler', ['SPHardwareDataType', 'SPDisplaysDataType', '-json'])), testo(esegui('sw_vers', ['-productVersion'])));
    }
  } catch { /* il report non deve fermarsi per questo */ }
  return daNode();
}
