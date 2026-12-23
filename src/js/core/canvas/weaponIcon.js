// Waffen-Symbol im Kopf der Grafik (Pistole, AR, Präzisionsgewehr).
import { outlinePath } from './shapes.js';

const DARK = '#15181E';

// Umrisse als Punktlisten für outlinePath (Maße des Symbols vor dem Skalieren)
const PISTOL = [
  [4, 5], [9, 5], [10, 2], [14, 2], [15, 5], [84, 5], [86, 2], [92, 2], [94, 6], [100, 10], [99, 15],
  [105, 19], [100, 24], [94, 26], [104, 62], [105, 67, 99, 67], [79, 67], [75, 67, 74, 63], [66, 36], [62, 35],
  [59, 41], [57, 45, 51, 45], [39, 45], [34, 45, 33, 40], [32, 30], [8, 30], [4, 26]
];
const PISTOL_GUARD = [[39, 29], [58, 29], [55, 39], [40, 39]];
const AR = [
  [0, 21], [14, 21], [14, 23], [26, 23], [26, 18], [80, 18], [84, 18], [84, 11], [106, 11], [106, 18],
  [126, 18], [128, 21], [166, 21], [166, 48], [156, 48], [140, 35], [120, 35], [126, 56], [114, 58], [106, 39],
  [94, 39], [91, 44], [84, 44], [80, 66], [68, 65], [72, 36], [26, 33], [26, 29], [14, 29], [14, 31], [0, 31]
];
const RIFLE = [
  [0, 24], [13, 24], [13, 26], [54, 26], [58, 23], [128, 23], [134, 20], [164, 20], [168, 24], [178, 24],
  [178, 52], [166, 52], [162, 42], [138, 42], [132, 38], [134, 58], [122, 58], [118, 41], [106, 41], [104, 53],
  [90, 53], [90, 39], [44, 37], [34, 54], [28, 54], [37, 37], [13, 33], [13, 35], [0, 35]
];
const RIFLE_SCOPE = [
  [58, 7], [74, 7], [80, 10], [95, 10], [95, 6], [102, 6], [102, 10], [114, 10], [120, 8], [132, 8], [132, 17],
  [120, 17], [114, 15], [80, 15], [74, 18], [58, 18]
];

const fillOutline = (c, points) => { outlinePath(c, points); c.fill(); };

// Je Waffe: Breite bis zum rechten Rand, Abstand oben, Maßstab und Zeichnung (Füllung ist beim Aufruf gold)
const WEAPONS = {
  pistol: {
    width: 104, top: 3, scale: 0.95,
    draw(c) {
      fillOutline(c, PISTOL);
      c.fillStyle = DARK;
      fillOutline(c, PISTOL_GUARD);
      // Abzug
      c.strokeStyle = '#C2A478';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(52, 29); c.quadraticCurveTo(49, 34, 52, 38);
      c.stroke();
      // Trennlinie Verschluss / Griffstück
      c.strokeStyle = 'rgba(20, 22, 26, 0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(6, 18); c.lineTo(95, 18);
      c.stroke();
    }
  },
  ar: {
    width: 156, top: 4, scale: 0.92,
    draw(c) {
      fillOutline(c, AR);
      c.fillStyle = '#16191F';
      for (let i = 0; i < 4; i++) c.fillRect(32 + i * 11, 23, 7, 3.5);
    }
  },
  precision: {
    width: 166, top: 2, scale: 0.92,
    draw(c) {
      fillOutline(c, RIFLE);
      fillOutline(c, RIFLE_SCOPE);
      c.fillRect(82, 15, 5, 8);
      c.fillRect(108, 15, 5, 8);
      c.fillStyle = DARK;
      c.fillRect(142, 30, 20, 8);
    }
  }
};

/** Symbol rechtsbündig an rightX zeichnen; unbekannte Waffe: nichts. */
export function drawWeaponIcon(c, rightX, topY, weaponIcon) {
  const weapon = WEAPONS[weaponIcon];
  if (!weapon) return;
  c.save();
  const gold = c.createLinearGradient(0, topY, 0, topY + 66);
  gold.addColorStop(0, '#D2B589');
  gold.addColorStop(1, '#AE8D60');
  c.fillStyle = gold;
  c.translate(rightX - weapon.width, topY + weapon.top);
  c.scale(weapon.scale, weapon.scale);
  weapon.draw(c);
  c.restore();
}
