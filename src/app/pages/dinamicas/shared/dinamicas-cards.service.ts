import { Injectable } from '@angular/core';
import { DINAMICAS_CARDS } from './dinamicas-cards';

const API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const IMAGE_BASE = 'https://images.ygoprodeck.com/images';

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

export const cardImageUrl = (imageId: number): string => `${IMAGE_BASE}/cards/${imageId}.jpg`;
/** Just the artwork, without the card frame or name. */
export const cardArtUrl = (imageId: number): string => `${IMAGE_BASE}/cards_cropped/${imageId}.jpg`;

/**
 * Fetches the whole Dinámicas pool from YGOPRODeck once per session; every game
 * shares the same request.
 */
@Injectable({ providedIn: 'root' })
export class DinamicasCardsService {
  private pool: Promise<PoolCard[]> | null = null;

  load(): Promise<PoolCard[]> {
    this.pool ??= this.fetchPool().catch((error) => {
      this.pool = null; // let the next call retry
      throw error;
    });
    return this.pool;
  }

  private async fetchPool(): Promise<PoolCard[]> {
    const names = encodeURIComponent(DINAMICAS_CARDS.join('|'));
    const response = await fetch(`${API_URL}?name=${names}`, { signal: AbortSignal.timeout(15000) });
    const body = response.ok ? await response.json() : null;
    const data: { name: string; type: string; desc: string; atk?: number; card_images: { id: number }[] }[] =
      body?.data ?? [];
    if (!data.length) throw new Error('Empty card pool');
    return data.map((c) => ({
      name: c.name,
      desc: c.desc,
      isMonster: c.type.includes('Monster'),
      atk: typeof c.atk === 'number' ? c.atk : null,
      imageIds: c.card_images.map((img) => img.id),
    }));
  }
}

/** Deals cards in random order with no repeats until the whole pool has come out. */
export class CardDeck {
  private queue: PoolCard[] = [];

  constructor(private readonly pool: PoolCard[]) {}

  draw(): DrawnCard {
    if (!this.queue.length) this.queue = shuffle([...this.pool]);
    const card = this.queue.pop()!;
    return { ...card, imageId: card.imageIds[Math.floor(Math.random() * card.imageIds.length)] };
  }
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
