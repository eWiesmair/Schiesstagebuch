## Handoff-Protokoll (`Update HANDOFF.md`)

Bei dem Befehl `Update HANDOFF.md` die Datei `HANDOFF.md` im Root-Verzeichnis vollständig überschreiben (ohne Schreibzugriff: kompletten Inhalt als kopierbaren Markdown-Codeblock ausgeben).

**Stil:** Rein faktisch, Stichpunkte, maximale Informationsdichte, kein Fülltext, max. ~80 Zeilen.

**Pflichtstruktur:**
```markdown
# HANDOFF
- **Datum:** YYYY-MM-DD | **Branch/Tag:** `<name>` | **Status:** `<stabil | in Arbeit | defekt>`

## Aktueller Stand
- Lauffähige und verifizierte Funktionen.

## Relevante Dateien
- `pfad/datei`: Rolle / letzte Änderung.

## Entscheidungen & verworfene Ansätze
- Feste Architektur-/Logikentscheidungen (inkl. Grund).
- Verworfene Ansätze (zur Vermeidung von Wiederholungen).

## Offene Punkte & bekannte Bugs
- Konkrete Fehler, Einschränkungen, fehlende Tests.

## Nächster Schritt
- Exakter Einstiegspunkt für die nächste Sitzung.
```

**Regeln:**
- Nur verifizierte Fakten aus Codebase und Chat übernehmen.
- Erledigte oder veraltete Punkte aus dem Vorzustand konsequent entfernen.
- Keine automatischen Git-Commits/-Pushes ohne explizite Anweisung.

## Git & Pull Requests

- Je Thema ein PR gegen `main`; Merge per Merge-Commit.
- Claude darf eigene PRs selbst mergen (Merge-Commit), aber nur bei grüner CI: Auto-Merge aktivieren, wenn `main` den Check `test` als Pflicht verlangt; sonst erst nach grüner CI mergen.
- Merge in `main` veröffentlicht die Seite automatisch (GitHub Actions → GitHub Pages); nur nach bestandenen Tests.
- `dist/` ist Build-Ergebnis und wird nicht committet.
