# Preparazione: Node.js privato

Da leggere solo quando, nella fase 0, `node --version` non risponde oppure dà una versione sotto la 23.6.
La skill ha bisogno di Node.js per i suoi script. Se manca, se ne scarica **una copia privata** nella cartella
dell'utente: niente installazione nel sistema, niente password, niente permessi di amministratore.

Al cliente si dice soltanto, per esempio: «Mi serve un componente (Node.js) che sul tuo computer non c'è: ne scarico
una copia solo per me, circa 50 MB, senza installare nulla nel sistema. Ci vuole un minuto.»

## Mac

Comandi da eseguire così come sono, in un'unica chiamata Bash (usano solo `curl`, `shasum` e `tar`, che ogni Mac ha):

```bash
set -e
ARCH=$(uname -m); [ "$ARCH" = x86_64 ] && ARCH=x64
BASE=https://nodejs.org/dist/latest-v24.x
DEST="$HOME/Library/Application Support/Videocorsi/node"
TMP=$(mktemp -d)
curl -fsSL "$BASE/SHASUMS256.txt" -o "$TMP/SHASUMS256.txt"
FILE=$(grep -o "node-v24[^ ]*-darwin-$ARCH\.tar\.gz" "$TMP/SHASUMS256.txt" | head -1)
curl -fsSL "$BASE/$FILE" -o "$TMP/$FILE"
(cd "$TMP" && grep " $FILE\$" SHASUMS256.txt | shasum -a 256 -c -)
rm -rf "$DEST" && mkdir -p "$DEST"
tar -xzf "$TMP/$FILE" -C "$DEST" --strip-components 1
rm -rf "$TMP"
"$DEST/bin/node" --version
```

Poi la preparazione si lancia con quel Node, per percorso completo (npm lo trova da solo accanto a Node):

```bash
"$HOME/Library/Application Support/Videocorsi/node/bin/node" "<cartella della skill>/prepara.mjs"
```

e da qui in avanti **ogni** script della skill si lancia allo stesso modo, con
`"$HOME/Library/Application Support/Videocorsi/node/bin/node"` al posto di `node`.

## Windows

Comandi da eseguire così come sono, con PowerShell (`powershell -NoProfile -ExecutionPolicy Bypass -Command "…"`, oppure
salvati in un file `.ps1`):

```powershell
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$base = 'https://nodejs.org/dist/latest-v24.x'
$dest = Join-Path $env:LOCALAPPDATA 'Videocorsi\node'
$tmp = Join-Path $env:TEMP ('videocorsi-node-' + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
Invoke-WebRequest "$base/SHASUMS256.txt" -OutFile "$tmp\SHASUMS256.txt" -UseBasicParsing
$riga = (Select-String -Path "$tmp\SHASUMS256.txt" -Pattern 'node-v24\S*-win-x64\.zip' | Select-Object -First 1).Line
$atteso, $file = $riga -split '\s+'
Invoke-WebRequest "$base/$file" -OutFile "$tmp\$file" -UseBasicParsing
if ((Get-FileHash "$tmp\$file" -Algorithm SHA256).Hash.ToLower() -ne $atteso) { throw 'Il file scaricato non corrisponde (SHA-256 diverso)' }
Expand-Archive "$tmp\$file" -DestinationPath $tmp
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory (Split-Path $dest) -Force | Out-Null
Move-Item (Join-Path $tmp ($file -replace '\.zip$', '')) $dest
Remove-Item $tmp -Recurse -Force
& "$dest\node.exe" --version
```

Poi, con quel Node per percorso completo:

```powershell
& "$env:LOCALAPPDATA\Videocorsi\node\node.exe" "<cartella della skill>\prepara.mjs"
```

e così ogni script della skill, con `"$env:LOCALAPPDATA\Videocorsi\node\node.exe"` al posto di `node`.
Windows ARM non è supportato.

## Se qualcosa non va

Se uno dei comandi fallisce (rete bloccata da un proxy aziendale, SHA-256 diverso, antivirus che blocca il file),
**non** riprovare con altri metodi: guidare il cliente all'installatore ufficiale.

1. Aprire <https://nodejs.org> e scaricare la versione **LTS** (pulsante a sinistra).
2. Aprire il file scaricato e seguire i passi (sul Mac chiede la password del computer: è normale).
3. Chiudere e riaprire Claude Code, poi ripetere la richiesta.

Al cliente non si mostrano gli errori grezzi: si dice cosa non è riuscito in una frase e cosa fare.
