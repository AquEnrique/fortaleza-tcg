import { PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DinamicasCardsService, type CardSource, type DrawnCard, type PoolCard } from './dinamicas-cards.service';

export type PoolMode = 'list' | 'random';

/**
 * Base for every Dinámicas game: sets up the card source (browser only), then calls
 * onReady() to deal the first card. Card draws go through run() so a network failure
 * mid-game shows the retry screen instead of breaking silently.
 */
export abstract class CardGame {
  private readonly cards = inject(DinamicasCardsService);
  /** Route path, so each game keeps its own no-repeat deck. */
  private readonly gameKey = inject(ActivatedRoute).snapshot.routeConfig?.path ?? '';
  private source: CardSource | null = null;

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  /** 'list': the curated Dinámicas list. 'random': any card in the game. Subclasses
      set their default in the constructor; games with a mode toggle call changePool(). */
  protected readonly pool = signal<PoolMode>('list');

  constructor() {
    // Deferred so subclass fields (pool, config) are initialized first.
    if (isPlatformBrowser(inject(PLATFORM_ID))) queueMicrotask(() => this.loadCards());
  }

  protected async loadCards(): Promise<void> {
    this.status.set('loading');
    await this.run(async () => {
      const accept = (card: PoolCard) => this.accepts(card);
      this.source =
        this.pool() === 'list' ? await this.cards.listDeck(this.gameKey, accept) : this.cards.randomCards(accept);
      await this.onReady();
      this.status.set('ready');
    });
  }

  protected changePool(mode: PoolMode): void {
    if (mode === this.pool()) return;
    this.pool.set(mode);
    this.loadCards();
  }

  protected draw(): Promise<DrawnCard> {
    return this.source!.draw();
  }

  protected async run(task: () => Promise<void>): Promise<void> {
    try {
      await task();
    } catch (error) {
      console.error('Dinámicas: failed to load cards:', error);
      this.status.set('error');
    }
  }

  /** Which cards this game can use. */
  protected accepts(_card: PoolCard): boolean {
    return true;
  }

  /** Deal the first card(s). */
  protected abstract onReady(): Promise<void>;
}
