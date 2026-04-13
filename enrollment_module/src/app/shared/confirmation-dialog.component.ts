import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';

import { ConfirmationDialogService } from './confirmation-dialog.service';

@Component({
  selector: 'app-confirmation-dialog',
  imports: [CommonModule],
  template: `
    <div class="overlay" *ngIf="dialog.state() as state" (click)="dialog.cancel()">
      <div class="modal" (click)="$event.stopPropagation()">
        <p class="kicker">{{ state.title }}</p>
        <h3>{{ state.message }}</h3>
        <div class="actions">
          <button type="button" class="ghost-button" (click)="dialog.cancel()">{{ state.cancelLabel }}</button>
          <button
            type="button"
            class="action-button"
            [class.action-danger]="state.tone === 'danger'"
            (click)="dialog.approve()"
          >
            {{ state.confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: rgba(8, 28, 45, 0.48);
      backdrop-filter: blur(8px);
    }

    .modal {
      width: min(100%, 440px);
      padding: 1.5rem;
      border-radius: 26px;
      background: rgba(250, 252, 255, 0.94);
      border: 1px solid rgba(255, 255, 255, 0.35);
      box-shadow: 0 24px 50px rgba(8, 28, 45, 0.2);
    }

    .kicker {
      margin: 0 0 0.4rem;
      color: #5d7793;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    h3 {
      margin: 0;
      font-size: 1.25rem;
      line-height: 1.4;
      color: #16324f;
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.35rem;
    }

    .ghost-button,
    .action-button {
      border: 0;
      border-radius: 14px;
      padding: 0.8rem 1rem;
      font-weight: 600;
    }

    .ghost-button {
      background: #e8f0f8;
      color: #12314f;
    }

    .action-button {
      background: #12314f;
      color: #fff;
    }

    .action-button.action-danger {
      background: #b63249;
    }
  `,
})
export class ConfirmationDialogComponent {
  protected readonly dialog = inject(ConfirmationDialogService);
}
