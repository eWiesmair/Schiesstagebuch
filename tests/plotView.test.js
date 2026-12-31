import { describe, expect, it } from 'vitest';
import { createPlotView, placeView, pointInView, showPoint, stepZoom, viewHalf, zoomText } from '../src/js/core/plotView.js';

const view = (extra = {}) => ({ ...createPlotView(), R: 120, ...extra });

describe('Ausschnitt im Trefferbild', () => {
  it('Punkt unter dem Finger bleibt beim Zoomen an seiner Stelle', () => {
    const v = view();
    const at = pointInView(v, 0.7, 0.4);
    expect(at.x).toBeCloseTo(48);
    expect(at.y).toBeCloseTo(24); // y nach oben
    placeView(v, 3, at, 0.7, 0.4);
    expect(viewHalf(v)).toBe(40);
    expect(pointInView(v, 0.7, 0.4).x).toBeCloseTo(at.x);
    expect(pointInView(v, 0.7, 0.4).y).toBeCloseTo(at.y);
  });
  it('Zoom 1 bis 6, der Ausschnitt bleibt im Bild', () => {
    const v = view();
    placeView(v, 99, { x: 500, y: -500 }, 0.5, 0.5);
    expect(v).toMatchObject({ z: 6, cx: 100, cy: -100 });
    placeView(v, 0.2, { x: 50, y: 50 }, 0.5, 0.5);
    expect(v.z).toBe(1);
    expect(Math.abs(v.cx) + Math.abs(v.cy)).toBe(0);
  });
  it('Stufen um den gewählten Treffer, solange er zu sehen ist, sonst um die Mitte', () => {
    const v = view();
    stepZoom(v, -1);
    expect(v.z).toBe(1);
    stepZoom(v, 1, { x: 60, y: 0 });
    expect(zoomText(v)).toBe('1,5×');
    expect(v.cx).toBeCloseTo(20);
    stepZoom(v, 1, { x: 60, y: 0 });
    expect(v).toMatchObject({ z: 2 });
    expect(v.cx).toBeCloseTo(30);
    stepZoom(v, 1, { x: -110, y: 0 });
    expect(v.cx).toBeCloseTo(30);
    v.z = 2.4; // Zwischenwert von zwei Fingern
    stepZoom(v, -1);
    expect(v.z).toBe(2);
  });
  it('showPoint verschiebt nur, wenn der Punkt nicht zu sehen ist', () => {
    const v = view({ z: 4 });
    showPoint(v, { x: 10, y: 10 });
    expect(v).toMatchObject({ cx: 0, cy: 0 });
    showPoint(v, { x: 60, y: -50 });
    expect(v).toMatchObject({ z: 4, cx: 60, cy: -50 });
    showPoint(v, null);
    expect(v.cx).toBe(60);
  });
});
