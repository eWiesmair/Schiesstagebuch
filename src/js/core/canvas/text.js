// Texte für die Grafiken: Zeilenumbruch und Kürzen nach gemessener Breite.

/** Messfunktion für eine Schrift: measureWith(c, FONT.body)('Text') → Breite in Pixel. */
export const measureWith = (c, font) => (text) => { c.font = font; return c.measureText(text).width; };

// Bricht Text in Zeilen um (Absätze bleiben erhalten); measure(text) liefert die Breite.
export function wrapText(text, maxWidth, measure) {
  const lines = [];
  String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(paragraph => {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); return; }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) { line = candidate; continue; }
      if (line) lines.push(line);
      // Überlange Wörter hart trennen
      let rest = word;
      while (measure(rest) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  });
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

// Kürzt einen Text mit "…", bis er in maxWidth passt.
export function fitText(text, maxWidth, measure) {
  const s = String(text || '');
  if (measure(s) <= maxWidth) return s;
  let cut = s.length;
  while (cut > 0 && measure(s.slice(0, cut).trimEnd() + '…') > maxWidth) cut--;
  return cut > 0 ? s.slice(0, cut).trimEnd() + '…' : '';
}
