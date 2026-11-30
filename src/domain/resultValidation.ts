import type { EventResult, ResultStatus } from './types';

export interface ResultValidationInput {
  competitorOrTeam: string;
  resultStatus: ResultStatus;
  resultType: EventResult['result_type'];
  performance: string | null | undefined;
  position: number | string | null | undefined;
}

export interface ResultValidationOutcome {
  valid: boolean;
  error?: string;
  normalizedPerformance: string;
  normalizedPosition: number | null;
}

const VALID_RESULT_STATUSES = new Set<ResultStatus>([
  'FINISHED',
  'DNS',
  'DNF',
  'DQ',
  'WITHDRAWN',
  'UNRANKED',
]);

const VALID_RESULT_TYPES = new Set<EventResult['result_type']>([
  'time',
  'distance',
  'height',
  'score',
  'rank',
]);

/**
 * Validates judge/staff result marks strictly before persisting:
 * - Rejects empty performance marks for FINISHED results.
 * - Rejects letters in time marks (allows formats like 11.45, 11.45s, 01:23.45, 1:05:12.5).
 * - Rejects negative or non-positive numbers in distance/height marks (allows e.g. 5.82, 5.82m, 165cm).
 * - Rejects invalid scores or non-integer/out-of-range positions.
 */
export function validateResultInput(
  input: ResultValidationInput,
): ResultValidationOutcome {
  const competitor = String(input.competitorOrTeam ?? '').trim();
  if (competitor.length < 2 || competitor.length > 120) {
    return {
      valid: false,
      error: 'Competitor or team name must be between 2 and 120 characters.',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  if (!VALID_RESULT_STATUSES.has(input.resultStatus)) {
    return {
      valid: false,
      error: 'Invalid result status.',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  if (!VALID_RESULT_TYPES.has(input.resultType)) {
    return {
      valid: false,
      error: 'Invalid result mark type.',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  const rawPerformance = String(input.performance ?? '').trim();

  if (input.resultStatus !== 'FINISHED') {
    return {
      valid: true,
      normalizedPerformance: rawPerformance || input.resultStatus,
      normalizedPosition: null,
    };
  }

  // FINISHED results require a valid integer position >= 1
  const posNum =
    typeof input.position === 'number'
      ? input.position
      : typeof input.position === 'string' && input.position.trim() !== ''
        ? Number(input.position)
        : NaN;

  if (!Number.isInteger(posNum) || posNum < 1 || posNum > 100) {
    return {
      valid: false,
      error: 'Finished results require a whole finishing position between 1 and 100.',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  if (!rawPerformance) {
    return {
      valid: false,
      error: 'Performance mark is required for finished results (cannot be empty).',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  if (rawPerformance.length > 48) {
    return {
      valid: false,
      error: 'Performance mark must be 48 characters or fewer.',
      normalizedPerformance: '',
      normalizedPosition: null,
    };
  }

  if (input.resultType === 'time') {
    // Disallow negative signs or letters (except a single optional trailing 's' unit).
    const timeRegex = /^(?:(\d{1,2}):)?(?:(\d{1,2}):)?(\d{1,3}(?:\.\d{1,3})?)\s*s?$/i;
    const match = rawPerformance.match(timeRegex);
    if (!match) {
      return {
        valid: false,
        error:
          'Invalid time mark. Use numbers only (e.g. 11.45s, 00:54.20, or 4:18.5) with no letters or negative values.',
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }

    const parts = rawPerformance.replace(/s$/i, '').trim().split(':').map(Number);
    const totalSeconds =
      parts.length === 3
        ? parts[0] * 3600 + parts[1] * 60 + parts[2]
        : parts.length === 2
          ? parts[0] * 60 + parts[1]
          : parts[0];

    if (
      !Number.isFinite(totalSeconds) ||
      totalSeconds <= 0 ||
      (parts.length >= 2 && parts[parts.length - 1] >= 60) ||
      (parts.length === 3 && parts[1] >= 60)
    ) {
      return {
        valid: false,
        error: 'Time mark must be a positive valid clock time (seconds and minutes below 60).',
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
  } else if (input.resultType === 'distance' || input.resultType === 'height') {
    const label = input.resultType === 'distance' ? 'Distance' : 'Height';
    if (rawPerformance.startsWith('-')) {
      return {
        valid: false,
        error: `${label} cannot be negative.`,
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
    const measureRegex = /^(\d+(?:\.\d{1,3})?)\s*(m|cm)?$/i;
    const match = rawPerformance.match(measureRegex);
    if (!match) {
      return {
        valid: false,
        error: `Invalid ${label.toLowerCase()} mark. Enter a positive number with optional m or cm (e.g. 5.82m or 165cm).`,
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
    const value = Number(match[1]);
    if (!Number.isFinite(value) || value <= 0) {
      return {
        valid: false,
        error: `${label} mark must be greater than zero.`,
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
  } else if (input.resultType === 'score') {
    // Must contain digits, no leading minus, and only valid score characters (digits, -, /, :, comma, space, decimal)
    if (
      rawPerformance.startsWith('-') ||
      !/\d/.test(rawPerformance) ||
      !/^[0-9][0-9\s\-/:.,()]*$/.test(rawPerformance)
    ) {
      return {
        valid: false,
        error:
          'Invalid score mark. Use digits and standard separators (e.g. 2-1, 21-18, 21-15, or 124/6).',
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
  } else if (input.resultType === 'rank') {
    if (!/^#?[1-9]\d{0,2}(st|nd|rd|th)?$/i.test(rawPerformance)) {
      return {
        valid: false,
        error: 'Invalid rank mark. Enter a positive rank such as 1, 1st, or #1.',
        normalizedPerformance: '',
        normalizedPosition: null,
      };
    }
  }

  return {
    valid: true,
    normalizedPerformance: rawPerformance,
    normalizedPosition: posNum,
  };
}

export function formatTimeOrTBA(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : 'To be announced';
}

export function formatVenueOrTBA(venueName: string | null | undefined): string {
  const trimmed = venueName?.trim();
  return trimmed ? trimmed : 'To be announced';
}
