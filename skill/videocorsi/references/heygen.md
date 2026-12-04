# HeyGen: voce e avatar

Tutto passa dal connettore MCP di HeyGen già autorizzato nell'account dell'utente. Nessuna chiave in chat o nei file.

## Regole sui consumi (valgono sempre)

- **Prima di generare, serve un riepilogo confermato dall'utente** (fine della fase 1 di SKILL.md).
- **Una generazione per copione approvato.** Dopo un errore o un tempo scaduto **non si ripete da soli**: si spiega cosa è successo e si chiede.
- **Lo stato si controlla, non si rigenera.** Se l'esito di una chiamata è incerto, si guarda lo stato (`get_video`, `get_asset_batch`); non si rifà la creazione.
- **Niente provini di voce** né versioni alternative per scegliere.
- **`forceRegenerate` resta `false`.** La cache di HeyGen evita di ripagare un testo identico.

## Costi, da spiegare all'utente in parole semplici

| Cosa | Su cosa pesa | Indicazione |
|---|---|---|
| Voce (`create_speech_without_player`) | crediti HeyGen | circa 3,3 crediti al minuto di voce (misura del 30/10/2026); una chiamata per scena |
| Avatar III, Avatar 6 Turbo, Avatar 6 Pro | crediti HeyGen | da `strumenti/tariffe.json`; un livello non ancora misurato è «da misurare» |

I numeri li calcola `node strumenti/stima.mjs <corso>` per la durata del corso: voce, avatar del livello scelto, totale e
costo di ogni livello. Sono stime, non il listino ufficiale: vanno presentate così. Con un livello «da misurare» il
totale è «almeno N». Il saldo si legge con `get_current_user` e si mostra al cliente prima della conferma.

## Scelta della voce

- **L'utente vuole ascoltare e scegliere.** `choose_voice` con `language: "it"` (e il genere, se indicato) apre un selettore con anteprime. Dire all'utente di usare **"Add to chat"**, non "Create speech": il selettore chiederebbe una sola sintesi, mentre qui ne serve una per scena.
- **L'utente delega la scelta.** `list_voices` con `language: "it"` e `limit` 10–20. Proporre 3–4 voci con nome, genere e `default_engine`. Scartare le voci senza un `default_engine` utilizzabile.
- **Cosa salvare.** In `piano.voce` vanno `voiceId`, `nome`, `language: "it"`, `speed` (1 = normale; 0.95 per un tono più posato).

## Voce: una chiamata per scena

Per ogni scena, tutte nello stesso messaggio (in parallelo), una chiamata `create_speech_without_player` con questi parametri:

| Parametro | Valore |
|---|---|
| `text` | `scena.testo`, identico al piano approvato (con gli eventuali `<break time="0.6s"/>`) |
| `voiceId` | `piano.voce.voiceId` |
| `language` | `"it"` |
| `speed` | `piano.voce.speed` |
| `engine` | **omesso**: usa il motore predefinito della voce; si imposta solo se l'utente lo chiede espressamente |
| `inputType` | `"text"` (predefinito; i tag break funzionano anche così) |

Si usa la versione *without_player* perché le clip sono parte di un flusso e non vanno ascoltate una per una in chat.

La risposta contiene `audio_url`, `duration` (in secondi) e, se disponibili, i tempi di **tutte** le parole in `word_timestamps` (`[{"word": "Formare", "start": 0.256, "end": 0.597}, …]`). Scrivere **subito** `corsi/<corso>/<lezione>/audio/heygen.json`:

```json
{
  "S01": {
    "audio_url": "https://…",
    "duration": 17.42,
    "engine": "orca",
    "request_id": "…",
    "tempiParole": true,
    "tempi": [["Formare", 0.256], ["il", 0.683], ["personale", 0.768], ["di", 1.237], ["un'azienda", 1.365], …]
  }
}
```

- `tempi`: **tutti** gli elementi di `word_timestamps`, nell'ordine della risposta, come coppie `[word, start]`. Si saltano solo i marcatori come `<start>` e `<end>`. Si copiano parola e `start` così come sono: non serve riscriverli come nel copione, perché il montaggio li abbina da solo alle parole del copione.
- Così ogni parola del copione ha il suo tempo reale, non solo le parole chiave. È importante: gli agenti agganciano le animazioni anche a parole che non sono nelle `parole` del piano, e con tempi stimati quegli agganci sbagliano fino a ±1 s.
- `monta-audio.mjs` segnala le scene in cui meno dell'80% delle parole del copione trova un tempo. Di solito succede perché il testo inviato non era identico al piano, oppure perché `tempi` è stato copiato solo in parte.
- Se la risposta non ha i tempi delle parole: `"tempiParole": false, "tempi": []`. Il montaggio li stima in proporzione alla lunghezza delle parole, meno preciso ma utilizzabile.
- Formato vecchio, ancora accettato: `chiavi` con i tempi delle sole parole chiave. Il montaggio lo usa solo se manca `tempi`.
- Poi, subito: `node strumenti/scarica-audio.mjs <corso>/<lezione>`, perché gli indirizzi possono scadere. Lo script avvisa se la durata reale differisce da quella dichiarata.
- Poi `node strumenti/monta-audio.mjs <corso>/<lezione>`. Produce la traccia del video e quella per l'avatar, e riscrive `timeline.json` con i tempi reali.

