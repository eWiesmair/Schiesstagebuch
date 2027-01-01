// Analyse: wie Einträge derselben Scheibe zusammen zählen, deren Innenzone mal als X und mal als eigene Zahl gewertet wurde
// (Einstellungen → Analyse, Nutzer 2027-01-01). Die Lage der Treffer hängt nicht von der Wertung ab.
// Geteilte Einstellung analysisOptions (core/settings.js): Cloud-Abgleich und JSON-Backup. Die Einträge selbst bleiben unverändert.
// innerZone: 'plot' = nur die Trefferlage gemeinsam (Ringe je Wertung getrennt) · 'plus' = alles gemeinsam, Innenzone als eigene Zahl ·
// 'x' = alles gemeinsam, Innenzone als X
export const INNER_ZONE_MODES = ['plot', 'plus', 'x'];
export const DEFAULT_ANALYSIS_OPTIONS = { innerZone: 'plot' };
export const ANALYSIS_OPTION_LABELS = { innerZone: 'Wertung der Innenzone' };
export const INNER_ZONE_LABELS = {
  plot: 'Nur Trefferlage gemeinsam',
  plus: 'Alles gemeinsam, Innenzone als eigene Zahl',
  x: 'Alles gemeinsam, Innenzone als X'
};

/** Fehlendes oder Ungültiges wird zum Standard. */
export function sanitizeAnalysisOptions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return { innerZone: INNER_ZONE_MODES.includes(src.innerZone) ? src.innerZone : DEFAULT_ANALYSIS_OPTIONS.innerZone };
}
