# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/focused-edison-gd7khu` (PR „Cloud & Datenbank: Bereiche zugeklappt, Kopf wie Funktionen“, Basis main nach #138) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen → „Cloud & Datenbank“** (Nutzerwunsch, Konzept-Karte freigegeben: 1A, 2A, 3A). Nur Oberfläche, Datenstruktur unberührt (DB/Backup/Sync).
  - `#backupCloud` und `#backupDb` starten **zugeklappt**, bei jedem Öffnen der Seite (Unterpunkte wie bisher zugeklappt).
  - **Sprünge** (Sync-Abzeichen `#syncBadge`, Geräte-Link `showCloudSettings`) öffnen die Seite mit **aufgeklapptem Cloud-Abgleich**: `switchView('backup:cloud', { openSection: 'backupCloud' })` → `applySettingsPage(page, { openSection })`.
  - **Kopf wie Funktionen-Zeilen:** Titel + Untertitel („Cloud-Abgleich“ / „Verschlüsselt über Firebase“; „Datenbank“ / „Dieses Gerät · Tagebuch & Stammdaten“), Pille, grauer Pfeil rechts. Kopf „Datenbank“ weiter ohne Pille (2A).
  - Karte der Bereiche: `CARD_CLASSES` = `rounded-xl bg-tactical-950 border border-white/10` (vorher `rounded-2xl bg-tactical-900 p-4`); Bodies `px-3 pb-3`. Innen alle Hintergründe 950↔900 getauscht (Unterkarten, Eingabefelder, Tabellenkopf + Summenzeile in `ui/cloudSync.js`), Symbol-Kästen `bg-tactical-800`.
- **Aus #138:** Arbeitsweise in `CLAUDE.md` (Rückfragen, PNG-Konzept-Karte vor Umsetzung, Screenshots vorher/nachher). **Aus #136/#135:** Funktionen-Seite als Klapp-Karten, Hub-Zeile „Funktionen“ ohne Pille.
- Verifiziert (dieser PR): Lint, 523 Unit-Tests (inkl. `dataConsistency`), E2E 156 (desktop + pixel7), `npm run test:firebase` (11 E2E inkl. Sync-Abzeichen → `#cloudStepReady` sichtbar, Geräte-Link). Screenshots vorher/nachher aus der echten App (Pixel 7).

## Relevante Dateien
- `src/js/ui/settingsNav.js`: `applySettingsPage(page, { openSection })`; Mehrbereichs-Seiten starten zugeklappt; `fromChildInfo` behält Klapp-Zustand komplett.
- `src/js/ui/editor.js`: `switchView(..., { openSection })` reicht an `applySettingsPage` durch.
- `src/js/ui/cloudSync.js` (Sync-Abzeichen), `src/js/ui/deviceLink.js` (`showCloudSettings`): öffnen mit `openSection: 'backupCloud'`.
- `src/views/backup.html`: Köpfe `#backupCloud`/`#backupDb` im Zeilenstil, Hintergründe innen getauscht.
- `e2e/backup.spec.js`: prüft zugeklappten Start, unabhängiges Aufklappen; `openSection` klappt über `[aria-controls="<id>Body"]` auf.
- `e2e-firebase/cloud.spec.js`: `gotoSettingsPage('cloud')` klappt `backupCloud` auf; `expandCloudItem` per `aria-controls`.
- `README.md`, `docs/Firebase-Sync-Konzept.md` (§11): Seite/Bereiche beschrieben.

## Entscheidungen & verworfene Ansätze
- Mehrbereichs-Seiten (derzeit nur `cloud`) starten zugeklappt; Einzelbereichs-Seiten zeigen den Bereich offen ohne Kopf.
- Sprünge in die Cloud-Einstellungen öffnen gezielt „Cloud-Abgleich“ (Nutzer landet direkt bei Sync/Einrichtung); Zustand wird nicht über Seitenwechsel gemerkt.
- Kopf „Datenbank“ ohne Pille (keine doppelte Datensatz-Anzahl).
- Abstand zwischen den zwei Karten bleibt 16 px (`#settingsPages space-y-4`; 10 px wie Funktionen hätte die Ränder aller Seiten verschoben).
- Bisherige gelten: Konzept-Karte vor Umsetzung; Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Cloud-Seite in neuer Optik am echten Handy und im eingerichteten Zustand (Menüpunkte, Formulare) nur per E2E/Emulator geprüft, nicht per Screenshot.
- Funktionen-Seite (#135) am echten Handy ungeprüft.
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter). Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln um. Desktop: keine Liste/Detail-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, „Cloud & Datenbank“ am Handy prüfen (zugeklappt, Optik wie Funktionen; Tippen aufs Sync-Symbol öffnet Cloud-Abgleich).
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.
