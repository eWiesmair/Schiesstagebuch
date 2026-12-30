// Ausschnitt der Scheibe im Trefferbild-Dialog: Zoom und Verschieben (mm ab Scheibenmitte, y nach oben).
export const MAX_PLOT_ZOOM = 6;
const ZOOM_STEPS = [1, 1.5, 2, 3, 4, MAX_PLOT_ZOOM];

/* view = { R: Radius des Ausschnitts ohne Zoom (mm), z: Zoom 1 … MAX_PLOT_ZOOM, cx, cy: Mitte des Ausschnitts } */
export const createPlotView = () => ({ R: 1, z: 1, cx: 0, cy: 0 });

/** Halbe Seitenlänge des sichtbaren Ausschnitts in mm. */
export const viewHalf = (view) => view.R / view.z;

const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));

/**
 * Zoom z so einstellen, dass der Punkt at { x, y } bei fx/fy im Bild liegt (0 … 1 von links bzw. oben).
 * Der Ausschnitt bleibt immer innerhalb des Bilds ohne Zoom.
 */
export function placeView(view, z, at, fx, fy) {
  view.z = Math.max(1, Math.min(MAX_PLOT_ZOOM, z));
  const half = viewHalf(view);
  const lim = view.R - half;
  view.cx = clamp(at.x - (2 * fx - 1) * half, lim);
  view.cy = clamp(at.y + (2 * fy - 1) * half, lim);
}

/** Punkt (mm) bei fx/fy im Bild. */
export function pointInView(view, fx, fy) {
  const half = viewHalf(view);
  return { x: view.cx + (2 * fx - 1) * half, y: view.cy - (2 * fy - 1) * half };
}

const isVisible = (view, p) => Math.max(Math.abs(p.x - view.cx), Math.abs(p.y - view.cy)) <= viewHalf(view) * 0.92;

/** Knöpfe − / +: nächste Stufe um den Punkt focus (nur wenn er zu sehen ist), sonst um die Mitte des Ausschnitts. */
export function stepZoom(view, dir, focus = null) {
  const z = dir > 0 ? ZOOM_STEPS.find(s => s > view.z + 0.01) : [...ZOOM_STEPS].reverse().find(s => s < view.z - 0.01);
  if (!z) return;
  const at = focus && isVisible(view, focus) ? focus : { x: view.cx, y: view.cy };
  const half = viewHalf(view);
  placeView(view, z, at, ((at.x - view.cx) / half + 1) / 2, (1 - (at.y - view.cy) / half) / 2);
}

/** Ausschnitt auf p legen, wenn p nicht zu sehen ist (z. B. nächster Grenzfall). */
export function showPoint(view, p) {
  if (p && !isVisible(view, p)) placeView(view, view.z, p, 0.5, 0.5);
}

export const zoomText = (view) => `${String(Math.round(view.z * 10) / 10).replace('.', ',')}×`;
