// Mantis-Laser-Academy-CSV-Testdaten (gemeinsam für e2e/laserImport.spec.js und tests/laserImport.test.js)
// Aufbau wie ein Laser-Academy-Export, alle Werte erfunden (November 2026, Uhrzeiten UTC).
// Scheiben: 4-7 Ringscheibe, 40-43 Formen, 28-31 Zahlen (bekannt), 900-903 erfunden (unbekannt, nicht im Angebot der Laser Academy).
const T = (ids) => `"[${ids.map(id => `{""ID"": ""${id}"", ""center"": {""x"": 0.1, ""y"": 0.0}, ""isControl"": false, ""shape"": ""fiducial""}`).join(', ')}]"`;
const WALL = T(['40-43', '28-31', '4-7']);
const IMG = 'https://example.invalid/laser-academy/fiducial_targets/40-43/summary.png';

export const LASER_SESSIONS = `Username,demo
Sessions,4
Shots,16
Average Score,4.5

ID,Date,Targets,Start Time,End Time,Par Time,Drill Name,Num Players,Target Distance Yards,View Aspect,Firearm
30000004,2026-12-01 08:00:04.000000+00:00,${T(['4-7', '900-903'])},2026-11-22 18:00:00.000000+00:00,2026-11-22 18:01:30.000000+00:00,0.0,Open Shooting - Multi-Target,1,3.2808398950131235,2.48,
30000003,2026-12-01 08:00:03.000000+00:00,${WALL},2026-11-21 17:10:00.000000+00:00,2026-11-21 17:12:30.000000+00:00,0.0,Open Shooting - Multi-Target,1,3.2808398950131235,2.48,
30000002,2026-12-01 08:00:02.000000+00:00,${WALL},2026-11-21 17:05:00.000000+00:00,2026-11-21 17:06:00.000000+00:00,0.0,Bullseye 5-Shot,1,3.2808398950131235,2.48,
30000001,2026-12-01 08:00:01.000000+00:00,${T(['40-43'])},2026-11-20 10:00:00.000000+00:00,2026-11-20 10:00:30.000000+00:00,0.0,Tutorial - Basics,1,1.0,2.48,
`;

const shot = (id, i, score, x, y, time, targets = WALL) => `${id},2026-12-01 08:00:00.000000+00:00,${score},0,${i},${x},${y},${time},${targets},${IMG}`;
export const LASER_SHOTS = `Username,demo
Sessions,4
Shots,16
Average Score,4.5
Visualization,"(position_x * origin_x, position_y * origin_y)"
origin_x,width(Image)
origin_y,height(Image)

Session ID,Date,Score,Player Index,Index,Position X,Position Y,Time,Targets,Image
${shot(30000001, 0, '0.0', '0.0', '0.0', 4.2, T(['40-43']))}
${shot(30000001, 1, '0.0', '0.0', '0.0', 5.1, T(['40-43']))}
${shot(30000002, 1, '9.0', 0.52, 0.47, 6.5)}
${shot(30000002, 0, '10.0', 0.5, 0.496, 7.0)}
${shot(30000002, 2, '9.0', 0.47, 0.51, 6.1)}
${shot(30000002, 3, '8.0', 0.54, 0.44, 9.8)}
${shot(30000002, 4, '10.0', 0.505, 0.49, 5.9)}
${shot(30000003, 0, '10.0', 0.49, 0.5, 4.4)}
${shot(30000003, 1, '1.0', 0.3, 0.27, 5.2)}
${shot(30000003, 2, '1.0', 0.51, 0.53, 6.0)}
${shot(30000003, 3, '0.0', 0.9, 0.07, 7.7)}
${shot(30000003, 4, '0.0', '0.0', '0.0', 3.3)}
${shot(30000003, 5, '9.0', 0.53, 0.47, 5.5)}
${shot(30000004, 0, '10.0', 0.5, 0.5, 6.0, T(['4-7', '900-903']))}
${shot(30000004, 1, '1.0', 0.2, 0.3, 4.0, T(['4-7', '900-903']))}
${shot(30000004, 2, '9.0', 0.46, 0.47, 5.0, T(['4-7', '900-903']))}
`;

// Erfundene Sessions auf weiteren Scheiben der Laser Academy (Kennungen wie im echten Angebot, Werte erfunden):
// 30000101: IPSC-Scheibe 96-99 + Zwei Kreise 132-135, 30000102: Symbole 100-103 (Querformat)
const PAIR = T(['96-99', '132-135']);
const SYM = T(['100-103']);
export const LASER_MORE_SESSIONS = `Username,demo
Sessions,2
Shots,7
Average Score,2.0

ID,Date,Targets,Start Time,End Time,Par Time,Drill Name,Num Players,Target Distance Yards,View Aspect,Firearm
30000102,2026-12-01 08:00:02.000000+00:00,${SYM},2026-11-24 18:10:00.000000+00:00,2026-11-24 18:11:00.000000+00:00,0.0,Open Shooting - Single Target,1,3.2808398950131235,2.48,
30000101,2026-12-01 08:00:01.000000+00:00,${PAIR},2026-11-24 18:00:00.000000+00:00,2026-11-24 18:02:00.000000+00:00,0.0,Open Shooting - Multi-Target,1,3.2808398950131235,2.48,
`;
const moreShot = (id, i, score, x, y, targets) => `${id},2026-12-01 08:00:00.000000+00:00,${score},0,${i},${x},${y},4.0,${targets},https://example.invalid/x.png`;
export const LASER_MORE_SHOTS = `Username,demo
Sessions,2
Shots,7
Average Score,2.0
Visualization,"(position_x * origin_x, position_y * origin_y)"
origin_x,width(Image)
origin_y,height(Image)

Session ID,Date,Score,Player Index,Index,Position X,Position Y,Time,Targets,Image
${moreShot(30000101, 0, '5.0', 0.513, 0.35, PAIR)}
${moreShot(30000101, 1, '3.0', 0.5, 0.605, PAIR)}
${moreShot(30000101, 2, '1.0', 0.25, 0.4, PAIR)}
${moreShot(30000101, 3, '0.0', 0.95, 0.05, PAIR)}
${moreShot(30000101, 4, '2.0', 0.505, 0.265, PAIR)}
${moreShot(30000102, 0, '1.0', 0.9, 0.75, SYM)}
${moreShot(30000102, 1, '1.0', 0.5, 0.5, SYM)}
`;

export const laserCsv = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
export const laserFiles = () => [laserCsv('demo-sessions.csv', LASER_SESSIONS), laserCsv('demo-shots.csv', LASER_SHOTS)];
