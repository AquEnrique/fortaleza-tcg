// Filter state of the Genesys list view. The search itself runs in the backend
// (api/FortalezaTcg.Api/Domain/Genesys.cs); this is what the controls read and write.
import type { Schemas } from '../api/client';

export type GenesysFilters = Required<Schemas['GenesysFilters']>;
export type GenesysFacets = Schemas['GenesysFacets'];
export type GenesysResults = Schemas['GenesysResults'];
export type PointsMode = Schemas['PointsMode'];
export type BanFilter = NonNullable<Schemas['BanStatus']>;
export type GroupBy = Schemas['GroupBy'];
export type SortBy = Schemas['SortBy'];

export const DEFAULT_FILTERS: GenesysFilters = {
  query: '',
  searchText: false,
  kinds: [],
  monsterClasses: [],
  spellProperties: [],
  trapProperties: [],
  attributes: [],
  races: [],
  tuner: 'any',
  zone: 'any',
  banTcg: [],
  pointsMode: 'any',
  pointsExact: null,
  pointsMin: null,
  pointsMax: null,
  atkMin: null,
  atkMax: null,
  defMin: null,
  defMax: null,
  levelMin: null,
  levelMax: null,
  sortBy: 'points-desc',
  groupBy: 'points',
};

/** True when the filter set asks for something only a monster can have. Those criteria
    exclude Spells/Traps outright - asking for WIND Tuners shouldn't leave Spells in. */
export function hasMonsterOnlyCriteria(filters: GenesysFilters): boolean {
  return (
    filters.monsterClasses.length > 0 ||
    filters.attributes.length > 0 ||
    filters.races.length > 0 ||
    filters.tuner !== 'any' ||
    filters.zone !== 'any' ||
    filters.atkMin !== null ||
    filters.atkMax !== null ||
    filters.defMin !== null ||
    filters.defMax !== null ||
    filters.levelMin !== null ||
    filters.levelMax !== null
  );
}

/** True when a Spell- or Trap-only property is being asked for, which no monster has. */
export function hasPropertyCriteria(filters: GenesysFilters): boolean {
  return filters.spellProperties.length > 0 || filters.trapProperties.length > 0;
}

/** Keys that don't narrow the list on their own: presentation, plus the three points
    fields, which are counted together since only the active mode's ones apply. */
const UNCOUNTED_KEYS: readonly string[] = [
  'sortBy',
  'groupBy',
  'searchText',
  'pointsMode',
  'pointsExact',
  'pointsMin',
  'pointsMax',
];

/** Whether the points filter is actually constraining anything right now. */
function pointsAreFiltered(filters: GenesysFilters): boolean {
  if (filters.pointsMode === 'exact') return filters.pointsExact !== null;
  if (filters.pointsMode === 'range') return filters.pointsMin !== null || filters.pointsMax !== null;
  return false;
}

/** How many criteria are narrowing the list right now (drives the "Filtros (3)" badge
    and whether "Limpiar" is offered). Sorting and grouping never count. */
export function countActiveFilters(filters: GenesysFilters): number {
  let count = pointsAreFiltered(filters) ? 1 : 0;
  for (const [key, value] of Object.entries(filters) as [keyof GenesysFilters, unknown][]) {
    if (UNCOUNTED_KEYS.includes(key)) continue;
    if (Array.isArray(value)) {
      if (value.length > 0) count++;
    } else if (typeof value === 'string') {
      if (value.trim() !== DEFAULT_FILTERS[key]) count++;
    } else if (value !== DEFAULT_FILTERS[key]) {
      count++;
    }
  }
  return count;
}
