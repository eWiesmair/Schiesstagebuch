import { describe, expect, it } from 'vitest';
import { planNavigation } from '../src/js/core/navStack.js';

describe('planNavigation', () => {
  it('neue Ansicht → oben drauf', () => {
    expect(planNavigation(['home'], 'logbook')).toEqual({ type: 'push' });
    expect(planNavigation(['home', 'logbook'], 'entry')).toEqual({ type: 'push' });
  });
  it('gleiche Ansicht → nichts', () => {
    expect(planNavigation(['home', 'logbook'], 'logbook')).toEqual({ type: 'none' });
  });
  it('Ansicht schon im Verlauf → zurückspringen', () => {
    expect(planNavigation(['home', 'logbook', 'entry'], 'home')).toEqual({ type: 'back', steps: 2 });
    expect(planNavigation(['home', 'logbook', 'entry', 'editor'], 'entry')).toEqual({ type: 'back', steps: 1 });
  });
  it('ohne Stapel → oben drauf', () => {
    expect(planNavigation(undefined, 'home')).toEqual({ type: 'push' });
  });
});
