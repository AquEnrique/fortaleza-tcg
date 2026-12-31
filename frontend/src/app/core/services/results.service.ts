import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ApiError, client, send, type Schemas } from '../api/client';
import { AuthService } from './auth.service';

/** The monthly results. Anyone can read them; changing them needs a session. */
@Injectable({ providedIn: 'root' })
export class ResultsService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly auth = inject(AuthService);

  readonly view = signal<Schemas['ResultsView'] | null>(null);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    if (!this.isBrowser) return;
    this.error.set(null);
    try {
      this.view.set(await send(client.GET('/api/results')));
    } catch (error) {
      this.error.set((error as Error).message);
    }
  }

  /** Saves everyone's points of a date at once; null points removes them. Throws an ApiError if the backend rejects the change. */
  async setPoints(date: string, entries: Schemas['PointsInput'][]): Promise<void> {
    try {
      this.view.set(
        await send(
          client.PUT('/api/results', {
            body: { date, entries },
            headers: { Authorization: `Bearer ${this.auth.session()?.token}` },
          })
        )
      );
    } catch (error) {
      // The session expired: back to the login form.
      if (error instanceof ApiError && error.status === 401) this.auth.logout();
      throw error;
    }
  }
}
