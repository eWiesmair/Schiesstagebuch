// Tabelle der Stages (Editor: antippbar, Eintrag-Ansicht: aufklappbar): Nummer und Name, Schuss, Zeit, Hit Factor.
import { formatFixed, formatSeconds } from '../core/format.js';
import { describeTargets } from '../core/scoring.js';
import { getStages, handLabel, stageWords } from '../core/stages.js';

const COLS = 'grid grid-cols-[minmax(0,1fr)_3rem_3.75rem_3.5rem] items-center gap-1';

const cell = (text, cls) => {
  const el = document.createElement('span');
  el.className = cls;
  el.textContent = text;
  return el;
};

/** Kopfzeile: „Stage · Schuss · Zeit · HF“ */
export function buildStageHead(state) {
  const head = document.createElement('div');
  head.className = `${COLS} px-3 text-[11px] text-slate-400`;
  head.append(cell(stageWords(state).one, ''), ...['Schuss', 'Zeit', 'HF'].map(t => cell(t, 'text-right')));
  return head;
}

/** Eine Zeile als Element tag ('button', 'div'); stats: computeStatistics().stages[index] */
export function buildStageRow(state, index, stats, tag = 'button') {
  const stage = getStages(state)[index];
  const row = document.createElement(tag);
  if (tag === 'button') row.type = 'button';
  row.className = `${COLS} w-full px-3 py-2.5 text-left`;
  const name = document.createElement('span');
  name.className = 'min-w-0';
  name.appendChild(cell(`${index + 1} · ${stage.name || stageWords(state).one}`, 'block truncate text-sm font-semibold text-white'));
  const sub = [handLabel(stage), stats.scored ? `${stats.totalScore} Pkt.` : '', describeTargets(stage)].filter(Boolean).join(' · ');
  if (sub) name.appendChild(cell(sub, 'block truncate text-[11px] text-slate-400'));
  const value = (text, cls = 'text-slate-200') => cell(text, `text-right font-condensed text-base font-bold ${text === '–' ? 'text-slate-600' : cls}`);
  row.append(name, value(stats.shotsKnown ? String(stats.totalShots) : '–'), value(formatSeconds(stats.time)),
    value(stats.hitFactor === null ? '–' : formatFixed(stats.hitFactor, 2), 'text-gold-300'));
  return row;
}