Se una scena fallisce, le altre restano valide. Si chiede all'utente se rigenerare solo quella.

## Avatar (solo se scelto)

### Scelta

1. `list_avatars` apre la galleria. Partire dagli avatar privati; per quelli pubblici, `ownership: "public"`. La chiamata si fa **una volta sola**: si sfoglia dentro la galleria. **È l'utente a scegliere l'aspetto (look)**, non Claude.
2. Con l'ID del look scelto, `get_avatar_look` per leggere:
   - `supported_api_engines`, per sapere quali motori si possono usare;
   - se il look supporta lo sfondo trasparente (matting).
3. Il livello (motore) l'ha scelto il cliente nella fase 1 (`corso.json` → `avatar`): `avatar_iii` (Avatar III, il
   più economico), `heygen-avatar-6-turbo` (Avatar 6 Turbo), `heygen-avatar-6` (Avatar 6 Pro, il più naturale).
   Se il look scelto non lo supporta (`supported_api_engines`), dirlo al cliente con il costo dei livelli possibili e
   farlo scegliere. Salvare `piano.avatarHeygen` = {avatarId (ID del **look**), nome, engine, trasparente} in ogni lezione.

### Caricare la voce montata

L'avatar deve muovere le labbra sulla **stessa** traccia del video, `public/audio/voce-heygen.mp3`. Contiene già sigla, pause e chiusura in silenzio e parte dal frame 0.

1. Leggere i dati del file:
   ```bash
   node strumenti/carica-heygen.mjs info corsi/<corso>/<lezione>/public/audio/voce-heygen.mp3
   ```
   Restituisce `filename`, `content_type` (`audio/mpeg`), `size_bytes` e `checksum_sha256`.
2. `create_asset_upload_batch` con `files: [{filename, content_type, size_bytes, checksum_sha256}]` e `title: "<corso>/<lezione> voce"`. La risposta dà `batch_id`, un `upload_url` e le intestazioni da usare.
3. Inviare il file:
   ```bash
   node strumenti/carica-heygen.mjs put corsi/<corso>/<lezione>/public/audio/voce-heygen.mp3 "<upload_url>" "Content-Type: audio/mpeg"
   ```
   Passare tutte le intestazioni restituite, una per argomento.
4. `complete_asset_batch` con `batchId`.
5. `get_asset_batch` finché l'elemento è `completed`. Il suo `video_id` è in realtà l'**asset_id** dell'audio.

### Generare

`create_video_from_avatar` con questi parametri:

| Parametro | Valore |
|---|---|
| `avatarId` | `piano.avatarHeygen.avatarId` |
| `audioAssetId` | l'asset_id del punto precedente (mai `script`: il testo è già audio) |
| `aspectRatio` | `"9:16"` per entrambe le posizioni: la colonna a lato è 640×1080 (0,59) e il motore lo adatta a tutta altezza; il riquadro d'angolo è 360×480 e il motore tiene la parte alta (testa e spalle) |
| `fit` | `"cover"` |
| `resolution` | `"1080p"` |
| `engine` | `{"type": piano.avatarHeygen.engine}` |
| `outputFormat` | `"webm"` se `trasparente`: lo sfondo è trasparente e **non si passa `background`** |
| `background` | se non trasparente: `{"type": "color", "value": brand.avatarSfondo}` (con `outputFormat` predefinito mp4) |
| `title` | `"<titolo della lezione> – avatar"` |

**Non chiamare `show_video`.** L'avatar è un pezzo del montaggio, non il risultato finale.

### Attendere

- Controllare `get_video` ogni 30 secondi, fino a 20 minuti. Non usare `sleep` nella shell: usare ScheduleWakeup o Monitor, oppure lavorare sulle scene nel frattempo.
- **Se fallisce:** riportare `failure_message` all'utente e **non rigenerare** senza un suo sì.
- **Dopo 20 minuti ancora in lavorazione:** dirlo all'utente e ricontrollare più tardi, senza ricreare il video.
- **Se completato:** scaricarlo subito.
  ```bash
  node strumenti/scarica-avatar.mjs <corso>/<lezione> "<video_url>" [--trasparente]
  ```
  Lo script confronta la durata con la timeline: avvisa se la differenza supera 1,5 s.

## Se il copione cambia dopo la generazione

- **Cambia una scena:**
  - rigenerare solo quella voce (una chiamata, da confermare);
  - aggiornare `heygen.json`;
  - lanciare `scarica-audio.mjs`, poi `monta-audio.mjs`.
- **Con l'avatar:** la traccia complessiva è cambiata, quindi **l'avatar va rigenerato per intero**, con altri crediti. `monta-audio.mjs` scollega da solo il vecchio avatar se la durata totale cambia. Dirlo all'utente **prima** di procedere.
