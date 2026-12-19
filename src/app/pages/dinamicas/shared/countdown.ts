import { computed, signal } from '@angular/core';

/** Start/pause/reset countdown in whole seconds. Call stop() on destroy. */
export class Countdown {
  readonly remaining = signal(0);
  readonly running = signal(false);
  readonly label = computed(() => {
    const s = this.remaining();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  readonly progress = computed(() => (this.remaining() / this.seconds) * 100);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  constructor(readonly seconds: number) {
    this.remaining.set(seconds);
  }

  toggle(): void {
    if (this.running()) {
      this.stop();
      return;
    }
    if (this.remaining() === 0) this.remaining.set(this.seconds);
    this.running.set(true);
    this.intervalId = setInterval(() => {
      const next = Math.max(this.remaining() - 1, 0);
      this.remaining.set(next);
      if (next === 0) this.stop();
    }, 1000);
  }

  reset(): void {
    this.stop();
    this.remaining.set(this.seconds);
  }

  stop(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
    this.running.set(false);
  }
}
