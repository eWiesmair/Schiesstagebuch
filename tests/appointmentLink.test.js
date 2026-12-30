import { describe, expect, it } from 'vitest';
import { normalizeAppointmentLink } from '../src/js/core/appointmentLink.js';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { collectSyncRecords, hashRecord } from '../src/js/core/journal.js';
import { cloneSessionToEditor, createNewEditorState, pickTemplateFields } from '../src/js/core/model.js';
import { toStoredSession } from '../src/js/core/session.js';

const AT = '2026-12-30T10:00:00.000Z';
const link = { id: 'uid-1#2026-12-30', key: 'Bewerb 2|CS2-K-FSV-25-P10|3x10', index: 1 };
const stored = (over = {}) => toStoredSession(createNewEditorState({ date: '2026-12-30', ...over }), { id: 's1', createdAt: AT, updatedAt: AT });

describe('Verknüpfung mit dem Termin am Eintrag', () => {
  it('nimmt nur Verknüpfungen mit Kennung an', () => {
    expect(normalizeAppointmentLink({ ...link, extra: 1 })).toEqual(link);
    expect(normalizeAppointmentLink({ id: 'x', index: -1 })).toEqual({ id: 'x', key: '', index: 0 });
    expect([null, undefined, 'x', {}, { id: '' }].map(normalizeAppointmentLink)).toEqual(Array(5).fill(null));
  });

  it('das Feld fehlt ohne Termin ganz; „Neuer Eintrag“ und „Als Vorlage“ übernehmen es nicht', () => {
    expect(createNewEditorState()).not.toHaveProperty('appointment');
    expect(cloneSessionToEditor({ appointment: link }).appointment).toEqual(link);
    expect(pickTemplateFields(cloneSessionToEditor({ appointment: link }))).not.toHaveProperty('appointment');
  });

  it('übersteht Backup und Cloud-Abgleich und steht im Abgleich-Dialog', () => {
    const s = stored({ appointment: link });
    expect(s).toMatchObject({ appointment: link, schemaVersion: SESSION_SCHEMA_VERSION });
    const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [s], meta: {} })));
    expect(normalizeImportedSession(extractBackupSessions(file)[0])).toMatchObject({ id: 's1', appointment: link });
    const { record } = collectSyncRecords({ sessions: [s], meta: {} }).find(r => r.kind === 'session');
    expect(record.appointment).toEqual(link);
    expect(hashRecord(record)).not.toBe(hashRecord({ ...record, appointment: { ...link, index: 0 } }));
    expect(describeSessionChanges(stored(), s)).toEqual([{ field: 'appointment', label: 'Termin', from: 'bisher', to: 'geändert' }]);
  });
});
