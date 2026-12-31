import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ButtonDirective } from '../../ui/button/button.directive';
import { InputDirective } from '../../ui/input/input.directive';
import { LabelDirective } from '../../ui/label/label.directive';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [FormsModule, ButtonDirective, InputDirective, LabelDirective],
  host: { class: 'block' },
  template: `
    <form class="mx-auto max-w-sm space-y-4 rounded-lg border bg-card p-4 sm:p-6" (ngSubmit)="submit()">
      <h2 class="text-lg font-semibold">Iniciar sesión</h2>
      <div class="space-y-2">
        <label appLabel for="login-user">Usuario</label>
        <input appInput id="login-user" name="username" autocomplete="username" autocapitalize="none" [(ngModel)]="user" />
      </div>
      <div class="space-y-2">
        <label appLabel for="login-password">Contraseña</label>
        <input appInput id="login-password" name="password" type="password" autocomplete="current-password" [(ngModel)]="password" />
      </div>
      @if (error(); as error) {
        <p role="alert" class="text-sm text-danger">{{ error }}</p>
      }
      <button appButton type="submit" class="w-full" [disabled]="busy()">
        {{ busy() ? 'Entrando...' : 'Entrar' }}
      </button>
    </form>
  `,
})
export class LoginFormComponent {
  private readonly auth = inject(AuthService);

  protected readonly user = signal('');
  protected readonly password = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy() || !this.user().trim() || !this.password()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.login(this.user(), this.password());
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
