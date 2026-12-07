# Schießtagebuch & Grafik-Generator

Single-File Web-App (`Schiesstagebuch.html`) zum Erfassen von Schießtrainings und zum Erzeugen einer
Ergebnisgrafik im Format 1920×1080 (PNG).

## Benutzung

Online über GitHub Pages: <https://ewiesmair.github.io/Schiesstagebuch/>

**Am Handy als App (offline):** Seite einmal online öffnen, dann iPhone: *Teilen → Zum Home-Bildschirm*,
Android: *Chrome-Menü → App installieren*. Danach startet sie vom Home-Bildschirm auch ohne Internet.

Oder lokal: `Schiesstagebuch.html` im Browser öffnen – keine Installation, kein Server und **keine
Internetverbindung** nötig. Die Datei kann z. B. aufs Handy kopiert und dort direkt geöffnet werden.
Alle Daten bleiben lokal im Browser (IndexedDB). Über **Daten → JSON-Backup** lassen sie sich
sichern und auf ein anderes Gerät übertragen.

**Achtung:** GitHub-Seite und lokale Datei haben **getrennte** Datenbanken (ebenso jeder Browser).
Details und geplante Verbesserungen: [docs/Speicherkonzept.md](docs/Speicherkonzept.md).

## Funktionen

- **Treffer erfassen:** frei wählbarer Ablauf (1–20 Runden × 1–20 Schuss, z. B. 10 × 5 oder 4 × 3),
  Ringwertung mit wählbarem Höchstwert (0–10, 0–11, 0–5 … inkl. X) oder IPSC (A/C/D/M, Minor/Major),
  Touch-Tastenfeld und Tastatursteuerung (0–9, T = 10, E = 11, X)
- **Training oder Bewerb:** Art des Eintrags wählbar, in Grafik, Tagebuch, Filtern und CSV sichtbar
- **Bewerbsdaten:** Name und Platzierung (Platz x von y) erscheinen in der Grafik; der Bewerbsbericht
  („wie ist es gelaufen?“) lässt sich als eigenes PNG im gleichen Design exportieren
- **Grafik-Generator:** Live-Vorschau und PNG-Export/Teilen mit Waffe, Distanz, Datum, Waffen- und Zieltyp-Icon
- **Eigene Waffen:** keine vorgegebene Liste – jeder legt seine Waffen selbst an (Start komplett leer)
- **Munitions-Datensätze:** Hersteller, Kaliber, Geschosstyp, Gewicht (gr) und Bemerkung einmal anlegen und
  wiederverwenden; passende Munition zum Kaliber der Waffe wird zuerst angezeigt
- **Tagebuch:** Suche, Filter, Sortierung, Laden älterer Trainings, Vorlage für neues Training
- **Statistik:** Kennzahlen, Leistungsverlauf (Leistung %, Gesamt, Ø/Schuss) mit Trendlinie,
  Einschätzung „besser / gleichbleibend / schlechter“ und Schussbelastung je Waffe
- **Daten:** JSON-Backup (am Handy über das Teilen-Menü), Import mit Zusammenführen und Vorschau, CSV-Export,
  Backup-Erinnerung, Speicherort-/Schutzanzeige, Angebot „Backup & Grafik“ nach dem Speichern,
  optionale Direkt-Synchronisierung in eine lokale Datei (Desktop)

## Offline & Abhängigkeiten

`Schiesstagebuch.html` ist vollständig eigenständig: JavaScript, CSS (Tailwind) und die Schriften
Inter und Barlow Condensed (SIL Open Font License) sind eingebettet. Zur Laufzeit wird nichts aus dem
Internet geladen.

## Entwicklung

Der Quellcode liegt aufgeteilt in `src/`; `Schiesstagebuch.html` wird daraus **erzeugt** und nicht
direkt bearbeitet.

```bash
npm install        # einmalig (Node.js 20+)
npm run build      # src/ -> Schiesstagebuch.html (Single-File)
npm test           # Unit-Tests (Vitest)
npm run lint       # ESLint
npm run check      # prüft, ob Schiesstagebuch.html und sw.js zum Quellcode passen
```

Nach einer Änderung in `src/` immer `npm run build` ausführen und die neue `Schiesstagebuch.html`
mit committen. Die GitHub Action (`.github/workflows/ci.yml`) führt Lint, Tests und `check` aus.

### Struktur

```
src/
  index.html          HTML-Gerüst mit Platzhaltern für CSS und JS
  styles.css          Tailwind-Einstieg + eigene Styles
  js/
    main.js           Start: Datenbank öffnen, Zustand wiederherstellen
    store.js          gemeinsamer UI-Zustand
    core/             reine Logik ohne DOM – per Unit-Tests abgedeckt
      constants.js    Presets, Farben, Wertungstabellen, Grenzen für Runden/Schuss
      scoring.js      Höchstwert, Farben, Einheiten, Training/Bewerb
      competition.js  Bewerbsname, Platzierung, Bericht, Textumbruch
      trend.js        Trendlinie & Einschätzung besser/gleich/schlechter
      storage.js      Speicherort, Browser, Backup-Erinnerung
      model.js        Datenmodell eines Trainings
      stats.js        Wertung & Statistik (Ringe, IPSC Minor/Major)
      session.js      gespeichertes Format, Kennzahlen, Schema-Version
      backup.js       JSON-Backup, Import-Normalisierung, CSV
      ammo.js         Munition & Kaliber-Erkennung
      format.js       Datums-/Zahlenformat, Escaping, Dateinamen
      canvas.js       Zeichnen der 1920×1080-Grafik
      db.js           IndexedDB
    ui/               Ansichten und Bedienung (Editor, Tagebuch, Statistik, Daten …)
scripts/build.mjs     bündelt alles in eine Datei (esbuild + Tailwind CLI + Base64-Schriften) und erzeugt sw.js
src/sw.template.js    Offline-Cache für die GitHub-Seite (Version = Prüfsumme der App)
manifest.webmanifest, icons/   App-Installation (nur Webseite)
tests/                Vitest-Tests
```
