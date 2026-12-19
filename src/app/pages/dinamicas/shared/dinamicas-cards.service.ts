import { Injectable } from '@angular/core';
import { DINAMICAS_CARDS } from './dinamicas-cards';

const API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const IMAGE_BASE = 'https://images.ygoprodeck.com/images';
/** Random cards fetched per request; refilled when the queue runs low. */
const RANDOM_BATCH = 30;

export interface PoolCard {
  name: string;
  desc: string;
  isMonster: boolean;
  /** null for "?" ATK and for Spells/Traps. */
  atk: number | null;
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
  atk?: number;
  card_images: { id: number }[];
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
    .map((c) => ({
      name: c.name,
      desc: c.desc,
      isMonster: c.type.includes('Monster'),
      atk: typeof c.atk === 'number' ? c.atk : null,
      imageIds: c.card_images.map((img) => img.id),
    }));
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
