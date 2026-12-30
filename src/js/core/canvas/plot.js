// Zusatz-Export "Trefferbild": Kopf + Kennzahlen wie die Ergebnisgrafik, darunter die Scheibe mit allen Treffern
// (Farbe je Runde), mittlerem Treffpunkt, Streuung und Legende. 1920 × 1320 px.
import { getRowLabel } from '../scoring.js';
import { countHits, getTargetPlan } from '../model.js';
import { formatPlain } from '../format.js';
import { describeScoredTarget } from '../targets.js';
import {
  TARGET_COLORS, computeGroupStats, countMisses, describeOffset, describeTargetFace, getGroupAngles, getPlotCaliberMm, getPlotFace, getViewRadius,
  missText, normalizeShotPlots
} from '../shotPlot.js';
import { computeStatistics } from '../stats.js';
import { drawFrame } from './frame.js';
import { circlePath, roundedRectPath } from './shapes.js';
import { COLOR, PAGE, SANS, drawPanel, font } from './style.js';
import { drawSummaryBox } from './summary.js';

export const PLOT_PNG = { width: PAGE.width, height: 1320 };
const BOX = { x: PAGE.x, y: PAGE.boxY, w: PAGE.w, h: PLOT_PNG.height - PAGE.boxY - PAGE.bottom };
const TARGET = { x: 100, y: 500, size: 730 };
const ROUND_COLORS = ['#38BDF8', '#F59E0B', '#22C55E', '#EF4444', '#A78BFA', '#F472B6', '#14B8A6', '#EAB308', '#FB923C', '#60A5FA'];

/** Hat der Eintrag Treffer mit Lage (Voraussetzung für das Trefferbild-PNG)? */
export function hasShotPlotImage(state) {
  return Boolean(getPlotFace(state)) && normalizeShotPlots(state.shotPlots, state.rounds).length > 0;
}

// Kasten mit Reiter „TREFFERBILD“ um Scheibe, Kennzahlen und Legende
const drawBox = (c) => drawPanel(c, { ...BOX, label: 'TREFFERBILD', tabWidth: 420 });

/** Scheibe mit Treffern in ein Quadrat (x, y, size) zeichnen. shots: [{ x, y, color }] in mm. */
function drawTargetFace(c, { x, y, size }, face, { R, shots, caliberMm, mean }) {
  const scale = size / (2 * R);
  const cx = x + size / 2;
  const cy = y + size / 2;
  c.save();
  roundedRectPath(c, x, y, size, size, 18);
  c.clip();
  const fs = Math.round(face.step * 0.42 * scale);
  const { black, rings, numbers } = describeTargetFace(face, { R, numberSize: fs / scale });
  c.fillStyle = TARGET_COLORS.paper;
  c.fillRect(x, y, size, size);
  if (black !== null) {
    c.fillStyle = TARGET_COLORS.black;
    circlePath(c, cx, cy, black * scale);
    c.fill();
  }
  c.lineWidth = Math.max(1.5, size / 420);
  rings.forEach(ring => {
    c.strokeStyle = ring.color;
    circlePath(c, cx, cy, ring.r * scale);
    c.stroke();
  });
  // Ringzahlen links und rechts
  c.font = font(600, fs);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  numbers.forEach(({ text, r, color }) => {
    c.fillStyle = color;
    c.fillText(text, cx + r * scale, cy);
    c.fillText(text, cx - r * scale, cy);
  });
  // Treffer in Geschossgröße (mindestens gut sichtbar)
  const r = Math.max((caliberMm / 2) * scale, size * 0.011);
  shots.forEach(s => {
    circlePath(c, cx + s.x * scale, cy - s.y * scale, r);
    c.fillStyle = s.color;
    c.globalAlpha = 0.95;
    c.fill();
    c.globalAlpha = 1;
    c.lineWidth = Math.max(1.5, r * 0.22);
    c.strokeStyle = '#0B0D10';
    c.stroke();
  });
  if (mean) {
    const mx = cx + mean.x * scale;
    const my = cy - mean.y * scale;
    const arm = Math.max(size * 0.035, 12);
    c.lineCap = 'round';
    [['#FFFFFF', 10], ['#EF4444', 5]].forEach(([color, w]) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(mx - arm, my); c.lineTo(mx + arm, my);
      c.moveTo(mx, my - arm); c.lineTo(mx, my + arm);
      c.stroke();
    });
  }
  c.restore();
}

