// The Genesys point list as the backend sends it (types generated from its contract, see
// core/api), plus its Spanish labels. Genesys is the format where every card on Konami's
// list costs points and a deck may spend at most GENESYS_BUDGET of them; any card missing
// from the list is free.
import type { Schemas } from '../api/client';

export const GENESYS_BUDGET = 100;

export type GenesysCard = Schemas['GenesysCard'];
export type GenesysCardKind = Schemas['CardKind'];
export type GenesysMonsterClass = NonNullable<Schemas['MonsterClass']>;
export type GenesysBanStatus = NonNullable<Schemas['BanStatus']>;

export const KIND_LABELS: Record<GenesysCardKind, string> = {
  monster: 'Monstruo',
  spell: 'Mágica',
  trap: 'Trampa',
};

export const MONSTER_CLASS_LABELS: Record<GenesysMonsterClass, string> = {
  Normal: 'Normal',
  Effect: 'Efecto',
  Ritual: 'Ritual',
  Fusion: 'Fusión',
  Synchro: 'Sincronía',
  Xyz: 'XYZ',
};

export const ATTRIBUTE_LABELS: Record<string, string> = {
  DARK: 'Oscuridad',
  LIGHT: 'Luz',
  EARTH: 'Tierra',
  WATER: 'Agua',
  FIRE: 'Fuego',
  WIND: 'Viento',
  DIVINE: 'Divino',
};

export const PROPERTY_LABELS: Record<string, string> = {
  Normal: 'Normal',
  'Quick-Play': 'Rápida',
  Continuous: 'Continua',
  Field: 'Campo',
  Equip: 'Equipo',
  Ritual: 'Ritual',
  Counter: 'Contraefecto',
};

export const BAN_LABELS: Record<GenesysBanStatus, string> = {
  Unrestricted: 'Sin restricción en TCG',
  Forbidden: 'Prohibida en TCG',
  Limited: 'Limitada en TCG',
  'Semi-Limited': 'Semi-limitada en TCG',
};

// Monster types keep their English names (how they're printed on TCG cards and
// how players search for them), so no label map for `race`.
