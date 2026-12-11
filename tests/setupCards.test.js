import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import { getSetupCardSummaries } from '../src/js/ui/setupCards.js';

// Kurzinfos der zugeklappten Setup-Karten (Pille im Kartenkopf)
describe('getSetupCardSummaries', () => {
  const ranges = [{ id: 'r1', name: 'FSV1864 Amstetten', city: 'Mauer', distances: [] }];
  const profiles = [{ id: 'p1', name: 'Ringwertung', scoringMode: 'rings' }];

  it('Bewerb: Art · Datum · Stand, Waffe, Wertung · Distanz · Ablauf, Platz, Bericht', () => {
    const st = createNewEditorState({
      sessionType: 'competition', date: '2026-12-11', rangeId: 'r1', location: 'FSV1864 Amstetten',
      distance: '12.5m', roundsCount: 4, shotsPerRound: 5, placement: 3, participants: 17,
      competitionReport: 'x'.repeat(180)
    });
    const s = getSetupCardSummaries(st, { ranges, profiles: [] });
    expect(s.generalCard).toBe('Bewerb · 11.12. · FSV1864 Amstetten');
    expect(s.weaponCard).toBe('Keine Waffe');
    expect(s.scoringCard).toMatch(/ · 12\.5m · 4 × 5$/);
    expect(s.resultCard).toBe('Platz 3 / 17');
    expect(s.notesCard).toBe('180 Zeichen');
  });

  it('Waffe mit Kaliber und Munition; Stand aus älterem Eintrag über den Namen', () => {
    const st = createNewEditorState({
      sessionType: 'training', date: '2026-01-05', location: 'Alter Stand',
      weaponName: 'Glock 17', weaponCaliber: '9mm', ammo: 'S&B 124gr'
    });
    const s = getSetupCardSummaries(st, { ranges, profiles });
    expect(s.generalCard).toBe('Training · 05.01. · Alter Stand');
    expect(s.weaponCard).toBe('Glock 17 · 9mm · S&B 124gr');
    expect(s.notesCard).toBe('Leer');
    expect(s.sensorBlock).toBe('Aus');
  });

  it('Siegerehrung: Gesamtergebnis mit Höchstwert; Weiterbildung: nur Schusszahl', () => {
    const ceremony = createNewEditorState({ sessionType: 'ceremony', placement: 1, awardResult: 1124, awardMax: 1200 });
    expect(getSetupCardSummaries(ceremony).resultCard).toMatch(/^Platz 1 · 1124 \/ 1200 /);
    const course = createNewEditorState({ sessionType: 'course', shotCount: 120 });
    expect(getSetupCardSummaries(course).scoringCard).toBe('120 Schuss');
  });
});
