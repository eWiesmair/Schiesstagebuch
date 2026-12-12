// MantisX-CSV-Testdaten (gemeinsam für e2e/mantisImport.spec.js und e2e-firebase/cloud.spec.js)
// Aufbau wie ein MantisX-Export, Werte erfunden/anonymisiert (12.11.2026, Uhrzeiten UTC)
export const SESSIONS = `Username,demo
Sessions,3
Shots,6
Average Score,73.8

ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count,Notes,Comments,Handedness
10000500,2026-11-12 17:45:38 UTC,0.0,dry practice,pistol,Muster P1 .9mm,Holster-Ziehen-Analyse,2,,,Right
10000400,2026-11-12 17:39:16 UTC,81.4,dry practice,pistol,Muster P1 .9mm,Nur Schießhand,2,,,Right
10000100,2026-10-30 14:54:45 UTC,89.9,live fire,pistol,Muster P1 .9mm,Open Training,2,,,Right
`;
export const SHOTS = `Session ID,Date,Time Stamp,Score,Split,Angle,Problem,Recovery Time,Recoil Angle,Recoil Width,Muzzle Rise,Holster-Time to Grip,Holster-Time to Pull,Holster-Time to Horizontal,Holster-Time to Target,Holster-Time to Shot,Holster-Total Time
10000500,2026-11-12 17:45:38+00:00,2026-11-12 17:45:57.573000+00:00,89.1,2.77,58.39,HEELING,,,,,0.49,0.38,0.33,0.21,1.36,2.77
10000500,2026-11-12 17:45:38+00:00,2026-11-12 17:46:09.200000+00:00,77.4,3.53,259.49,PUSHING FORWARD,,,,,0.75,0.0,0.74,0.0,2.04,3.53
10000400,2026-11-12 17:39:16+00:00,2026-11-12 17:39:30.000000+00:00,80.0,0.00,283.12,TIGHTENING GRIP,,,,,,,,,,
10000400,2026-11-12 17:39:16+00:00,2026-11-12 17:40:16.500000+00:00,83.0,46.50,241.91,GREAT SHOT,,,,,,,,,,
10000100,2026-10-30 14:54:45+00:00,2026-10-30 14:55:00.000000+00:00,90.0,0.00,283.12,PUSHING,,,,,,,,,,
10000100,2026-10-30 14:54:45+00:00,2026-10-30 14:56:00.000000+00:00,89.8,60.00,283.12,GREAT SHOT,,,,,,,,,,
`;
export const csv = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

// Beide Dateien des Exports für setInputFiles
export const mantisFiles = () => [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)];
