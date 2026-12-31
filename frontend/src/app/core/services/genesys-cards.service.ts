import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { client, send, type Schemas } from '../api/client';
import type { GenesysFilters, GenesysResults } from '../lib/genesys-filter';

export type LoadState = 'idle' | 'loading' | 'ready' | 'error';

type GenesysInfo = Schemas['GenesysInfo'];

/** Wait for a pause in the typing before searching. */
const DEBOUNCE_MS = 200;

/** Searches the Genesys point list in the backend. Browser-only: while prerendering this
    stays in `idle` and the view shows its loading state. */
@Injectable({ providedIn: 'root' })
export class GenesysCardsService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private lastSearch: { filters: GenesysFilters; limit: number } | null = null;
  private debounce: ReturnType<typeof setTimeout> | undefined;
  private requestId = 0;

  readonly state = signal<LoadState>('idle');
  readonly info = signal<GenesysInfo | null>(null);
  readonly results = signal<GenesysResults>({ matchCount: 0, shownCount: 0, groups: [] });

  /** Updates `results`, keeping the previous ones on screen until the new ones arrive. */
  search(filters: GenesysFilters, limit: number): void {
    if (!this.isBrowser) return;
    const isFirst = this.lastSearch === null;
    this.lastSearch = { filters, limit };
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.fetchResults(), isFirst ? 0 : DEBOUNCE_MS);
  }

  /** Retry after a failure (the view offers a button for it). */
  reload(): void {
    this.state.set('loading');
    void this.fetchResults();
  }

  private async fetchResults(): Promise<void> {
    if (!this.lastSearch) return;
    const id = ++this.requestId;
    if (this.state() === 'idle') this.state.set('loading');
    try {
      const [info, results] = await Promise.all([
        this.info() ?? send(client.GET('/api/genesys')),
        send(client.POST('/api/genesys/search', { body: this.lastSearch })),
      ]);
      if (id !== this.requestId) return; // a newer search is on its way
      this.info.set(info);
      this.results.set(results);
      this.state.set('ready');
    } catch {
      if (id === this.requestId) this.state.set('error');
    }
  }
}
