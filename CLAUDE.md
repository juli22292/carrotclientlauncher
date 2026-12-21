# CLAUDE.md – CarrotClientLauncher

Diese Regeln gelten nur für dieses Repository: **juli22292/carrotclientlauncher** (Standardbranch `main`).

## Veröffentlichen auf GitHub

Änderungen am Launcher werden ausschließlich über den Quellcode-Upload veröffentlicht:

1. Änderungen lokal machen und testen (`npm test`).
2. `node scripts/upload-source.cjs --message "<Commit-Nachricht>"`
   packt die lokalen Dateien als `launcher-src.tgz` und pusht genau einen Commit, der nur dieses Archiv enthält,
   auf einen neuen temporären Branch `upload/<Zeitstempel>`. Mit `--dry-run` zuerst prüfen, was hochgeladen würde.
3. Der Workflow `.github/workflows/unpack.yml` prüft das Archiv, entpackt es auf dem aktuellen Stand von `main`,
   entfernt es wieder, erfasst alle Änderungen mit `git add -A`, committet als `github-actions[bot]` und pusht auf `main`.
   Danach löscht er den temporären Branch. Hat sich `main` inzwischen geändert, wird nichts veröffentlicht.
4. Nach dem erfolgreichen Lauf lokal `node scripts/upload-source.cjs --sync` ausführen.

Nie direkt auf `main` pushen. Ein Upload mit geänderter Version in `package.json` startet automatisch den
Windows-Release. Releases, Tags und Installer liegen in diesem Repository und werden nur vom Release-Workflow angelegt. Die Version nur erhöhen, wenn Julian einen Release will.

Dateien unter `.github/workflows/` und `.github/unpack-rules.json` sind vom Upload ausgeschlossen
(GitHub erlaubt dem Workflow-Token keine Workflow-Änderungen). Solche Änderungen nur nach Rückfrage pushen.

## Commit-Identität

- Jeder dauerhafte Commit auf `main` hat als Autor und Committer
  `github-actions[bot] <41898283+github-actions[bot]@users.noreply.github.com>` (wie bei Therealflutlup/novara-client).
  Diese Adresse genau so lassen, sie wird absichtlich keinem GitHub-Konto zugeordnet.
- Auch der Archiv-Commit auf dem temporären Branch nutzt diese Identität.
- Niemals die globale Git-Konfiguration ändern und niemals eine persönliche E-Mail-Adresse verwenden.
- Keine `Co-authored-by`-Zeilen und keine Hinweise auf KI-Systeme in Commits, Pull Requests oder Release-Texten.

## Grenzen

- Nur dieses Repository und den richtigen Branch verwenden. Keine Änderungen an anderen GitHub-Repositories.
- Keine Secrets, privaten Dateien oder lokalen Zugangsdaten veröffentlichen (`.env*`, Schlüssel, `account.bin`,
  `launcher.json`, Profile, Logs). Die Ausschlussliste steht in `.github/unpack-rules.json`.
- Die Commit-Historie nie eigenmächtig umschreiben: kein Force-Push, kein Rebase oder Amend veröffentlichter
  Commits, kein Verschieben von Tags ohne ausdrückliche Zustimmung von Julian.
- Vor jedem Push den Remote-Stand holen (`git fetch`). Das Upload-Skript bricht ab, wenn GitHub Commits hat,
  die lokal fehlen; dann erst synchronisieren statt zu überschreiben.
- Bestehende Änderungen, auch nicht committete, nie verwerfen oder überschreiben.
- Branch-Protection- und Repository-Einstellungen nicht eigenmächtig ändern.