/** Kennzahlen und Legende für das Trefferbild (auch für Tests). */
export function describeShotPlotImage(state) {
  const plots = normalizeShotPlots(state.shotPlots, state.rounds);
  const group = computeGroupStats(plots);
  const stats = computeStatistics(state);
  const plan = getTargetPlan(state);
  const usedRounds = [...new Set(plots.map(p => p.r))].sort((a, b) => a - b);
  const multi = usedRounds.length > 1;
  const legend = multi ? usedRounds.map((r, i) => ({
    label: getRowLabel(plan[r] || { kind: 'round', index: r + 1 }).short,
    sum: stats.roundStats[r] ? stats.roundStats[r].sum : 0,
    color: ROUND_COLORS[i % ROUND_COLORS.length]
  })) : [];
  const colorOf = (r) => (multi ? ROUND_COLORS[usedRounds.indexOf(r) % ROUND_COLORS.length] : ROUND_COLORS[0]);
  const misses = countMisses(state.rounds, plots);
  const totalHits = countHits(state.rounds) - misses;
  const target = state.target;
  const angles = getGroupAngles(state, group);
  const corr = angles && angles.correction;
  const axis = (a) => `${a.arrow ? `${a.arrow} ` : ''}${a.mrad}`;
  return {
    plots, group, legend,
    shots: plots.map(p => ({ x: p.x, y: p.y, color: colorOf(p.r) })),
    kpis: group ? [
      { label: 'TREFFPUNKT', value: group.count >= 2 ? describeOffset(group.meanX, group.meanY) : '–' },
      {
        label: 'STREUUNG (GRÖSSTER ABSTAND)',
        value: group.count >= 2 ? [`${Math.round(group.spread)} mm`, angles ? `${angles.spread.mrad} mrad · ${angles.spread.moa} MOA` : ''].filter(Boolean).join(' · ') : '–'
      },
      { label: 'Ø ABSTAND ZUM TREFFPUNKT', value: group.count >= 2 ? `${Math.round(group.meanRadius)} mm` : '–' },
      ...(corr ? [{
        label: `VISIER BEI ${angles.distance.toUpperCase()} (${axis({ ...corr.up, mrad: corr.up.moa })} · ${axis({ ...corr.right, mrad: corr.right.moa })} MOA)`,
        value: `${axis(corr.up)} · ${axis(corr.right)} mrad`
      }] : [])
    ] : [],
    info: [
      misses && plots.length === totalHits ? `${plots.length} Treffer  •  ${missText(misses)}`
        : [`${plots.length} von ${totalHits} Treffern mit Lage`, missText(misses)].filter(Boolean).join('  •  '),
      [target ? `Scheibe ${describeScoredTarget(target, state)}` : '', `Kaliber ${formatPlain(getPlotCaliberMm(state))} mm`].filter(Boolean).join('  •  ')
    ]
  };
}

export function renderShotPlotTo(c, state) {
  const face = getPlotFace(state);
  const stats = computeStatistics(state);
  drawFrame(c, state, { ...PLOT_PNG, watermark: false });
  drawSummaryBox(c, stats, state);
  drawBox(c);
  if (!face) return stats;

  const d = describeShotPlotImage(state);
  drawTargetFace(c, TARGET, face, {
    R: getViewRadius(face, d.plots),
    shots: d.shots,
    caliberMm: getPlotCaliberMm(state),
    mean: d.group && d.group.count >= 2 ? { x: d.group.meanX, y: d.group.meanY } : null
  });

  // Kennzahlen rechts
  const left = TARGET.x + TARGET.size + 80;
  let y = BOX.y + 120;
  const step = d.kpis.length > 3 ? 120 : 150; // mit Visier-Kachel enger, damit Legende und Hinweis Platz haben
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  d.kpis.forEach(k => {
    c.font = font(600, 30);
    c.fillStyle = COLOR.meta;
    c.fillText(k.label, left, y);
    c.font = font(700, 62);
    c.fillStyle = COLOR.title;
    c.fillText(k.value.toUpperCase(), left, y + 64);
    y += step;
  });
  c.font = font(400, 28, SANS);
  c.fillStyle = COLOR.text;
  d.info.forEach((line, i) => c.fillText(line, left, y - 10 + i * 40));
  y += 40;

  // Legende: Farbe je Runde mit Ringsumme
  if (d.legend.length) {
    const cols = d.kpis.length > 3 ? 5 : 4; // mit Visier-Kachel weniger Höhe frei: 10 Runden in zwei Zeilen
    const colW = (BOX.x + BOX.w - 50 - left) / cols;
    const top = y + 50;
    c.font = font(600, 30);
    d.legend.forEach((item, i) => {
      const lx = left + (i % cols) * colW;
      const ly = top + Math.floor(i / cols) * 46;
      c.fillStyle = item.color;
      circlePath(c, lx + 11, ly - 10, 11);
      c.fill();
      c.fillStyle = COLOR.text;
      c.fillText(`${item.label}  ${item.sum}`, lx + 32, ly);
    });
  }
  // Mittlerer Treffpunkt erklären
  c.font = font(400, 24, SANS);
  c.fillStyle = COLOR.muted;
  c.fillText('✚ mittlerer Treffpunkt · Lage in mm ab Scheibenmitte', left, BOX.y + BOX.h - 40);
  return stats;
}
