import type {
  AthleteEntry,
  BracketFixture,
  House,
  HouseCode,
  HouseId,
  ResolvedFixture,
  SportEvent,
} from './types';

const CODE_TO_HOUSE_ID: Record<HouseCode, HouseId> = {
  A: 'group-a',
  B: 'group-b',
  C: 'group-c',
  D: 'group-d',
};

/**
 * Resolves single-elimination + third-place playoff fixture slots (e.g. "A", "WINNER:F01", "LOSER:F02")
 * based on approved/completed semifinal outcomes.
 */
export function resolveBracketFixtures(
  fixtures: BracketFixture[],
  houses: House[],
): ResolvedFixture[] {
  const houseMap = new Map<HouseId, House>(houses.map((h) => [h.id, h]));
  const sorted = [...fixtures].sort((a, b) => a.display_order - b.display_order);
  const resolvedMap = new Map<string, ResolvedFixture>();

  const resolveSlot = (
    source: string,
  ): { houseId: HouseId | null; displayName: string } => {
    if (source in CODE_TO_HOUSE_ID) {
      const hid = CODE_TO_HOUSE_ID[source as HouseCode];
      const house = houseMap.get(hid);
      return {
        houseId: hid,
        displayName: house ? house.name : source,
      };
    }

    if (source.startsWith('WINNER:') || source.startsWith('LOSER:')) {
      const [kind, refMatchId] = source.split(':');
      const refMatch = resolvedMap.get(refMatchId);
      if (
        refMatch &&
        refMatch.status === 'completed' &&
        refMatch.approved &&
        refMatch.winner_house_id &&
        refMatch.homeHouseId &&
        refMatch.awayHouseId
      ) {
        const winnerId = refMatch.winner_house_id;
        const loserId =
          winnerId === refMatch.homeHouseId
            ? refMatch.awayHouseId
            : refMatch.homeHouseId;
        const targetId = kind === 'WINNER' ? winnerId : loserId;
        const targetHouse = houseMap.get(targetId);
        return {
          houseId: targetId,
          displayName: targetHouse ? targetHouse.name : source,
        };
      }
      return {
        houseId: null,
        displayName:
          kind === 'WINNER' ? `Winner of ${refMatchId}` : `Loser of ${refMatchId}`,
      };
    }

    return { houseId: null, displayName: source };
  };

  for (const fixture of sorted) {
    const home = resolveSlot(fixture.home_source);
    const away = resolveSlot(fixture.away_source);
    resolvedMap.set(fixture.match_id, {
      ...fixture,
      homeHouseId: home.houseId,
      awayHouseId: away.houseId,
      homeDisplayName: home.displayName,
      awayDisplayName: away.displayName,
    });
  }

  return Array.from(resolvedMap.values());
}

/**
 * Derives official 1st/2nd/3rd/4th final tournament placements ONLY when both the Final
 * and Third-Place Playoff are completed and approved (never guesses 3rd place from incomplete brackets).
 */
export function deriveTournamentFinalPlacements(
  sportFixtures: BracketFixture[],
  houses: House[],
): {
  complete: boolean;
  placements: Array<{ position: 1 | 2 | 3 | 4; houseId: HouseId; houseName: string }>;
} {
  const resolved = resolveBracketFixtures(sportFixtures, houses);
  const finalMatch = resolved.find((f) => f.round === 'final');
  const thirdMatch = resolved.find((f) => f.round === 'third_place');

  if (
    !finalMatch ||
    !thirdMatch ||
    !finalMatch.approved ||
    !thirdMatch.approved ||
    !finalMatch.winner_house_id ||
    !thirdMatch.winner_house_id ||
    !finalMatch.homeHouseId ||
    !finalMatch.awayHouseId ||
    !thirdMatch.homeHouseId ||
    !thirdMatch.awayHouseId
  ) {
    return { complete: false, placements: [] };
  }

  const houseName = (id: HouseId) =>
    houses.find((h) => h.id === id)?.name ?? id;

  const first = finalMatch.winner_house_id;
  const second =
    first === finalMatch.homeHouseId
      ? finalMatch.awayHouseId
      : finalMatch.homeHouseId;
  const third = thirdMatch.winner_house_id;
  const fourth =
    third === thirdMatch.homeHouseId
      ? thirdMatch.awayHouseId
      : thirdMatch.homeHouseId;

  return {
    complete: true,
    placements: [
      { position: 1, houseId: first, houseName: houseName(first) },
      { position: 2, houseId: second, houseName: houseName(second) },
      { position: 3, houseId: third, houseName: houseName(third) },
      { position: 4, houseId: fourth, houseName: houseName(fourth) },
    ],
  };
}

export interface EligibilityIssue {
  code:
    | 'DUPLICATE_ENTRY'
    | 'GENDER_MISMATCH'
    | 'SQUAD_OVER_LIMIT'
    | 'SQUAD_UNDER_LIMIT'
    | 'FOUR_EVENTS_WARNING';
  severity: 'error' | 'warning';
  message: string;
  eventId?: string;
  houseId?: HouseId;
  entryId?: string;
}

