import { Injectable } from '@angular/core';
import { EVENTS_URL } from '../api/client';

const RECONNECT_MS = 5000;

/** Live updates from the backend: every device sees changes made elsewhere as they happen.
    On (re)connection the backend sends the current state, so nothing missed stays missed. */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly handlers = new Map<string, (data: never) => void>();
  private source: EventSource | null = null;

  /** Browser only. */
  on<T>(event: 'tournament' | 'clock', handler: (data: T) => void): void {
    this.handlers.set(event, handler);
    if (this.source) this.listen(event);
    else this.connect();
  }

  private connect(): void {
    this.source = new EventSource(EVENTS_URL);
    for (const event of this.handlers.keys()) this.listen(event);
    this.source.onerror = () => {
      // The browser retries dropped connections by itself, but gives up on error responses.
      if (this.source?.readyState === EventSource.CLOSED) setTimeout(() => this.connect(), RECONNECT_MS);
    };
  }

  private listen(event: string): void {
    this.source!.addEventListener(event, (message) => {
      this.handlers.get(event)!(JSON.parse((message as MessageEvent).data) as never);
    });
  }
}
