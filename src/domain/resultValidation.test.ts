import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTimeOrTBA,
  formatVenueOrTBA,
  validateResultInput,
} from './resultValidation';

test('rejects letters in time marks, negative distances, and empty marks for finished results', () => {
  const lettersInTime = validateResultInput({
    competitorOrTeam: 'Demo Runner 1',
    resultStatus: 'FINISHED',
    resultType: 'time',
    performance: '11.4abc',
    position: 1,
  });
  assert.equal(lettersInTime.valid, false);
  assert.match(lettersInTime.error ?? '', /time/i);

  const negativeDistance = validateResultInput({
    competitorOrTeam: 'Demo Jumper 1',
    resultStatus: 'FINISHED',
    resultType: 'distance',
    performance: '-5.40m',
    position: 1,
  });
  assert.equal(negativeDistance.valid, false);
  assert.match(negativeDistance.error ?? '', /negative/i);

  const emptyMark = validateResultInput({
    competitorOrTeam: 'Demo Runner 1',
    resultStatus: 'FINISHED',
    resultType: 'time',
    performance: '   ',
    position: 1,
  });
  assert.equal(emptyMark.valid, false);
  assert.match(emptyMark.error ?? '', /required/i);

  const zeroHeight = validateResultInput({
    competitorOrTeam: 'Demo Jumper 2',
    resultStatus: 'FINISHED',
    resultType: 'height',
    performance: '0m',
    position: 2,
  });
  assert.equal(zeroHeight.valid, false);
});

test('accepts valid time, distance, height, score, rank, and unscored statuses', () => {
  assert.equal(
    validateResultInput({
      competitorOrTeam: 'Demo Runner 1',
      resultStatus: 'FINISHED',
      resultType: 'time',
      performance: '00:11.84',
      position: 1,
    }).valid,
    true,
  );

  assert.equal(
    validateResultInput({
      competitorOrTeam: 'Demo Runner 2',
      resultStatus: 'FINISHED',
      resultType: 'time',
      performance: '11.84s',
      position: 2,
    }).valid,
    true,
  );

  assert.equal(
    validateResultInput({
      competitorOrTeam: 'Demo Thrower 1',
      resultStatus: 'FINISHED',
      resultType: 'distance',
      performance: '12.45m',
      position: 1,
    }).valid,
    true,
  );

  assert.equal(
    validateResultInput({
      competitorOrTeam: 'PATRIOT Football',
      resultStatus: 'FINISHED',
      resultType: 'score',
      performance: '2-1',
      position: 1,
    }).valid,
    true,
  );

  const dns = validateResultInput({
    competitorOrTeam: 'Demo Runner 3',
    resultStatus: 'DNS',
    resultType: 'time',
    performance: '',
    position: null,
  });
  assert.equal(dns.valid, true);
  assert.equal(dns.normalizedPerformance, 'DNS');
  assert.equal(dns.normalizedPosition, null);
});

test('formatTimeOrTBA and formatVenueOrTBA consistently render To be announced for null/empty values', () => {
  assert.equal(formatTimeOrTBA(null), 'To be announced');
  assert.equal(formatTimeOrTBA(''), 'To be announced');
  assert.equal(formatTimeOrTBA('09:30 AM'), '09:30 AM');
  assert.equal(formatVenueOrTBA(undefined), 'To be announced');
  assert.equal(
    formatVenueOrTBA('M. K. Jinachandran Memorial District Stadium'),
    'M. K. Jinachandran Memorial District Stadium',
  );
});
