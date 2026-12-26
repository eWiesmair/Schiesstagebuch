// Gesichter zum Gefühl (1–5, core/feeling.js) als SVG in der Textfarbe; Rahmen 24 × 24.
const EYES = '<path d="M8.8 9.8v.3M15.2 9.8v.3"/>';
const FACES = {
  1: '<path d="M6.8 10.2q1.4 1.3 2.8 0M14.4 10.2q1.4 1.3 2.8 0M6.6 7.6l2.6-1M17.4 7.6l-2.6-1M9 16.8q3-3.2 6 0"/>',
  2: `${EYES}<path d="M8.6 16q3.4-2.4 6.8 0"/>`,
  3: `${EYES}<path d="M8.6 15.2h6.8"/>`,
  4: `${EYES}<path d="M8.4 14.2q3.6 3 7.2 0"/>`,
  5: '<path d="M7 10.4q1.5-1.9 3 0M14 10.4q1.5-1.9 3 0"/><path d="M8 13.4h8q-.6 4.2-4 4.2t-4-4.2z" fill="currentColor"/>'
};

export function feelingFace(value, size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="9.6"/>${FACES[value]}</svg>`;
}
