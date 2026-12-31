import { Component, ElementRef, Input, ViewChild, inject } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { TournamentService } from '../../../core/services/tournament.service';
import { ClockService } from '../../../core/services/clock.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../ui/dialog/confirm-dialog.service';
import type { DisplayPairing, StandingsPlayer } from '../../../core/models/types';

@Component({
  selector: 'app-tournament-controls',
  standalone: true,
  imports: [ButtonDirective, LucideIcons],
  templateUrl: './tournament-controls.component.html',
})
export class TournamentControlsComponent {
  @Input({ required: true }) status!: 'registration' | 'running' | 'finished';
  @Input({ required: true }) playerCount!: number;
  @Input() allResultsSubmitted = false;
  @Input() isViewingHistory = false;
  @Input() currentRound?: number;
  @Input() isJudgeView = false;
  @Input() currentPairings?: DisplayPairing[];
  @Input() roundsGenerated?: number;
  @Input() recommendedRounds?: number;
  @Input() standings?: StandingsPlayer[];

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  protected readonly tournament = inject(TournamentService);
  protected readonly clock = inject(ClockService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  get isChecklistCopyMode(): boolean {
    return this.allResultsSubmitted && !this.isViewingHistory;
  }

  get recommendedRoundsReached(): boolean {
    return typeof this.roundsGenerated === 'number' && typeof this.recommendedRounds === 'number' && this.roundsGenerated >= this.recommendedRounds;
  }

  async handleStartTimer(): Promise<void> {
    this.clock.requestNotificationPermission();
    if (!(await this.clock.startRoundTimer())) return this.showClockError();
    this.toast.toast({ title: '¡Ronda iniciada!', description: 'El reloj de 50 minutos ha comenzado.' });
  }

  async handleStopTimer(): Promise<void> {
    if (!(await this.clock.resetRoundTimer())) return this.showClockError();
    this.toast.toast({ title: 'Reloj detenido', description: 'El reloj de la ronda ha sido reiniciado.' });
  }

  private showClockError(): void {
    this.toast.toast({ variant: 'destructive', title: 'Error', description: 'No se pudo actualizar el reloj. Intenta de nuevo.' });
  }

  async handleResetTournament(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: '¿Estás seguro?',
      description: 'Se borrarán todas las rondas, los resultados y el reloj. Los jugadores registrados se conservan. Esta acción no se puede deshacer.',
      confirmLabel: 'Reiniciar',
      variant: 'destructive',
    });
    if (!confirmed) return;
    this.clock.resetRoundTimer();
    this.tournament.resetTournament();
  }

  handleImportClick(): void {
    this.fileInput?.nativeElement.click();
  }

  handleFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        this.tournament.importTournament(content);
      };
      reader.readAsText(file);
    }
    input.value = '';
  }

  /** Every change is already saved when it's made: this confirms we show what's stored. */
  async handleSync(): Promise<void> {
    const success = await this.tournament.refreshTournament();
    if (success) {
      this.toast.toast({ title: '¡Sincronizado!', description: 'El estado del torneo ha sido sincronizado.' });
    } else {
      this.toast.toast({ variant: 'destructive', title: 'Error', description: 'No se pudo sincronizar el estado del torneo.' });
    }
  }

  handleCopy(): void {
    const pairings = this.currentPairings;
    const currentRound = this.currentRound;
    if (!pairings || !currentRound) return;

    let text: string;

    if (this.allResultsSubmitted && !this.isViewingHistory) {
      const today = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      let participantNames: string[];
      if (this.standings && this.standings.length > 0) {
        participantNames = this.standings.map((s) => s.playerName);
      } else {
        participantNames = [];
        pairings.forEach((p) => {
          participantNames.push(p.player1.name);
          if (p.player2.id !== 'bye') participantNames.push(p.player2.name);
        });
      }

      text = `Torneo ${today}\nParticipantes:\n\n`;
      participantNames.forEach((name) => {
        text += `${name} ✅❌\n`;
      });
      text += `\nLink del torneo: https://aquenrique.github.io/fortaleza-tcg/#/`;
    } else {
      text = `RONDA ${currentRound}\n\n`;
      pairings.forEach((p, index) => {
        text += `${index + 1}. ${p.player1.name} vs ${p.player2.name}\n`;
      });
      text += `\nLink del torneo: https://aquenrique.github.io/fortaleza-tcg/#/`;
    }

    navigator.clipboard.writeText(text);
    this.toast.toast({ title: '¡Copiado!', description: 'Los emparejamientos han sido copiados al portapapeles.' });
  }

  generateNextRound(): void {
    this.tournament.generateNextRound();
  }

  startTournament(): void {
    this.tournament.startTournament();
  }
}
