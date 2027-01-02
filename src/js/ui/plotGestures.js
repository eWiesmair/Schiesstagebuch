// Antippen, Ziehen und Zoomen auf einer Scheibe – eine Bedienung für den Trefferbild-Dialog (ui/shotPlot.js) und den
// Fleck-Assistenten (ui/ballistics/zeroWizard.js): Tippen setzt bzw. wählt einen Treffer, ein Treffer lässt sich ziehen,
// zwei Finger zoomen, freie Fläche ziehen verschiebt den Ausschnitt (nur gezoomt).
import { placeView, pointInView, viewHalf } from '../core/plotView.js';

const round1 = (v) => Math.round(v * 10) / 10;

/**
 * wrap: Element, das das SVG der Scheibe enthält. c (Rückrufe):
 * - active(): ist die Scheibe offen · view(): Ausschnitt (core/plotView.js)
 * - grab(p, half): Treffer, der bei p gezogen wird (oder null) · pick(p, half): Treffer, den ein Tipp bei p auswählt (oder null)
 * - snapshot(s): Stand vor dem Ziehen · restore(before): zurücksetzen (zweiter Finger) · move(s, p): Treffer verschieben
 * - tap(picked, p): Tipp ohne Bewegung (picked = pick-Ergebnis) · renderTarget(): nur Scheibe neu (Zoom, Ausschnitt)
 * p: Punkt in mm ab Scheibenmitte (y nach oben, auf 0,1 mm). Liefert { reset } (Finger vergessen, z. B. beim Schließen).
 */
export function bindPlotGestures(wrap, c) {
  let drag = null; // ein Finger: { s: Treffer zum Ziehen, tap: Treffer zum Auswählen (oder null), x, y: Start, at: Punkt in mm, before, moved }
  let pinch = null; // zwei Finger: { dist, z, at: Punkt zwischen den Fingern in mm }
  const pointers = new Map(); // Finger auf der Scheibe

  // Stelle im Bild als Anteil 0 … 1 (von links bzw. oben)
  function fractionOf({ x, y }) {
    const rect = wrap.querySelector('svg').getBoundingClientRect();
    return [(x - rect.left) / rect.width, (y - rect.top) / rect.height];
  }
  const pointAt = (pos) => pointInView(c.view(), ...fractionOf(pos));
  function toMm(pos) {
    const { x, y } = pointAt(pos);
    return { x: round1(x), y: round1(y) };
  }

  // Mitte und Abstand der beiden Finger
  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  function startPinch() {
    // Der erste Finger hat schon einen Treffer verschoben: zurück an die alte Stelle
    if (drag && drag.moved && drag.before) c.restore(drag.before);
    drag = null;
    const { mid, dist } = pinchState();
    pinch = { dist, z: c.view().z, at: pointAt(mid) };
  }

  function reset() {
    drag = null;
    pinch = null;
    pointers.clear();
  }

  wrap.addEventListener('pointerdown', (e) => {
    if (!c.active()) return;
    const pos = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, pos);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    e.preventDefault();
    if (pointers.size === 2) return startPinch();
    if (pointers.size > 2) return;
    const p = toMm(pos);
    const half = viewHalf(c.view());
    const s = c.grab(p, half);
    drag = { ...pos, s, tap: c.pick(p, half), at: pointAt(pos), before: s === null ? null : c.snapshot(s), moved: false };
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!c.active() || !pointers.has(e.pointerId)) return;
    const pos = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, pos);
    const view = c.view();
    if (pinch) {
      const { mid, dist } = pinchState();
      placeView(view, (pinch.z * dist) / pinch.dist, pinch.at, ...fractionOf(mid));
      return c.renderTarget();
    }
    if (!drag) return;
    if (!drag.moved && Math.hypot(pos.x - drag.x, pos.y - drag.y) < 6) return;
    drag.moved = true;
    if (drag.s !== null) {
      c.move(drag.s, toMm(pos));
    } else if (view.z > 1) {
      placeView(view, view.z, drag.at, ...fractionOf(pos));
      c.renderTarget();
    }
  });

  // Ohne Bewegung: vorhandenen Treffer auswählen bzw. neuen setzen
  wrap.addEventListener('pointerup', (e) => {
    pointers.delete(e.pointerId);
    pinch = null;
    if (!c.active() || !drag) return;
    const { tap, moved } = drag;
    drag = null;
    if (!moved) c.tap(tap, toMm({ x: e.clientX, y: e.clientY }));
  });

  wrap.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    pinch = null;
    drag = null;
  });

  return { reset };
}
