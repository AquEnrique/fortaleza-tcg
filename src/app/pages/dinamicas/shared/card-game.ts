import { PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CardDeck, DinamicasCardsService, type PoolCard } from './dinamicas-cards.service';

/**
 * Base for every Dinámicas game: loads the shared pool (browser only), builds a deck
 * from the cards the game can use, then calls onReady().
 */
export abstract class CardGame {
  private readonly cards = inject(DinamicasCardsService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected deck!: CardDeck;

  constructor() {
    if (this.isBrowser) this.loadCards();
  }

  protected async loadCards(): Promise<void> {
    this.status.set('loading');
    try {
      const pool = (await this.cards.load()).filter((card) => this.accepts(card));
      this.deck = new CardDeck(pool);
      this.status.set('ready');
      this.onReady();
    } catch (error) {
      console.error('Failed to load Dinámicas cards:', error);
      this.status.set('error');
    }
  }

  /** Which cards from the pool this game can use. */
  protected accepts(_card: PoolCard): boolean {
    return true;
  }

  protected abstract onReady(): void;
}
