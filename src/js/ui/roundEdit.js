// Gewählte Runde aus dem Eintrag löschen (Ringe/Punkte, Fallscheiben und Streuung); gezeichnet wird in ui/hits.js, Stages: ui/stageEdit.js.
import { plural } from '../core/format.js';
import { countHits, getTargetPlan, insertRound, removeRound } from '../core/rounds.js';
import { getRowLabel, isPlates } from '../core/scoring.js';
import { store } from '../store.js';
import { deleteWithUndo } from './dialogs.js';
import { commitEditorChange } from './editorChange.js';

/** Gewählte Runde löschen: Der Ablauf hat danach eine Runde weniger. Rückfrage nur, wenn sie Treffer enthält. */
export function handleRemoveRound() {
  const st = store.state;
  const r = store.activeRound;
  if (st.scoringMode === 'ipsc') return;
  const change = removeRound(st, r);
  if (!change) return;
  const { scoringMode, sessionType } = st;
  const label = getRowLabel(getTargetPlan(st)[r]).long;
  const hits = countHits([st.rounds[r]]);
  const left = change.fields.roundsCount;
  const what = isPlates(st) ? plural(hits, 'Ergebnis', 'Ergebnissen') : plural(hits, 'Treffer', 'Treffern');
  deleteWithUndo({
    ...(hits ? {
      title: `${label} löschen?`,
      message: `${label} mit ${what} wird gelöscht. ${r < left ? 'Die folgenden Runden rücken nach, der' : 'Der'} Ablauf hat dann ${left} statt ${left + 1} Runden.`,
      okLabel: 'Runde löschen'
    } : {}),
    done: `${label} gelöscht. Ablauf: ${plural(left, 'Runde', 'Runden')}`,
    undone: `${label} wiederhergestellt`,
    remove: () => {
      if (store.state !== st) return false;
      Object.assign(st, change.fields);
      store.activeRound = Math.min(r, left - 1);
      store.activeShot = 0;
      commitEditorChange();
    },
    // nur, solange derselbe Eintrag mit gleicher Art und Wertung offen ist und die Runde noch in den Ablauf passt
    undo: () => {
      if (store.state !== st || st.scoringMode !== scoringMode || st.sessionType !== sessionType || !st.withFormat) return false;
      const fields = insertRound(st, change.removed);
      if (!fields) return false;
      Object.assign(st, fields);
      store.activeRound = r;
      store.activeShot = 0;
      commitEditorChange();
      return true;
    }
  });
}
