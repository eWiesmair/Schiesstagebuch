// Zusatz-Export "Trefferbild": Kopf + Kennzahlen wie die Ergebnisgrafik, darunter die Scheibe mit allen Treffern
// (Farbe je Runde), mittlerem Treffpunkt, Streuung und Legende. 1920 × 1320 px.
import { getRowLabel } from '../scoring.js';
import { getTargetPlan } from '../model.js';
import {
  computeGroupStats, describeOffset, getGroupAngles, getPlotCaliberMm, getPlotFace, getViewRadius, normalizeShotPlots, ringRadius
} from '../shotPlot.js';
import { computeStatistics } from '../stats.js';
import { drawHeader, drawSummaryBox } from './header.js';
import { drawBackground, roundedRectPath } from './shapes.js';

export const PLOT_PNG = { width: 1920, height: 1320 };
const BOX = { x: 50, y: 432, w: 1820, h: 838 };
const TARGET = { x: 100, y: 500, size: 730 };
export const ROUND_COLORS = ['#38BDF8', '#F59E0B', '#22C55E', '#EF4444', '#A78BFA', '#F472B6', '#14B8A6', '#EAB308', '#FB923C', '#60A5FA'];
const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';

/** Hat die Aktivität Treffer mit Lage (Voraussetzung für das Trefferbild-PNG)? */
export function hasShotPlotImage(state) {
  return Boolean(getPlotFace(state)) && normalizeShotPlots(state.shotPlots, state.rounds).length > 0;
}

function drawBox(c) {
  const { x, y, w, h } = BOX;
  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  roundedRectPath(c, x, y, w, h, 22);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(46, 51, 60, 0.78)');
  g.addColorStop(1, 'rgba(22, 25, 30, 0.88)');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.stroke();
  // Reiter "TREFFERBILD"
  const tabTopW = 420, tabBotW = 356, tabH = 44, midX = x + w / 2;
  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, 21);
  c.clip();
  c.beginPath();
  c.moveTo(midX - tabTopW / 2, y);
  c.lineTo(midX + tabTopW / 2, y);
  c.lineTo(midX + tabBotW / 2, y + tabH);
  c.lineTo(midX - tabBotW / 2, y + tabH);
  c.closePath();
  const tg = c.createLinearGradient(0, y, 0, y + tabH);
  tg.addColorStop(0, 'rgba(92, 99, 110, 0.78)');
  tg.addColorStop(1, 'rgba(62, 67, 76, 0.72)');
  c.fillStyle = tg;
  c.fill();
  c.restore();
  c.font = `700 32px ${COND}`;
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('TREFFERBILD', midX, y + 24);
  c.restore();
}

/** Scheibe mit Treffern in ein Quadrat (x, y, size) zeichnen. shots: [{ x, y, color }] in mm. */
export function drawTargetFace(c, { x, y, size }, face, { R, shots, caliberMm, mean }) {
  const scale = size / (2 * R);
  const cx = x + size / 2;
  const cy = y + size / 2;
  c.save();
  roundedRectPath(c, x, y, size, size, 18);
  c.clip();
  c.fillStyle = '#E9DFC7';
  c.fillRect(x, y, size, size);
  if (face.blackFrom <= face.top) {
    c.fillStyle = '#15171B';
    c.beginPath();
    c.arc(cx, cy, ringRadius(face, face.blackFrom) * scale, 0, Math.PI * 2);
    c.fill();
  }
  c.lineWidth = Math.max(1.5, size / 420);
  for (let n = 1; n <= face.top; n++) {
    c.strokeStyle = n > face.blackFrom ? '#F1ECE0' : '#3A3A3A';
    c.beginPath();
    c.arc(cx, cy, ringRadius(face, n) * scale, 0, Math.PI * 2);
    c.stroke();
  }
  if (face.rX > 0) {
    c.strokeStyle = face.blackFrom <= face.top ? '#F1ECE0' : '#3A3A3A';
    c.beginPath();
    c.arc(cx, cy, face.rX * scale, 0, Math.PI * 2);
    c.stroke();
  }
  // Ringzahlen links und rechts
  const fs = Math.round(face.step * 0.42 * scale);
  c.font = `600 ${fs}px ${COND}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let n = 1; n < face.top; n++) {
    const mid = (ringRadius(face, n) + ringRadius(face, n + 1)) / 2;
    if (mid * scale + fs > size / 2) continue;
    c.fillStyle = n >= face.blackFrom ? '#F1ECE0' : '#3A3A3A';
    c.fillText(String(n), cx + mid * scale, cy);
    c.fillText(String(n), cx - mid * scale, cy);
  }
  // Treffer in Geschossgröße (mindestens gut sichtbar)
  const r = Math.max((caliberMm / 2) * scale, size * 0.011);
  shots.forEach(s => {
    c.beginPath();
    c.arc(cx + s.x * scale, cy - s.y * scale, r, 0, Math.PI * 2);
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
  const totalHits = state.rounds.reduce((a, row) => a + row.filter(Boolean).length, 0);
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
      `${plots.length} von ${totalHits} Treffern mit Lage`,
      [target ? `Scheibe ${target.name}` : '', `Kaliber ${String(getPlotCaliberMm(state)).replace('.', ',')} mm`].filter(Boolean).join('  •  ')
    ]
  };
}

export function renderShotPlotTo(c, state) {
  const { width: W, height: H } = PLOT_PNG;
  const face = getPlotFace(state);
  const stats = computeStatistics(state);
  c.clearRect(0, 0, W, H);
  drawBackground(c, W, H);
  drawHeader(c, state);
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
    c.font = `600 30px ${COND}`;
    c.fillStyle = '#B89B72';
    c.fillText(k.label, left, y);
    c.font = `700 62px ${COND}`;
    c.fillStyle = '#E2B862';
    c.fillText(k.value.toUpperCase(), left, y + 64);
    y += step;
  });
  c.font = '400 28px Inter, "Segoe UI", sans-serif';
  c.fillStyle = '#E3E7EC';
  d.info.forEach((line, i) => c.fillText(line, left, y - 10 + i * 40));
  y += 40;

  // Legende: Farbe je Runde mit Ringsumme
  if (d.legend.length) {
    const cols = d.kpis.length > 3 ? 5 : 4; // mit Visier-Kachel weniger Höhe frei: 10 Runden in zwei Zeilen
    const colW = (BOX.x + BOX.w - 50 - left) / cols;
    const top = y + 50;
    c.font = `600 30px ${COND}`;
    d.legend.forEach((item, i) => {
      const lx = left + (i % cols) * colW;
      const ly = top + Math.floor(i / cols) * 46;
      c.fillStyle = item.color;
      c.beginPath();
      c.arc(lx + 11, ly - 10, 11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#E3E7EC';
      c.fillText(`${item.label}  ${item.sum}`, lx + 32, ly);
    });
  }
  // Mittlerer Treffpunkt erklären
  c.font = '400 24px Inter, "Segoe UI", sans-serif';
  c.fillStyle = '#8E9299';
  c.fillText('✚ mittlerer Treffpunkt · Lage in mm ab Scheibenmitte', left, BOX.y + BOX.h - 40);
  return stats;
}
