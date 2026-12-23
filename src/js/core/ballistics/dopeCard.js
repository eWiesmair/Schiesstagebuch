// Schusstafel zum Mitnehmen (Phase 2, Entscheidung 5A): als Bild (PNG) zum Teilen und als Druckblatt.
// Kopf mit Kombination, Fleck, Wetter, Wind, Winkel und Datum; Zusatzspalte „je 1 m/s“ = Seitenwinkel
// für 1 m/s Wind voll von der Seite (3 bzw. 9 Uhr), damit man bei Windwechsel am Stand nachrechnen kann.
import { holdOutput, opticReticle, windText } from './hold.js';
import { escapeHtml, formatFixed, formatShortDate, toIsoDate } from '../format.js';
import { mradToUnit, opticUnit, unitShort } from '../optics.js';
import { clickText, holdText } from './text.js';

/**
 * Eine Zeile der Schusstafel als Texte (Turm bzw. Werte zum Halten) – für den Bildschirm und für Bild/Druck, die Spalten
 * wählt der Aufrufer. row: Zeile von computeShots; stopped: Zero-Stop erreicht (Klicks mit „+“, Rest höher halten).
 */
export function dopeTableRow(row, optic) {
  const { elevation, windage } = holdOutput(row, optic, { mode: 'turret' });
  return {
    stopped: Boolean(elevation.stop),
    range: String(row.range),
    up: formatFixed(elevation.value),
    upClicks: elevation.stop ? `${clickText(elevation.stop.clicks)}+` : clickText(elevation.clicks),
    upHold: holdText(elevation.value),
    side: formatFixed(windage.value),
    sideClicks: clickText(windage.clicks, true),
    sideHold: holdText(windage.value, true),
    velocity: formatFixed(row.velocity, 0),
    energy: row.energyJ === null || row.energyJ === undefined ? '–' : formatFixed(row.energyJ, 0)
  };
}

/**
 * Inhalt der Tafel (ohne Darstellung).
 * rows: Zeilen von computeShots mit dem eingestellten Wind; calm: ohne Wind; perMs: 1 m/s von 3 Uhr –
 * alle drei für dieselben ranges. „je 1 m/s“ = |perMs − calm| (nur der Wind, ohne Drall-Abdrift).
 */
export function buildDopeCard({ title, zeroM = null, trued = null, weather, wind, lookAngleDeg = 0, date, optic = null, ranges, rows, calm, perMs }) {
  const unit = opticUnit(optic);
  const u = unitShort(unit);
  const w = weather || {};
  const meta = [
    zeroM ? `Fleck ${formatFixed(zeroM, 0)} m` : null,
    trued || null, // z. B. „abgeglichen 08.11.2026 (V0 312 m/s)“
    `${formatFixed(w.tempC, 0)} °C · ${formatFixed(w.pressureHpa, 0)} hPa${w.humidity !== null && w.humidity !== undefined ? ` · ${formatFixed(w.humidity, 0)} %` : ''}`
      + (w.source === 'zero' ? ' (Fleck-Wetter)' : w.source === 'online' && w.at ? ` (online ${w.at})` : ''),
    wind.speed > 0 ? `Wind ${windText(wind.speed, wind.clock)}` : 'kein Wind',
    lookAngleDeg ? `Winkel ${formatFixed(lookAngleDeg, 0)}°` : null,
    formatShortDate(toIsoDate(date))
  ].filter(Boolean);

  // Absehen „nur halten“ (Prisma): Höhe und Seite zum Halten statt Klicks
  const holdOnly = Boolean(optic) && opticReticle(optic).holdOnly;
  const columns = holdOnly
    ? ['m', `Höhe ${u}`, `Seite ${u}`, `je 1 m/s ${u}`, 'm/s', 'J']
    : ['m', 'Höhe Kl.', `Höhe ${u}`, 'Seite Kl.', `je 1 m/s ${u}`, 'm/s', 'J'];
  let stopped = false;
  const body = ranges.map((range, i) => {
    const r = rows && rows[i];
    if (!r) return columns.map((_, j) => (j ? '–' : String(range)));
    const t = dopeTableRow(r, optic);
    if (t.stopped) stopped = true;
    const c = calm && calm[i];
    const p = perMs && perMs[i];
    const one = c && p ? formatFixed(mradToUnit(Math.abs(p.rightMrad - c.rightMrad), unit), 2) : '–';
    return holdOnly
      ? [t.range, t.upHold, t.sideHold, one, t.velocity, t.energy]
      : [t.range, t.upClicks, t.up, t.sideClicks, one, t.velocity, t.energy];
  });

  const click = optic && typeof optic.clickValue === 'number' && Number.isFinite(optic.clickValue)
    ? `Klick ${formatFixed(optic.clickValue, optic.clickValue < 0.1 ? 3 : 2).replace(/0$/, '')} ${u}` : 'ohne Klickwert';
  const foot = [
    holdOnly ? `Werte zum Halten (Absehen) · ▲ höher / ▼ tiefer, R rechts / L links halten` : `${click} · ▲ hoch / ▼ tief, R rechts / L links`,
    `„je 1 m/s“: Seite für 1 m/s Wind voll von der Seite – mal Windstärke nehmen${stopped ? ' · „+“: Zero-Stop, Rest höher halten' : ''}`,
    'Schießtagebuch · Rechenwerte, am Stand prüfen'
  ];
  return { title: title || 'Schusstafel', meta, columns, body, foot, stopped, unit };
}