/**
 * Validates athlete registrations & team squads against official Invictus 2.0 rules:
 * - Flags duplicate entries (same name + house + event)
 * - Flags gender category mismatch between athlete and entered event
 * - Flags squad limits for Football (10-12), Cricket (10-12), Penalty Shootout (Min: 5),
 *   and Badminton per-gender squad (3-5 across singles/doubles, max 1 sub)
 * - Emits a staff-only warning when an athlete is entered in >4 individual athletics events
 *   (never shown as a public championship rule per 03_Sports_Programme_and_Rules).
 */
export function validateEntriesEligibility(
  entries: AthleteEntry[],
  events: SportEvent[],
  houses: House[],
): EligibilityIssue[] {
  const issues: EligibilityIssue[] = [];
  const eventMap = new Map(events.map((e) => [e.event_id, e]));
  const houseMap = new Map(houses.map((h) => [h.id, h]));

  const seenKey = new Set<string>();
  const countsByEventHouse = new Map<string, number>();
  // Track distinct non-demo badminton players per house & gender across singles/doubles
  const badmintonSquadByHouseGender = new Map<string, Set<string>>();

  for (const entry of entries) {
    const normalizedName = entry.displayName.trim().toLowerCase();
    let individualAthleticsCount = 0;

    for (const eventId of entry.eventIds) {
      const ev = eventMap.get(eventId);
      if (!ev) continue;

      if (ev.category === 'Athletics' && ev.scoring_category === 'individual') {
        individualAthleticsCount += 1;
      }

      const dupKey = `${normalizedName}|${entry.houseId}|${eventId}`;
      if (seenKey.has(dupKey)) {
        issues.push({
          code: 'DUPLICATE_ENTRY',
          severity: 'error',
          message: `Duplicate registration detected: ${entry.displayName} is entered more than once in ${ev.event_name} (${ev.gender_group}).`,
          eventId,
          houseId: entry.houseId,
          entryId: entry.id,
        });
      } else {
        seenKey.add(dupKey);
      }

      if (ev.gender_group !== 'Mixed' && entry.genderCategory !== ev.gender_group) {
        issues.push({
          code: 'GENDER_MISMATCH',
          severity: 'error',
          message: `Gender mismatch: ${entry.displayName} (${entry.genderCategory}) entered in ${ev.event_name} (${ev.gender_group}).`,
          eventId,
          houseId: entry.houseId,
          entryId: entry.id,
        });
      }

      if (!entry.isDemo) {
        const countKey = `${eventId}|${entry.houseId}`;
        countsByEventHouse.set(countKey, (countsByEventHouse.get(countKey) ?? 0) + 1);

        if (ev.scoring_category === 'badminton') {
          const badKey = `${entry.houseId}|${ev.gender_group}`;
          const roster = badmintonSquadByHouseGender.get(badKey) ?? new Set<string>();
          roster.add(normalizedName);
          badmintonSquadByHouseGender.set(badKey, roster);
        }
      }
    }

    if (individualAthleticsCount > 4) {
      issues.push({
        code: 'FOUR_EVENTS_WARNING',
        severity: 'warning',
        message: `Advisory warning only (not a public rule): ${entry.displayName} is entered in ${individualAthleticsCount} individual athletics events (captain registration guidance suggests up to 4; confirm with Sports Committee).`,
        houseId: entry.houseId,
        entryId: entry.id,
      });
    }
  }

  for (const [key, count] of countsByEventHouse.entries()) {
    const [eventId, houseId] = key.split('|') as [string, HouseId];
    const ev = eventMap.get(eventId);
    const house = houseMap.get(houseId);
    if (!ev || !house) continue;

    if (ev.maxParticipants !== null && count > ev.maxParticipants) {
      issues.push({
        code: 'SQUAD_OVER_LIMIT',
        severity: 'error',
        message: `${house.name} has ${count} registered players in ${ev.displayName ?? ev.event_name}, exceeding the maximum of ${ev.maxParticipants}.`,
        eventId,
        houseId,
      });
    }
    if (ev.minParticipants !== null && count > 0 && count < ev.minParticipants) {
      issues.push({
        code: 'SQUAD_UNDER_LIMIT',
        severity: 'warning',
        message: `${house.name} has ${count} registered players in ${ev.displayName ?? ev.event_name} (minimum squad size is ${ev.minParticipants}).`,
        eventId,
        houseId,
      });
    }
  }

  for (const [key, roster] of badmintonSquadByHouseGender.entries()) {
    const [houseId, gender] = key.split('|') as [HouseId, string];
    const house = houseMap.get(houseId);
    if (!house) continue;
    const count = roster.size;
    if (count > 5) {
      issues.push({
        code: 'SQUAD_OVER_LIMIT',
        severity: 'error',
        message: `${house.name} has ${count} ${gender.toLowerCase()} badminton players across singles & doubles (confirmed squad limit is 3–5 with max 1 substitute).`,
        houseId,
      });
    } else if (count > 0 && count < 3) {
      issues.push({
        code: 'SQUAD_UNDER_LIMIT',
        severity: 'warning',
        message: `${house.name} has ${count} ${gender.toLowerCase()} badminton player(s) across singles & doubles (confirmed minimum squad size is 3).`,
        houseId,
      });
    }
  }

  return issues;
}
