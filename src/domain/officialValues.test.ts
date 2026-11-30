import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMITTEE_DEFAULTS,
  KALPETTA_FACILITY_CHECKLIST,
  NOT_AVAILABLE_LABEL,
  TBA_LABEL,
  formatOfficialTime,
  formatOfficialValue,
  formatOfficialVenue,
} from './officialValues';
import {
  DEMO_ENTRIES,
  DEMO_RESULTS,
  INITIAL_SETTINGS,
  OFFICIAL_EVENTS,
  OFFICIAL_HOUSES,
} from './officialSeed';

test('formatOfficialValue turns null, undefined, and blank values into To be announced or custom fallback', () => {
  assert.equal(formatOfficialValue(null), TBA_LABEL);
  assert.equal(formatOfficialValue(undefined), TBA_LABEL);
  assert.equal(formatOfficialValue('   '), TBA_LABEL);
  assert.equal(formatOfficialValue('', NOT_AVAILABLE_LABEL), NOT_AVAILABLE_LABEL);
  assert.equal(formatOfficialValue('Kalpetta'), 'Kalpetta');
  assert.equal(formatOfficialTime(null), TBA_LABEL);
  assert.equal(formatOfficialTime('09:30'), '09:30');
  assert.equal(formatOfficialVenue(''), TBA_LABEL);
});

test('Official Resource Kit v1.0.0 seed facts match README and verification checklist', () => {
  assert.equal(OFFICIAL_HOUSES.length, 4);
  assert.deepEqual(
    OFFICIAL_HOUSES.map((h) => h.name),
    ['PATRIOT', 'EMIZANO', 'ROZARIO', 'CATALONIA'],
  );
  assert.equal(OFFICIAL_EVENTS.length, 25);
  assert.equal(INITIAL_SETTINGS.version, '1.0.0');
  assert.equal(INITIAL_SETTINGS.websiteDemonstrationDate, '2026-12-02');

  const girlsPenalty = OFFICIAL_EVENTS.find((e) => e.event_id === 'sport-girls-24');
  assert.ok(girlsPenalty);
  assert.equal(girlsPenalty.minParticipants, 5);
  assert.equal(girlsPenalty.maxParticipants, null);

  const girlsWalk = OFFICIAL_EVENTS.find((e) => e.event_id === 'ath-girls-walk-25');
  assert.ok(girlsWalk);
  assert.equal(girlsWalk.distanceMetres, null);

  // 32 clearly-labelled DEMO athletes (8 per house) with photoConsent=false
  assert.equal(DEMO_ENTRIES.length, 32);
  for (const house of OFFICIAL_HOUSES) {
    const count = DEMO_ENTRIES.filter((e) => e.houseId === house.id).length;
    assert.equal(count, 8, `Expected 8 DEMO athletes for ${house.name}`);
  }
  assert.ok(DEMO_ENTRIES.every((e) => e.isDemo === true && e.photoConsent === false));

  // 4 DEMO results covering draft, submitted, returned, and approved workflow states (none published publicly)
  assert.equal(DEMO_RESULTS.length, 4);
  assert.ok(DEMO_RESULTS.every((r) => r.isDemo === true));
  const statuses = new Set(DEMO_RESULTS.map((r) => r.workflow_status));
  assert.ok(statuses.has('draft'));
  assert.ok(statuses.has('submitted'));
  assert.ok(statuses.has('returned'));
  assert.ok(statuses.has('approved'));
  assert.equal(statuses.has('published'), false);

  // Kalpetta facility checklist keeps all unverified items as "To be announced"
  const unverifiedFacilities = KALPETTA_FACILITY_CHECKLIST.filter((i) => !i.verified);
  assert.ok(unverifiedFacilities.length >= 6);
  assert.ok(unverifiedFacilities.every((i) => i.status === TBA_LABEL));
  assert.ok(COMMITTEE_DEFAULTS.length >= 5);
});
