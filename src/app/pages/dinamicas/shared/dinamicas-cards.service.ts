import { Injectable } from '@angular/core';
import { DINAMICAS_CARDS } from './dinamicas-cards';

const API_ROOT = 'https://db.ygoprodeck.com/api/v7';
const API_URL = `${API_ROOT}/cardinfo.php`;
const IMAGE_BASE = 'https://images.ygoprodeck.com/images';
/** Random cards fetched per request; refilled when the queue runs low. */
const RANDOM_BATCH = 30;

export interface PoolCard {
  name: string;
  desc: string;
  /** Printed card type, e.g. "Effect Monster" / "Spell Card". */
  type: string;
  isMonster: boolean;
  /** Normal (vanilla) monster: its text is flavor, not an effect. */
  isVanilla: boolean;
  /** null for Spells/Traps; negative or null means "?" on the card. */
  atk: number | null;
  def: number | null;
  /** Link rating, Link monsters only. */
  linkval: number | null;
  /** Monster type (Dragon, ...) or Spell/Trap property (Quick-Play, ...). */
  race: string;
  attribute: string | null;
  archetype: string | null;
  /** Every TCG set the card was printed in; empty for OCG-only cards. */
  setNames: string[];
  /** One id per printed artwork; more than one means alternate arts exist. */
  imageIds: number[];
}

/** A card plus one of its artworks, picked at random. */
export interface DrawnCard extends PoolCard {
  imageId: number;
}

export interface CardSource {
  draw(): Promise<DrawnCard>;
}

export type CardFilter = (card: PoolCard) => boolean;

export const cardImageUrl = (imageId: number): string => `${IMAGE_BASE}/cards/${imageId}.jpg`;
/** Just the artwork, without the card frame or name. */
export const cardArtUrl = (imageId: number): string => `${IMAGE_BASE}/cards_cropped/${imageId}.jpg`;

interface ApiCard {
  name: string;
  type: string;
  desc: string;
  race: string;
  atk?: number;
  def?: number;
  linkval?: number;
  attribute?: string;
  archetype?: string;
  card_sets?: { set_name: string }[];
  card_images: { id: number }[];
}

export interface CardSet {
  name: string;
  year: string;
}

/**
 * Cards for the Dinámicas games, from YGOPRODeck. Two sources:
 * - listDeck(): the curated DINAMICAS_CARDS list. Decks live in memory for as long as
 *   the tab is open, so leaving and re-entering a game never repeats cards; nothing is
 *   persisted, a reload starts fresh.
 * - randomCards(): any card in the game.
 */
@Injectable({ providedIn: 'root' })
export class DinamicasCardsService {
  private pool: Promise<PoolCard[]> | null = null;
  private sets: Promise<Map<string, string>> | null = null;
  private readonly decks = new Map<string, CardDeck>();

  async listDeck(key: string, accept: CardFilter): Promise<CardSource> {
    const pool = await this.loadList();
    let deck = this.decks.get(key);
    if (!deck) {
      deck = new CardDeck(pool.filter(accept));
      this.decks.set(key, deck);
    }
    return deck;
  }

  randomCards(accept: CardFilter): CardSource {
    return new RandomCards(accept);
  }

  /** The TCG set the card first came out in, or null for OCG-only cards. */
  async firstSet(card: PoolCard): Promise<CardSet | null> {
    const dates = await this.loadSetDates();
    let first: CardSet | null = null;
    let firstDate = '';
    for (const name of card.setNames) {
      const date = dates.get(name);
      if (date && (!firstDate || date < firstDate)) {
        firstDate = date;
        first = { name, year: date.slice(0, 4) };
      }
    }
    return first;
  }

  /** set name -> TCG release date (YYYY-MM-DD), fetched once per tab. */
  private loadSetDates(): Promise<Map<string, string>> {
    this.sets ??= fetch(`${API_ROOT}/cardsets.php`, { signal: AbortSignal.timeout(15000) })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then((sets: { set_name: string; tcg_date?: string }[]) => new Map(sets.filter((s) => s.tcg_date).map((s) => [s.set_name, s.tcg_date!])))
      .catch((error) => {
        this.sets = null;
        throw error;
      });
    return this.sets;
  }

  private loadList(): Promise<PoolCard[]> {
    this.pool ??= fetchCards(`name=${encodeURIComponent(DINAMICAS_CARDS.join('|'))}`).catch((error) => {
      this.pool = null; // let the next call retry
      throw error;
    });
    return this.pool;
  }
}

/** Deals cards in random order with no repeats until the whole pool has come out. */
class CardDeck implements CardSource {
  private queue: PoolCard[] = [];

  constructor(private readonly pool: PoolCard[]) {}

  async draw(): Promise<DrawnCard> {
    if (!this.queue.length) this.queue = shuffle([...this.pool]);
    return withRandomArt(this.queue.pop()!);
  }
}

/** Any card in the game, fetched in random batches ahead of time so draws are instant. */
class RandomCards implements CardSource {
  private queue: PoolCard[] = [];
  private refill: Promise<void> | null = null;

  constructor(private readonly accept: CardFilter) {}

  async draw(): Promise<DrawnCard> {
    while (!this.queue.length) await this.fetchBatch();
    const card = this.queue.pop()!;
    if (this.queue.length < 5) this.fetchBatch().catch(() => {}); // prefetch; draw() retries on failure
    return withRandomArt(card);
  }

  private fetchBatch(): Promise<void> {
    this.refill ??= fetchCards(`num=${RANDOM_BATCH}&offset=0&sort=random&cachebust=${Date.now()}`)
      .then((cards) => {
        this.queue.push(...cards.filter(this.accept));
      })
      .finally(() => (this.refill = null));
    return this.refill;
  }
}

async function fetchCards(query: string): Promise<PoolCard[]> {
  const response = await fetch(`${API_URL}?${query}`, { signal: AbortSignal.timeout(15000) });
  const body = response.ok ? await response.json() : null;
  const data: ApiCard[] = body?.data ?? [];
  if (!data.length) throw new Error('No cards returned');
  return data
    .filter((c) => c.type !== 'Token' && c.type !== 'Skill Card')
    .map((c) => {
      const isMonster = c.type.includes('Monster');
      return {
        name: c.name,
        desc: c.desc,
        type: c.type,
        isMonster,
        isVanilla: isMonster && c.type.includes('Normal'),
        atk: c.atk ?? null,
        def: c.def ?? null,
        linkval: c.linkval ?? null,
        race: c.race,
        attribute: c.attribute ?? null,
        archetype: c.archetype ?? null,
        setNames: [...new Set((c.card_sets ?? []).map((set) => set.set_name))],
        imageIds: c.card_images.map((img) => img.id),
      };
    });
}

function withRandomArt(card: PoolCard): DrawnCard {
  return { ...card, imageId: card.imageIds[Math.floor(Math.random() * card.imageIds.length)] };
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
