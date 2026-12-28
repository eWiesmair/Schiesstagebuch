// Was der Reiter „Treffer“ bzw. „Stages“ gerade bearbeitet: bei IPSC die geöffnete Stage, sonst den Eintrag selbst.
import { stageView, usesStages } from '../core/stages.js';
import { store } from '../store.js';

/** Geöffnete Stage des Eintrags im Editor; null = Liste bzw. Eintrag ohne Stages */
export function getActiveStage() {
  if (!usesStages(store.state) || store.activeStage === null) return null;
  return store.state.stages[store.activeStage] || null;
}

/** Stand für Raster, Tastenfeld und Tasten: bei IPSC die geöffnete Stage in der Form eines Eintrags (gleiche rounds), sonst der Eintrag */
export function getHitsState() {
  const stage = getActiveStage();
  return stage ? stageView(store.state, stage) : store.state;
}
