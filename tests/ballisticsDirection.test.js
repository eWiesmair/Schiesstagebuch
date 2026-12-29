// Schussrichtung, Breitengrad und Kompass des Handys (Ballistik Phase 4): Texte und Umrechnungen.
import { describe, expect, it } from 'vitest';
import {
  AZIMUTH_CHIPS, averageHeading, azimuthText, compassHeading, isFlat, latitudeText, windClockFrom
} from '../src/js/core/ballistics/direction.js';

describe('Schussrichtung und Breitengrad', () => {
  it('Schnellwahl: acht Richtungen im 45°-Raster', () => {
    expect(AZIMUTH_CHIPS.map(([l]) => l)).toEqual(['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']);
    expect(AZIMUTH_CHIPS.map(([, d]) => d)).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
  });

  it('Texte', () => {
    expect(azimuthText(92)).toBe('O 92°');
    expect(azimuthText(0)).toBe('N 0°');
    expect(azimuthText(null)).toBe('');
    expect(latitudeText(48)).toBe('48° N');
    expect(latitudeText(-33)).toBe('33° S');
    expect(latitudeText(0)).toBe('0° N');
    expect(latitudeText(null)).toBe('');
  });

  it('Windrichtung als Uhrzeit: aus der Schussrichtung = 12, von rechts = 3, von links = 9', () => {
    expect(windClockFrom(90, 90)).toBe(12);
    expect(windClockFrom(180, 90)).toBe(3);
    expect(windClockFrom(0, 90)).toBe(9);
    expect(windClockFrom(270, 90)).toBe(6);
    expect(windClockFrom(10, 350)).toBe(1); // 20° rechts von vorn
    expect(windClockFrom(340, 0)).toBe(11);
    expect(windClockFrom(null, 90)).toBeNull();
    expect(windClockFrom(90, null)).toBeNull();
  });
});

describe('Kompass des Handys', () => {
  it('Safari: webkitCompassHeading; Chrome: absolutes alpha (gegen den Uhrzeigersinn); relatives alpha zählt nicht', () => {
    expect(compassHeading({ webkitCompassHeading: 92 })).toBe(92);
    expect(compassHeading({ webkitCompassHeading: -1, alpha: 10, absolute: true })).toBe(350);
    expect(compassHeading({ alpha: 268, absolute: true })).toBe(92);
    expect(compassHeading({ alpha: 0, absolute: true })).toBe(0);
    expect(compassHeading({ alpha: 268, absolute: false })).toBeNull();
    expect(compassHeading({ alpha: null, absolute: true })).toBeNull();
    expect(compassHeading(null)).toBeNull();
  });

  it('gedrehter Bildschirm: Richtung der Bildschirm-Oberkante', () => {
    // quer (90°): Geräte-Oberkante nach West, Bildschirm-Oberkante nach Nord
    expect(compassHeading({ webkitCompassHeading: 270 }, 90)).toBe(0);
    expect(compassHeading({ alpha: 90, absolute: true }, 90)).toBe(0);
    expect(compassHeading({ webkitCompassHeading: 10 }, 270)).toBe(280);
  });

  it('flach halten: bis 35° Neigung', () => {
    expect(isFlat({ beta: 5, gamma: -10 })).toBe(true);
    expect(isFlat({ beta: 60, gamma: 0 })).toBe(false);
    expect(isFlat({ beta: 0, gamma: -40 })).toBe(false);
    expect(isFlat({})).toBe(true);
  });

  it('Mittel über den Kreis: 359° und 1° → 0°', () => {
    expect(averageHeading([359, 1])).toBeCloseTo(0, 6);
    expect(averageHeading([90, 92, 94])).toBeCloseTo(92, 6);
    expect(averageHeading([])).toBeNull();
    expect(averageHeading([0, 180])).toBe(180); // heben sich auf: letzter Wert
  });
});
