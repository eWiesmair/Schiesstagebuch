# HANDOFF
- **Datum:** 2026-12-19 | **Branch/Tag:** `claude/youthful-edison-dmuepj` (PR „Abgleich-Dialog Stammdaten-Datei/Vorlage“, PR 2 von 3, Basis main nach #193) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Abgleich-Dialog für Stammdaten-Datei und Vorlage (PR 2 von 3, Nutzer „wie empfohlen A“, 2026-12-19):**
  - `core/importPlan.js` (neu): gemeinsame Vergleichslogik für Backup und Stammdaten-Datei – `FIELD_LABELS`/`SHARE_FIELD_LABELS`, `fieldLabel`, `formatValue` (Namen statt IDs für Waffe, Optik, Munition, jetzt auch Scheibe `targetId`), `formatShareValue`, `describeChanges`, `same`, `byStatus` (neu → geändert → ergänzt → Name vergeben → gleich → nur hier), `onlyLocalItem`, `describePlanCounts`.
  - `planSharedImport(current, parsed, where)`: Zeilen „Nur hier“ (`fehlt in der Datei` / `fehlt in der Vorlage`, nicht wählbar, bleiben) für eigene Datensätze ohne gleiche ID und ohne gleichen Namen in der Datei; Liste sortiert wie beim Backup.
  - Zählzeile überall `describePlanCounts` („1 neu · 1 geändert · 1 nur auf diesem Gerät“, Nullen entfallen); Standard in `ui/sharedImport.js`, Backup nutzt ihn mit. `describeSharedImport` = dieselbe Zählung.
  - „Datei enthält keine Stammdaten“ prüft jetzt `incoming` statt `items` (sonst zählten „Nur hier“-Zeilen).
  - Entfernt: `describeRestorePlan` (`backupPlan.js`), `describeRecordChanges` und Feld-/Werthelfer in `share.js` (→ `importPlan.js`).
  - Unverändert: E1 (geänderte vorausgewählt), Zuordnung ID → Name, private Vereinsfelder nicht geteilt.
  - Verifiziert: Lint, 785 Unit-Tests (neu in `tests/share.test.js`: „Nur hier“, Scheibenname), E2E 237 + 1 übersprungen (`share.spec.js` prüft „Nur hier“ bei der Vorlage), `npm run test:firebase` 14+14, Screenshot vorher/nachher.
- **#193 3.4 Dialoge einheitlich:** `ui/modal.js` (`showModal(id, { dismiss })`, `hideModal`, `dismissTopModal`, `hasOpenModal`) für alle 13 Fenster; Hintergrund schließt nichts; ✕ oben rechts (`.modal-close`); Rückfrage ✕/Escape/Zurück = Abbrechen; Zurück-Taste über `whenHistorySettled(dismissTopModal)`; Fokus zurück auf den öffnenden Knopf.
- **#192 Abgleich-Dialog JSON-Backup (PR 1 von 3):** `core/backupPlan.js` (`planBackupRestore`, `applyRestoreSelection`); Status neu/„Backup neuer“ (angehakt), „Gerät neuer“/„Unterschied“ (nicht), gleich, Nur hier, Name vergeben, Ergänzt; nichts gelöscht; Messpunkte + MantisX-Löschliste immer ergänzt; Backup-Format 2 mit `changedAt`.
- **#191** Scheiben-Kaliber 4–13 mm (fehlend = 9). **#190** Exporte nur bei Bedarf. **#189 3.7** PNG-Speichern wie Backup. **#188 3.6** `bind<Bereich>Events()`.
- **#187 D** `core/canvas/style.js`. **#186 E** Begriff „Eintrag“, `.field-label`/`.field-input`. **#185 C** `MASTER_LISTS`. **#184 B** `core/util.js`, `ui/persist.js`.
- **#183/#182** Löschen über `deleteWithUndo`. **#179 E4** Schnappschuss vor jedem Import. **Ballistik Phase 0–3** (#160–#175).

## Relevante Dateien
- `src/js/core/importPlan.js` (neu), `src/js/core/share.js` (`planSharedImport` mit „Nur hier“, `mergeSharedList` mit `refs`/`matchedId`/`sub`), `src/js/core/backupPlan.js` (nutzt `importPlan.js`).
- `src/js/ui/sharedImport.js` (Standard-Zählzeile), `src/js/ui/backup.js` (`importSharedMasterData`: `where`, Leer-Prüfung über `incoming`).
- `tests/share.test.js`, `tests/backupPlan.test.js`, `e2e/share.spec.js`, `e2e/ammo.spec.js`.
- Doku: README (Stammdaten übernehmen, Dateiübersicht), `docs/Speicherkonzept.md` (Ebene 4, Stammdaten speichern), `docs/Code-Analyse.md` (3.1 Datei/Vorlage ✅).
- Aus #193: `src/js/ui/modal.js`, `ui/dialogs.js`, `ui/backButton.js`, `ui/navHistory.js`, `src/views/dialogs.html`.

## Entscheidungen & verworfene Ansätze
- **Abgleich (Nutzer 2026-12-19):** grundsätzlich keine automatische Entscheidung bei Backup/Stammdaten-Datei/Vorlage/Cloud; MantisX/Laser-Import außen vor. Häkchen je Datensatz + „Alle/Keine“; Löschungen nie vorausgewählt; technische Listen immer vereinigt.
- E1: Datei/Vorlage – geänderte vorausgewählt (Datei maßgeblich). E2: Messpunkte immer zusammenführen. E3: „Jetzt abgleichen“ nur mit Hochladen → kein Dialog. E4: Änderungszeiten ins Backup (Format 2).
- „Nur hier“ bei der Datei: ein gleichnamiger Datensatz der Datei zählt als vorhanden, auch bei „Name vergeben“ (sonst stünde derselbe Name doppelt da).
- Keine Datenstruktur geändert (kein neuer Meta-Schlüssel, kein Sync-/Backup-Format) → DB, Sync, Firebase-Doku unberührt.
- **Fenster (3.4):** immer `showModal`/`hideModal`, ✕ `class="modal-close"`, kein Backdrop-Klick. Verworfen: Schließen per Hintergrund (1C), Rückmeldung beim Tippen daneben (E2 A).
- Verworfen: „neuester gewinnt“ beim Backup-Import, eigener V4-Dialog, Rückfrage „Backup importieren?“ nach dem Dialog.
- Konzept-Entwurf (privat): https://claude.ai/artifact/MZps3gCsUCeLKZLUcU1f2F
- Bisherige gelten: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **PR 3 (offen):** Cloud – Journal merkt Cloud-Stand beim letzten Abgleich; „beide geändert“/Cloud-Löschung erkennen; Dialog bei „Jetzt abgleichen“ (außer nur Hochladen); automatischer Abgleich lässt nur strittige Datensätze warten; `e2e-firebase/`. Bis dahin Cloud unverändert „neuester gewinnt“.
- **Code-Analyse:** 3.5 Formulare (besprechen); Kommentare/Testnamen teils noch „Aktivität“.
- **Startseite + Zurück-Taste:** kein Verlaufseintrag dahinter → Zurück verlässt die App, auch bei offenem Fenster (Escape/✕ gehen). Lösung nicht entschieden.
- Hinweistext im Stammdaten-Dialog sagt auch bei der Vorlage „Stand der Datei“.
- Abgleich-Dialog, PNG-Teilen-Menü, Toast-Rückgängig, Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, Kontowechsel-Dialog nicht am echten Handy geprüft.
- Kein Schnappschuss vor Cloud-Einspielen. Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4).
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR genähert, Sehfeld Constantine geschätzt. „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI grün. MantisX-Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- PR 3 des Abgleich-Dialogs (Cloud) mit Konzept-Karte zu den offenen Detailfragen, oder 3.5 Formulare / Startseite + Zurück-Taste besprechen.
