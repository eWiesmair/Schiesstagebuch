# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `main` nach Merge PR #48 (Branch `ccr-fdd8e8f2-otfye9`) | **Status:** `stabil`

## Aktueller Stand
- **HANDOFF-Regel geändert** (PR #48, nur `CLAUDE.md`): `HANDOFF.md` wird in jedem PR als letzter Commit aktualisiert (nach Merge von `main` in den Branch); Befehl „Update HANDOFF.md“ gilt zusätzlich; reine Fragen ohne Code-Änderung → kein Update.
- **Über die App** (PR #46):
  - Karte `#aboutCard` unter „Daten“; Startseite unten Link „Über die App · Stand TT.MM.JJJJ“ (bei Update: „Update verfügbar“), springt zur Karte.
  - Zeigt Version (12-stellige Inhalts-Prüfsumme), Stand (Commit-Datum), Änderung (Kurz-Commit + PR, verlinkt), Update-Status, Datenformat (Einträge v4 · Backup v1 · Datenbank v1), Umgebung (Browser · installiert/Browser/lokale Datei · offline bereit).
  - „Nach Update suchen“: vergleicht mit veröffentlichter `version.json`. Webseite: automatisch bei Start/Rückkehr, max. alle 30 Min., Hinweis `#updateBanner` mit „Neu laden“/„Später“. Lokale Datei: nur auf Knopfdruck gegen `https://ewiesmair.github.io/Schiesstagebuch/version.json`, Button „Webseite öffnen“ + Hinweis zum Ersetzen der Datei.
  - „Infos kopieren“: Text für Fehlermeldungen (Clipboard-API, Ersatz `execCommand`); lokaler Dateipfad wird nicht kopiert.
  - JSON-Backup enthält `appVersion`, `appBuildDate`. PNG-Dialog zeigt Version weiterhin (`#pngAppVersion`, per JS gefüllt).
- Davor (stabil): Rückweg Editor ↔ Ansicht (PR #43), Backup-Erinnerung nach Import (PR #42), Waffensortierung Nachweis (PR #40), Stammdaten über IDs (PR #38).
- Verifiziert: lokal Lint, 210 Unit-Tests, 58 E2E-Tests (Desktop + Pixel 7) auf Stand `main` nach PR #46 (erneut geprüft in PR #48); CI auf PR #46 grün; Screenshots Karte/Startseite/Hinweis (Pixel 7) geprüft.

## Relevante Dateien
- `CLAUDE.md`: Handoff-Protokoll (automatisches Update je PR), Git-/PR-Regeln.
- `scripts/build.mjs`: `BUILD_MARKERS`, `readGitInfo()` (git log -1: Commit, Datum, PR aus „Merge pull request #N“), `buildAll(gitInfo)` → `{ version, html, sw, versionJson }`; schreibt `dist/version.json`.
- `src/index.html`: `<meta name="app-build" data-version/commit/date/pr>`, `#updateBanner`.
- `src/js/core/appinfo.js` (neu): `normalizeBuildInfo`, `describeBuild`, `getUpdateUrl`, `compareBuilds` (current/update/ahead/unknown), `describeEnvironment`, `buildAppInfoText`, `REPO_URL`, `PAGES_URL`.
- `src/js/ui/about.js` (neu): `initAppInfo`, `checkForUpdate({ silent })`, `applyUpdate`, `copyAppInfo`, `renderAboutCard`, `renderUpdateBanner`.
- `src/sw.template.js`: `version.json` am Cache vorbei. `src/js/store.js`: `buildInfo`, `update`, `updateDismissedVersion`.
- `src/views/backup.html` (`#aboutCard`), `home.html` (`#homeAboutLink`), `dialogs.html` (`#pngAppVersion`); `ui/backup.js`, `ui/events.js`, `main.js`, `core/backup.js`; `README.md` (Abschnitt Offline, Struktur).
- Tests: `tests/appinfo.test.js` (neu), `tests/build.test.js`, `tests/backup.test.js`, `e2e/about.spec.js` (neu; lokale Datei mit `page.route`, Webseite über Node-HTTP-Server im Test).

## Entscheidungen & verworfene Ansätze
- Version bleibt Inhalts-Prüfsumme; Commit/Datum/PR werden erst nach der Prüfsumme eingesetzt → reine Doku-Commits (z. B. HANDOFF) ändern die Version nicht. Update-Vergleich über Version, Richtung (`ahead`) über Datum.
- Keine manuelle SemVer-Nummer (Pflege je PR); kein Changelog „Was ist neu“ (Pflegeaufwand) – bei Bedarf nachrüsten.
- Update-Prüfung per `version.json` statt Service-Worker-Events: funktioniert auch für die lokale Datei (GitHub Pages erlaubt CORS).
- Lokale Datei prüft nicht automatisch (lädt ohne Knopfdruck nichts aus dem Internet).
- Karte unter „Daten“ statt eigener Kachel (selten gebraucht).
- `HANDOFF.md` im selben PR wie die Änderung aktualisieren statt separater Doku-PRs (wie #44/#47): HANDOFF hinkte sonst hinterher. Update erst nach Merge von `main` schreiben, sonst Konflikte bei parallelen Sessions (Datei wird komplett überschrieben).
- Bisherige gelten: Druck über Browser-Druckdialog; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge; Merge nur bei grüner CI ohne Konflikte.

## Offene Punkte & bekannte Bugs
- „Über die App“ auf echten Geräten unverifiziert (iPhone-Standalone-Erkennung, Zwischenablage auf iOS, CORS-Abruf aus lokaler Datei gegen echte GitHub-Seite).
- Live-Seite aus Cloud-Umgebung nicht erreichbar (Proxy 403) – Deploy nur über Actions-Status bestätigt.
- Rückweg Editor ↔ Ansicht (PR #43) und Fix PR #42 beim Nutzer auf dem Gerät unverifiziert.
- Behördenkontakte (`authorityLog`) übernehmen `updatedAt` aus Import ungeprüft; nicht druckbar/exportierbar.
- Vor PR #38 umbenannte Stammdaten bleiben unverknüpft (Sammel-Zuordnung offen); Import: umbenannter Datensatz gleicher ID wird nicht übernommen.
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Direkt-Sync, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer-Rückmeldung: „Über die App“ auf Handy und lokaler Datei (Stand, Update-Prüfung, Infos kopieren), dazu PR #42/#43.
- Danach: Sammel-Zuordnung unverknüpfter Namen (falls gewünscht), dann Behördenkontakte als Anhang im Trainingsnachweis drucken.
