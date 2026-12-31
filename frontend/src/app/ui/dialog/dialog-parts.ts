import { Component, Directive, HostBinding, inject } from '@angular/core';
import { DialogRef } from '@angular/cdk/dialog';
import { LucideIcons } from '../../core/icons';

// Presentational pieces for content authors composing whatever component they
// pass to `Dialog.open()`. Ported from dialog.tsx.

@Directive({ selector: '[appDialogHeader]', standalone: true })
export class DialogHeaderDirective {
  @HostBinding('class') readonly hostClass = 'flex flex-col space-y-1.5 text-center sm:text-left';
}

@Directive({ selector: '[appDialogFooter]', standalone: true })
export class DialogFooterDirective {
  @HostBinding('class') readonly hostClass = 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end';
}

@Directive({ selector: '[appDialogTitle]', standalone: true })
export class DialogTitleDirective {
  @HostBinding('class') readonly hostClass = 'text-lg font-semibold leading-none tracking-tight';
}

@Directive({ selector: '[appDialogDescription]', standalone: true })
export class DialogDescriptionDirective {
  @HostBinding('class') readonly hostClass = 'whitespace-pre-line text-sm text-muted-foreground';
}

@Component({
  selector: 'app-dialog-close',
  standalone: true,
  imports: [LucideIcons],
  template: `
    <button
      type="button"
      class="absolute -right-2 -top-2 z-10 flex h-11 w-11 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      (click)="close()"
    >
      <lucide-icon name="X" [size]="20" />
      <span class="sr-only">Cerrar</span>
    </button>
  `,
})
export class DialogCloseButtonComponent {
  private readonly dialogRef = inject(DialogRef, { optional: true });

  close(): void {
    this.dialogRef?.close();
  }
}
