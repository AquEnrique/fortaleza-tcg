import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { DisplayPairing, ManualPairing, StandingsPlayer, Tournament, TournamentView } from '../models/types';
import { ApiError, client, send, type Schemas } from '../api/client';
import { EventsService } from './events.service';
import { ToastService } from './toast.service';

export type ResultInput = Schemas['ResultInput'];

type Request = Parameters<typeof send<TournamentView>>[0];

/**
 * The tournament as the backend sees it. All rules (pairing, standings, what can change when)
 * live there: this service sends the user's actions and shows the state that comes back.
 */
@Injectable({ providedIn: 'root' })
export class TournamentService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly toast = inject(ToastService);

  private readonly view = signal<TournamentView | null>(null);
  // Actions run one at a time, each on top of the state the previous one returned.
  private queue: Promise<unknown> = Promise.resolve();
  // Bumped when an action fails, to drop the ones queued behind it: they assumed it had worked.
  private batch = 0;

  /** null until the backend answers for the first time. */
  readonly tournament = computed<Tournament | null>(() => this.view()?.tournament ?? null);
  readonly viewingRound = signal<number | null>(null);
  readonly pendingImport = signal<string | null>(null);
  readonly isUpdatingToLatest = signal(false);

  /** Standings after the round being viewed (the latest one by default). */
  readonly standings = computed<StandingsPlayer[]>(() => this.standingsAfter(this.viewingRound() ?? Infinity));

  readonly currentPairings = computed<DisplayPairing[]>(() => {
    const rounds = this.view()?.pairingsByRound ?? [];
    return rounds[(this.viewingRound() ?? rounds.length) - 1] ?? [];
  });

  readonly allResultsSubmitted = computed(() => {
    const tournament = this.tournament();
    return tournament?.status === 'running' && tournament.rounds.at(-1)?.status === 'finished';
  });

  readonly recommendedRounds = computed(() => this.view()?.recommendedRounds ?? 0);

  constructor() {
    if (!this.isBrowser) return;
    inject(EventsService).on<TournamentView>('tournament', (view) => {
      // Skips the echo of our own changes, and anything older than what we already have.
      if (version(view) > version(this.view())) this.view.set(view);
    });
  }

  /** Standings after the first `rounds` rounds. */
  standingsAfter(rounds: number): StandingsPlayer[] {
    const all = this.view()?.standingsByRound ?? [];
    return all[Math.min(rounds, all.length - 1)] ?? [];
  }

  async refreshTournament(): Promise<boolean> {
    if (!this.isBrowser) return false;
    try {
      const latest = await send(client.GET('/api/tournament'));
      if (!this.view() || version(latest) !== version(this.view())) this.view.set(latest);
      return true;
    } catch {
      return false; // keep what we already have; the event stream retries on its own
    }
  }

  addPlayer(name: string): Promise<boolean> {
    return this.run(() => client.POST('/api/tournament/players', { body: { name } }));
  }

  removePlayer(id: string): Promise<boolean> {
    return this.run(() => client.DELETE('/api/tournament/players/{id}', { params: { path: { id } } }));
  }

  startTournament(): Promise<boolean> {
    return this.run((query) => client.POST('/api/tournament/start', { params: { query } }));
  }

  startManualTournament(pairings: ManualPairing[]): Promise<boolean> {
    return this.run((query) =>
      client.POST('/api/tournament/start-manual', { params: { query }, body: toPairingInputs(pairings) })
    );
  }

  generateNextRound(): Promise<boolean> {
    return this.run((query) => client.POST('/api/tournament/rounds', { params: { query } }));
  }

  /** Editing a past round drops every round after it. */
  submitResults(number: number, results: ResultInput[]): Promise<boolean> {
    return this.run((query) =>
      client.PUT('/api/tournament/rounds/{number}/results', { params: { path: { number }, query }, body: results })
    );
  }

  updatePairings(number: number, pairings: ManualPairing[]): Promise<boolean> {
    return this.run((query) =>
      client.PUT('/api/tournament/rounds/{number}/pairings', { params: { path: { number }, query }, body: toPairingInputs(pairings) })
    );
  }

  /** Reopens a round to edit its results, dropping every round after it. */
  rollbackToRound(number: number): Promise<boolean> {
    return this.run((query) => client.POST('/api/tournament/rounds/{number}/rollback', { params: { path: { number }, query } }));
  }

  resetTournament(): Promise<boolean> {
    return this.run((query) => client.POST('/api/tournament/reset', { params: { query } }));
  }

  goToRound(round: number | null): void {
    this.viewingRound.set(round);
  }

  importTournament(fileContent: string): void {
    this.pendingImport.set(fileContent);
  }

  async confirmImport(): Promise<void> {
    const content = this.pendingImport();
    this.pendingImport.set(null);
    if (!content) return;
    let file: unknown;
    try {
      file = JSON.parse(content);
    } catch {
      this.showError('El archivo no es un torneo válido.');
      return;
    }
    await this.run((query) => client.POST('/api/tournament/import', { params: { query }, body: file }));
  }

  cancelImport(): void {
    this.pendingImport.set(null);
  }

  /** Resolves to whether the change was made; failures are already shown to the user.
      `request` gets the version the user was looking at, so the backend can spot outdated changes. */
  private run(request: (query: { version: string }) => Request): Promise<boolean> {
    const batch = this.batch;
    const action = this.queue.then(async () => {
      if (batch !== this.batch) return false;
      try {
        this.view.set(await send(request({ version: version(this.view()) })));
        this.viewingRound.set(null);
        return true;
      } catch (error) {
        this.batch++;
        if (error instanceof ApiError && error.status === 409) this.adoptLatest(error.body as TournamentView);
        else this.showError((error as Error).message);
        return false;
      }
    });
    this.queue = action;
    return action;
  }

  /** Someone changed the tournament from another device first: show their version instead. */
  private adoptLatest(latest: TournamentView): void {
    this.isUpdatingToLatest.set(true);
    this.view.set(latest);
    this.viewingRound.set(null);
    setTimeout(() => this.isUpdatingToLatest.set(false), 1500);
  }

  private showError(description: string): void {
    this.toast.toast({ variant: 'destructive', title: 'Error', description });
  }
}

/** UTC ISO timestamps, so they compare as strings. */
const version = (view: TournamentView | null): string => view?.tournament.fechaGuardado ?? '';

const toPairingInputs = (pairings: ManualPairing[]) =>
  pairings.map((p) => ({ player1Id: p.player1.id, player2Id: p.player2.id === 'bye' ? null : p.player2.id }));
