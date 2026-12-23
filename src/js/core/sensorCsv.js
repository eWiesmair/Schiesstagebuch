// CSV-Export der MantisX-App und der Mantis Laser Academy lesen (reine Funktionen, ohne DOM): Datei erkennen, Zeilen,
// Zeiten und der gemeinsame Rahmen „eine Session → ein Durchgang“. Den Durchgang selbst bauen core/mantisImport.js
// (MantisX) und core/laserImport.js (Laser Academy) – zwei verschiedene Programme mit eigenen Spalten.

/* ------------------------------- CSV lesen ------------------------------- */

// CSV (Komma, Anführungszeichen mit "" als Escape, Zeilenumbrüche in Feldern) → Zeilen als Arrays
export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// Pflichtspalten je Export: MantisX (Sensor) und Mantis Laser Academy (Laser-Trockentraining)
const REQUIRED = {
  mantisx: {
    sessions: ['ID', 'Date', 'Score', 'Fire Type', 'Drill Name', 'Shot Count'],
    shots: ['Session ID', 'Time Stamp', 'Score']
  },
  laser: {
    sessions: ['ID', 'Targets', 'Start Time', 'End Time', 'Drill Name'],
    shots: ['Session ID', 'Score', 'Index', 'Position X', 'Position Y', 'Time']
  }
};

// Bezeichnung des Exports für Texte
export const MANTIS_SOURCE_LABELS = { mantisx: 'MantisX', laser: 'Laser Academy' };

/**
 * Erkennt eine Datei des MantisX- oder Laser-Academy-Exports. Vor der Kopfzeile stehen Angaben wie „Username,…“.
 * Ergebnis { kind: 'sessions' | 'shots', source: 'mantisx' | 'laser', rows: [{ Spalte: Wert }] } oder null.
 */
export function parseMantisCsv(text) {
  const rows = parseCsv(text);
  const headIndex = rows.findIndex(r => ['ID', 'Session ID'].includes(String(r[0] || '').trim()));
  if (headIndex < 0) return null;
  const header = rows[headIndex].map(h => String(h).trim());
  const kind = header[0] === 'Session ID' ? 'shots' : 'sessions';
  const source = ['laser', 'mantisx'].find(src => REQUIRED[src][kind].every(col => header.includes(col)));
  if (!source) return null;
  const records = rows.slice(headIndex + 1)
    .filter(r => r.some(v => String(v).trim() !== ''))
    .map(r => Object.fromEntries(header.map((h, i) => [h, String(r[i] === undefined ? '' : r[i]).trim()])));
  return { kind, source, rows: records };
}

/* ----------------------------- Zeit und Datum ---------------------------- */

// "2026-11-12 17:48:31 UTC", "2026-11-12 17:48:48.890000+00:00" → Millisekunden (UTC) oder NaN
export function parseMantisTime(value) {
  const m = String(value || '').trim()
    .match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) return NaN;
  const ms = m[3] ? `.${(m[3] + '000').slice(0, 3)}` : '';
  const zone = !m[4] || /^(utc|z)$/i.test(m[4]) ? 'Z' : m[4].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
  return Date.parse(`${m[1]}T${m[2]}${ms}${zone}`);
}

// Datum (JJJJ-MM-TT) eines Zeitpunkts in der Zeitzone des Geräts bzw. der angegebenen
export function localIsoDate(ms, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/* ------------------------ Sessions mit ihren Schüssen --------------------- */

/**
 * Sessions eines Exports lesen: { mantisId, start, date, firearm, …build() } nach Startzeit.
 * Zeilen ohne gültige ID oder Startzeit und doppelte IDs entfallen.
 * startColumn: Spalte der Startzeit; build({ id, row, shots, start }) liefert den Rest (shots = Zeilen der
 * Schuss-Datei zu dieser Session, Reihenfolge wie in der Datei).
 */
export function readExportSessions(sessionRows, shotRows, { startColumn, timeZone, build }) {
  const shotsById = new Map();
  (shotRows || []).forEach(row => {
    const id = String(row['Session ID'] || '').trim();
    if (!id) return;
    if (!shotsById.has(id)) shotsById.set(id, []);
    shotsById.get(id).push(row);
  });
  const seen = new Set();
  const out = [];
  (sessionRows || []).forEach(row => {
    const id = String(row.ID || '').trim();
    const start = parseMantisTime(row[startColumn]);
    if (!/^\d{1,20}$/.test(id) || !Number.isFinite(start) || seen.has(id)) return;
    seen.add(id);
    out.push({
      mantisId: id,
      start,
      date: localIsoDate(start, timeZone),
      firearm: String(row.Firearm || '').trim(),
      ...build({ id, row, shots: shotsById.get(id) || [], start })
    });
  });
  return out.sort((a, b) => a.start - b.start);
}