export function dopeCardFilename(title, date) {
  const name = (title || '').trim()
    .replace(/×/g, 'x').replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/gi, 'ss')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${toIsoDate(date)}_Schusstafel${name ? `_${name}` : ''}.png`;
}

/* --------------------------------- Bild ---------------------------------- */
export const DOPE_PNG = { width: 1080, pad: 56 };
const FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
const INK = '#151820';
const MUTED = '#4a5262';
const LINE = '#dde1e8';
const SHADE = '#f4f6f9';

// Text in Zeilen umbrechen (an „ · “ bzw. Leerzeichen)
function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach(word => {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  });
  if (line) lines.push(line);
  return lines;
}

/** Maße der Tafel (Höhe hängt von Zeilen und Umbrüchen ab). */
export function layoutDopeCard(ctx, card) {
  const { width, pad } = DOPE_PNG;
  const inner = width - 2 * pad;
  ctx.font = `700 46px ${FONT}`;
  const titleLines = wrap(ctx, card.title, inner);
  ctx.font = `400 27px ${FONT}`;
  const metaLines = wrap(ctx, card.meta.join(' · '), inner);
  ctx.font = `400 22px ${FONT}`;
  const footLines = card.foot.flatMap(t => wrap(ctx, t, inner));
  // Spaltenbreiten nach dem längsten Inhalt, Rest gleichmäßig verteilt
  ctx.font = `600 22px ${FONT}`;
  const headW = card.columns.map(c => ctx.measureText(c).width);
  ctx.font = `400 30px ${FONT}`;
  const cellW = card.columns.map((_, j) => Math.max(...card.body.map(r => ctx.measureText(r[j]).width), 0));
  const need = card.columns.map((_, j) => Math.max(headW[j], cellW[j]) + 20);
  const extra = Math.max(0, inner - need.reduce((a, b) => a + b, 0)) / need.length;
  const colW = need.map(n => n + extra);
  const rowH = 50;
  const headH = 46;
  const top = pad + titleLines.length * 56 + 8 + metaLines.length * 36 + 22;
  const tableBottom = top + headH + card.body.length * rowH;
  const height = Math.ceil(tableBottom + 22 + footLines.length * 31 + pad);
  return { width, height, pad, titleLines, metaLines, footLines, colW, rowH, headH, top };
}

/** Tafel auf einen Canvas-Kontext zeichnen (Größe vorher auf layout.width × layout.height setzen). */
export function renderDopeCardTo(ctx, card, layout) {
  const { width, height, pad, colW, rowH, headH, top } = layout;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';
  let y = pad + 42;
  ctx.fillStyle = INK;
  ctx.font = `700 46px ${FONT}`;
  ctx.textAlign = 'left';
  layout.titleLines.forEach(t => { ctx.fillText(t, pad, y); y += 56; });
  y = pad + layout.titleLines.length * 56 + 8 + 28;
  ctx.fillStyle = MUTED;
  ctx.font = `400 27px ${FONT}`;
  layout.metaLines.forEach(t => { ctx.fillText(t, pad, y); y += 36; });

  // Spaltenkanten: erste Spalte links-, alle anderen rechtsbündig
  const xs = [];
  let x = pad;
  colW.forEach(w => { xs.push(x); x += w; });
  const cellX = (j) => (j === 0 ? xs[0] + 8 : xs[j] + colW[j] - 8);

  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = MUTED;
  card.columns.forEach((c, j) => {
    ctx.textAlign = j === 0 ? 'left' : 'right';
    ctx.fillText(c, cellX(j), top + headH - 14);
  });
  ctx.fillStyle = INK;
  ctx.fillRect(pad, top + headH - 2, width - 2 * pad, 2);

  card.body.forEach((row, i) => {
    const ry = top + headH + i * rowH;
    if (i % 2 === 1) {
      ctx.fillStyle = SHADE;
      ctx.fillRect(pad, ry, width - 2 * pad, rowH);
    }
    ctx.fillStyle = LINE;
    ctx.fillRect(pad, ry + rowH - 1, width - 2 * pad, 1);
    row.forEach((t, j) => {
      ctx.textAlign = j === 0 ? 'left' : 'right';
      ctx.fillStyle = INK;
      ctx.font = `${j === 0 || j === 1 ? 700 : 400} 30px ${FONT}`;
      ctx.fillText(t, cellX(j), ry + rowH - 15);
    });
  });

  y = top + headH + card.body.length * rowH + 22 + 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6a7282';
  ctx.font = `400 22px ${FONT}`;
  layout.footLines.forEach(t => { ctx.fillText(t, pad, y); y += 31; });
}

/* ------------------------------- Druckblatt ------------------------------- */
const esc = escapeHtml;

/** HTML für das Druckblatt (Kartengröße, oben auf der Seite, mit Schnittkante). */
export function dopeCardHtml(card) {
  const head = card.columns.map(c => `<th>${esc(c)}</th>`).join('');
  const rows = card.body.map(r => `<tr>${r.map(t => `<td>${esc(t)}</td>`).join('')}</tr>`).join('');
  return `<div class="dope-card"><h1>${esc(card.title)}</h1><p class="dope-meta">${esc(card.meta.join(' · '))}</p>`
    + `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`
    + `<p class="dope-foot">${card.foot.map(esc).join('<br>')}</p></div>`;
}
