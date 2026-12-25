import { describe, expect, it } from 'vitest';
import { isIcs, parseIcs } from '../src/js/core/ics.js';

const RANGE = { from: '2026-12-01', to: '2027-12-31' };
const cal = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap(e => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const read = (...events) => parseIcs(cal(...events), RANGE);
const dates = (rule, start = '20261229T170000', extra = []) =>
  read([`DTSTART;TZID=W. Europe Standard Time:${start}`, 'UID:s', 'SUMMARY:Training - FSV', `RRULE:${rule}`, ...extra]).map(e => e.date);

describe('Kalenderdatei lesen', () => {
  it('erkennt eine Kalenderdatei', () => {
    expect(isIcs(cal())).toBe(true);
    expect(isIcs('\uFEFFBEGIN:VCALENDAR')).toBe(true);
    expect(isIcs('<html>')).toBe(false);
    expect(isIcs(null)).toBe(false);
  });

  it('einzelner Termin wie aus Outlook: Zeitzone, Umbruch, Sonderzeichen, Erinnerung', () => {
    expect(read(['DESCRIPTION:Notiz\\n', 'UID:abc', 'SUMMARY:Bewerb - FSV - IPSC Winter', ' cup\\, Finale', 'DTSTART;TZID="W. Europe: Time":20270116T090000',
      'LOCATION:Halle 1', 'BEGIN:VALARM', 'SUMMARY:Erinnerung', 'END:VALARM', 'STATUS:CONFIRMED'])).toEqual([
      { id: 'abc', date: '2027-01-16', time: '09:00', title: 'Bewerb - FSV - IPSC Wintercup, Finale', location: 'Halle 1', note: 'Notiz' }
    ]);
  });

  it('ganztägig ohne Uhrzeit; UTC wird in Ortszeit umgerechnet', () => {
    expect(read(['UID:a', 'SUMMARY:X', 'DTSTART;VALUE=DATE:20270116'])[0]).toMatchObject({ date: '2027-01-16', time: '' });
    const at = new Date(Date.UTC(2027, 0, 16, 11, 30));
    expect(read(['UID:a', 'SUMMARY:X', 'DTSTART:20270116T113000Z'])[0].time)
      .toBe(`${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`);
  });

  it('abgesagt, ohne oder mit unmöglichem Datum und außerhalb des Zeitraums entfällt; sonst nach Zeit sortiert', () => {
    const e = (uid, start, ...more) => [`UID:${uid}`, 'SUMMARY:X', `DTSTART:${start}`, ...more];
    expect(read(e('spät', '20270202T180000'), e('früh', '20270202T080000'), e('ab', '20270203T080000', 'STATUS:CANCELLED'),
      e('alt', '20261130T080000'), e('fern', '20280101T080000'), e('falsch', '20270231T080000'), ['UID:leer', 'SUMMARY:X']).map(x => x.id)).toEqual(['früh', 'spät']);
  });

  it('Serien: wöchentlich über die Sommerzeit, mit Tagen, Anzahl und Ende', () => {
    const weekly = dates('FREQ=WEEKLY');
    expect(weekly.slice(0, 3)).toEqual(['2026-12-29', '2027-01-05', '2027-01-12']);
    expect(read(['UID:s', 'SUMMARY:X', 'DTSTART;TZID=X:20270323T170000', 'RRULE:FREQ=WEEKLY;COUNT=3']).map(e => `${e.date} ${e.time}`))
      .toEqual(['2027-03-23 17:00', '2027-03-30 17:00', '2027-04-06 17:00']);
    expect(dates('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,SA;COUNT=4')).toEqual(['2026-12-29', '2027-01-02', '2027-01-12', '2027-01-16']);
    expect(dates('FREQ=DAILY;UNTIL=20261231T160000Z')).toEqual(['2026-12-29', '2026-12-30', '2026-12-31']);
  });

  it('Serien: monatlich und jährlich', () => {
    expect(dates('FREQ=MONTHLY;BYDAY=1SA;COUNT=3', '20270102T100000')).toEqual(['2027-01-02', '2027-02-06', '2027-03-06']);
    expect(dates('FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-1;COUNT=2', '20270129T100000')).toEqual(['2027-01-29', '2027-02-26']);
    expect(dates('FREQ=MONTHLY;BYMONTHDAY=31;COUNT=3', '20270131T100000')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31']);
    expect(dates('FREQ=YEARLY;BYDAY=2SA;BYMONTH=5', '20250510T100000')).toEqual(['2027-05-08']);
    expect(dates('FREQ=HOURLY')).toEqual(['2026-12-29']); // nicht unterstützt: nur der erste
  });

  it('Serie, die vor Jahren begann, liefert nur den Zeitraum', () => {
    const list = dates('FREQ=WEEKLY', '20180102T170000');
    expect(list[0]).toBe('2026-12-01');
    expect(list.at(-1)).toBe('2027-12-28');
  });

  it('Ausnahmen: ausgefallen, verschoben und abgesagt; die ID des verschobenen Termins bleibt', () => {
    const list = read(
      ['UID:s', 'SUMMARY:Training', 'DTSTART;TZID=X:20261229T170000', 'RRULE:FREQ=WEEKLY;COUNT=4', 'EXDATE;TZID=X:20270105T170000'],
      ['UID:s', 'SUMMARY:Training verlegt', 'DTSTART;TZID=X:20270114T180000', 'RECURRENCE-ID;TZID=X:20270112T170000'],
      ['UID:s', 'SUMMARY:Training', 'DTSTART;TZID=X:20270119T170000', 'RECURRENCE-ID;TZID=X:20270119T170000', 'STATUS:CANCELLED']
    );
    expect(list.map(e => [e.id, e.date, e.title])).toEqual([
      ['s#2026-12-29', '2026-12-29', 'Training'], ['s#2027-01-12', '2027-01-14', 'Training verlegt']
    ]);
  });

  it('kaputter Text ergibt keine Termine', () => {
    ['', 'BEGIN:VCALENDAR', 'BEGIN:VEVENT\nSUMMARY:x', 'egal'].forEach(t => expect(parseIcs(t, RANGE)).toEqual([]));
  });
});
