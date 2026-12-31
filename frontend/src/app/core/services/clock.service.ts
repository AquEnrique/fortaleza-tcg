import { Injectable, NgZone, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { client, send, type Schemas } from '../api/client';
import { EventsService } from './events.service';

const ROUND_DURATION = 50 * 60 * 1000; // 50 minutes in milliseconds
const FIVE_MINUTE_WARNING = 5 * 60 * 1000;

type ClockState = Schemas['ClockState'];

// `vibrate` is part of the Notifications API spec (used on Android) but is
// missing from TypeScript's bundled NotificationOptions type.
type NotifyOptions = NotificationOptions & { vibrate?: number | number[] };

// Local notifications must go through a Service Worker registration on mobile —
// the bare `new Notification()` constructor is desktop-only and silently
// fails (or throws) on Android/iOS browsers.
async function notify(title: string, options?: NotifyOptions): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, { icon: 'favicon.ico', ...options } as NotificationOptions);
  } catch (error) {
    console.error('Failed to show notification:', error);
  }
}

@Injectable({ providedIn: 'root' })
export class ClockService implements OnDestroy {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly startTime = signal<number | null>(null);
  readonly remainingTime = signal(ROUND_DURATION);
  readonly isFinished = signal(false);

  // Track which startTime each one-shot notification has already fired for,
  // so it fires exactly once per round timer instead of on every tick.
  private fiveMinWarningSentFor: number | null = null;
  private finishedNotificationSentFor: number | null = null;
  /** Server time minus local time, in ms. */
  private clockOffset = 0;
  private readonly zone = inject(NgZone);
  private tickHandle: ReturnType<typeof setInterval> | undefined;

  constructor() {
    if (!this.isBrowser) return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch((error) => {
        console.error('Service worker registration failed:', error);
      });
    }

    // Every device sees the judge start/reset the round timer as it happens.
    inject(EventsService).on<ClockState>('clock', (state) => this.applyRemote(state));
  }

  ngOnDestroy(): void {
    clearInterval(this.tickHandle);
  }

  async refreshClock(): Promise<void> {
    if (this.isBrowser) await this.sync(client.GET('/api/clock'));
  }

  /** Resolves to whether the backend accepted it. */
  startRoundTimer(): Promise<boolean> {
    return this.sync(client.POST('/api/clock/start'));
  }

  resetRoundTimer(): Promise<boolean> {
    return this.sync(client.POST('/api/clock/stop'));
  }

  private async sync(request: Parameters<typeof send<ClockState>>[0]): Promise<boolean> {
    try {
      this.applyRemote(await send(request));
      return true;
    } catch {
      return false;
    }
  }

  private applyRemote({ startTime, now }: ClockState): void {
    this.clockOffset = now - Date.now();
    if (startTime !== this.startTime()) this.setStartTime(startTime);
  }

  requestNotificationPermission(): void {
    if (this.isBrowser && 'Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }
  }

  // Restarts the 1s countdown interval whenever startTime changes, mirroring the
  // original effect keyed on `startTime`.
  private setStartTime(startTime: number | null): void {
    this.startTime.set(startTime);
    clearInterval(this.tickHandle);

    if (!startTime) {
      this.remainingTime.set(ROUND_DURATION);
      this.isFinished.set(false);
      return;
    }

    const tick = () => {
      const elapsedTime = Date.now() + this.clockOffset - startTime;
      const newRemainingTime = ROUND_DURATION - elapsedTime;

      if (newRemainingTime <= 0) {
        this.remainingTime.set(0);
        this.isFinished.set(true);
        clearInterval(this.tickHandle);

        if (this.finishedNotificationSentFor !== startTime) {
          this.finishedNotificationSentFor = startTime;
          notify('¡Tiempo terminado!', {
            body: 'La ronda de 50 minutos ha finalizado.',
            tag: 'ygo-round-finished',
            requireInteraction: true,
            vibrate: [200, 100, 200],
          });
        }
      } else {
        this.remainingTime.set(newRemainingTime);
        this.isFinished.set(false);

        if (newRemainingTime <= FIVE_MINUTE_WARNING && this.fiveMinWarningSentFor !== startTime) {
          this.fiveMinWarningSentFor = startTime;
          notify('Quedan 5 minutos', {
            body: 'La ronda está por terminar.',
            tag: 'ygo-round-5min',
            vibrate: [150],
          });
        }
      }
    };

    tick();
    // Outside the zone: a pending timer keeps the app from ever becoming "stable", and
    // until then Angular doesn't remove prerendered content that no longer applies.
    this.tickHandle = this.zone.runOutsideAngular(() => setInterval(tick, 1000));
  }
}
