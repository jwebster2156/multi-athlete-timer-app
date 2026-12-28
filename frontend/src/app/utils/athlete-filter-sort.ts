import { Athlete } from '../models/athlete';
import { Team } from '../models/team';

export type AthleteSortField = 'team' | 'firstName' | 'lastName' | 'selected';
export type SortDirection = 'asc' | 'desc';

export interface SortRule {
  field: AthleteSortField;
  direction: SortDirection;
}

export const SORT_FIELD_LABELS: Record<AthleteSortField, string> = {
  team: 'Team',
  firstName: 'First Name',
  lastName: 'Last Name',
  selected: 'Selected',
};

export function getDefaultSortRules(): SortRule[] {
  return [
    { field: 'team', direction: 'asc' },
    { field: 'firstName', direction: 'asc' },
  ];
}

export function formatSortSummary(rules: SortRule[]): string {
  if (rules.length === 0) {
    return 'None';
  }
  return rules
    .map(r => `${SORT_FIELD_LABELS[r.field]} ${r.direction === 'asc' ? '↑' : '↓'}`)
    .join(', ');
}

export function getUniqueTeamsFromAthletes(athletes: Athlete[]): Team[] {
  const byId = new Map<number, Team>();
  for (const athlete of athletes) {
    if (athlete.team?.id != null && !byId.has(athlete.team.id)) {
      byId.set(athlete.team.id, athlete.team);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function compareField<T extends Athlete>(
  a: T,
  b: T,
  field: AthleteSortField,
  direction: SortDirection,
  getSelectionRankFn?: (athlete: T) => number
): number {
  const multiplier = direction === 'asc' ? 1 : -1;

  switch (field) {
    case 'team': {
      const aNoTeam = a.team === null;
      const bNoTeam = b.team === null;
      if (aNoTeam && bNoTeam) return 0;
      if (aNoTeam) return 1; // Keep "No Team" at the bottom
      if (bNoTeam) return -1;
      return a.team!.name.localeCompare(b.team!.name, undefined, { sensitivity: 'base' }) * multiplier;
    }
    case 'firstName':
      return a.firstName.localeCompare(b.firstName, undefined, { sensitivity: 'base' }) * multiplier;
    case 'lastName':
      return a.lastName.localeCompare(b.lastName, undefined, { sensitivity: 'base' }) * multiplier;
    case 'selected': {
      if (!getSelectionRankFn) return 0;
      return (getSelectionRankFn(a) - getSelectionRankFn(b)) * multiplier;
    }
  }
}

export function filterAndSortAthletes<T extends Athlete>(
  athletes: T[],
  teamFilter: string,
  sortRules: SortRule[],
  getSelectionRankFn?: (athlete: T) => number
): T[] {
  const filtered = athletes.filter(athlete => {
    if (!teamFilter || teamFilter === 'ALL') {
      return true;
    }
    if (teamFilter === 'NO_TEAM') {
      return athlete.team === null;
    }
    return athlete.team?.id != null && String(athlete.team.id) === teamFilter;
  });

  if (sortRules.length === 0) {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    for (const rule of sortRules) {
      const cmp = compareField(a, b, rule.field, rule.direction, getSelectionRankFn);
      if (cmp !== 0) {
        return cmp;
      }
    }
    return 0;
  });
}
