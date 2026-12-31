import { Injectable } from '@angular/core';
import { client, send, type Schemas } from '../../../core/api/client';

const IMAGE_BASE = 'https://images.ygoprodeck.com/images';

/** 'list': the curated Dinámicas list. 'random': any card in the game. */
export type PoolMode = Schemas['PoolMode'];
export type DrawnCard = Schemas['DealtCard'];

export const cardImageUrl = (imageId: number): string => `${IMAGE_BASE}/cards/${imageId}.jpg`;
/** Just the artwork, without the card frame or name. */
export const cardArtUrl = (imageId: number): string => `${IMAGE_BASE}/cards_cropped/${imageId}.jpg`;

/** Cards for the Dinámicas games, dealt by the backend, which knows what each game accepts. */
@Injectable({ providedIn: 'root' })
export class DinamicasCardsService {
  /** Lasts as long as the tab: leaving and re-entering a game never repeats list cards,
      a reload starts fresh. */
  private readonly session = `${Date.now()}-${Math.random()}`;

  /** @param exclude name of a card that must not come out. */
  draw(game: string, pool: PoolMode, exclude?: string): Promise<DrawnCard> {
    return send(client.POST('/api/dinamicas/draw', { body: { session: this.session, game, pool, exclude: exclude ?? null } }));
  }
}
