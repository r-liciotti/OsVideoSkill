# OsVideoSkill

Skill **videocorsi** per Claude Code: da un documento o da un'idea fa un videocorso con slide animate e, a scelta,
la voce e l'avatar di HeyGen. Versione di prova, per i colleghi.

## Installazione

In un terminale, con Claude Code già installato:

```
claude plugin marketplace add r-liciotti/OsVideoSkill
claude plugin install videocorsi@videocorsi
```

Poi si apre una sessione nuova di Claude Code e si chiede, per esempio, «Fammi un videocorso da questo documento».
La prima volta la skill prepara da sola una cartella di lavoro (`Documenti/Videocorsi`) con il motore, Chrome e FFmpeg:
qualche minuto, senza permessi di amministratore. Serve Node.js; se manca, la skill spiega come averlo.

Per aggiornare: `claude plugin marketplace update videocorsi`, poi `claude plugin update videocorsi@videocorsi`.

## Contenuto

- `skill/videocorsi/`: la skill (istruzioni, strumenti, modello delle slide).
- `.claude-plugin/marketplace.json` e `skill/.claude-plugin/plugin.json`: i file che la rendono installabile.
- `prova-cliente/`: un documento breve per provarla.

Licenze: vedi `NOTICE` (codice derivato da video-shotcraft, Apache 2.0: `LICENSE-video-shotcraft`).
