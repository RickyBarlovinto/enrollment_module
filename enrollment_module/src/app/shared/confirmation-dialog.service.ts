import { Injectable, signal } from '@angular/core';

export interface ConfirmationDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: 'primary' | 'danger';
}

@Injectable({ providedIn: 'root' })
export class ConfirmationDialogService {
  readonly state = signal<ConfirmationDialogState | null>(null);
  private resolver: ((value: boolean) => void) | null = null;

  confirm(options: Partial<ConfirmationDialogState> & { message: string }): Promise<boolean> {
    this.state.set({
      title: options.title ?? 'Please Confirm',
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Confirm',
      cancelLabel: options.cancelLabel ?? 'Cancel',
      tone: options.tone ?? 'primary',
    });

    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  approve(): void {
    this.resolve(true);
  }

  cancel(): void {
    this.resolve(false);
  }

  private resolve(result: boolean): void {
    this.state.set(null);
    this.resolver?.(result);
    this.resolver = null;
  }
}
