import { describe, expect, it } from 'vitest';
import { describeConnections } from '../src/js/core/connections.js';

describe('describeConnections', () => {
  const none = { connected: false, problem: false };
  const on = { connected: true, problem: false };
  it('zählt, was verbunden ist; ohne Verbindung keine Kurzinfo', () => {
    expect(describeConnections([none, none])).toEqual({ text: '', tone: '' });
    expect(describeConnections([on, none])).toEqual({ text: '1 aktiv', tone: 'ok' });
    expect(describeConnections([on, on])).toEqual({ text: '2 aktiv', tone: 'ok' });
  });
  it('ein Problem geht vor, auch bei halb fertiger Einrichtung', () => {
    expect(describeConnections([on, { connected: true, problem: true }])).toEqual({ text: 'Bitte prüfen', tone: 'warn' });
    expect(describeConnections([on, { connected: false, problem: true }])).toEqual({ text: 'Bitte prüfen', tone: 'warn' });
  });
});
