import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-modal-shell',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="overlay" (click)="close.emit()">
      <section class="panel" [class.panel-xl]="size === 'xl'" (click)="$event.stopPropagation()">
        <header class="header">
          <div>
            <p class="kicker" *ngIf="kicker">{{ kicker }}</p>
            <h2>{{ title }}</h2>
            <p class="subtitle" *ngIf="subtitle">{{ subtitle }}</p>
          </div>

          <button type="button" class="close-button" (click)="close.emit()">Close</button>
        </header>

        <div class="content">
          <ng-content></ng-content>
        </div>

        <footer class="footer" *ngIf="showFooter">
          <ng-content select="[modal-actions]"></ng-content>
        </footer>
      </section>
    </div>
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: rgba(8, 24, 40, 0.56);
      backdrop-filter: blur(10px);
    }

    .panel {
      width: min(760px, 100%);
      max-height: 90vh;
      overflow: auto;
      border-radius: 30px;
      border: 1px solid rgba(255, 255, 255, 0.55);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(244, 250, 255, 0.96));
      box-shadow: 0 28px 60px rgba(8, 28, 45, 0.22);
    }

    .panel.panel-xl {
      width: min(1120px, 100%);
    }

    .header,
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.4rem 1.5rem;
    }

    .header {
      border-bottom: 1px solid #e5eef7;
    }

    .footer {
      border-top: 1px solid #e5eef7;
      justify-content: flex-end;
      flex-wrap: wrap;
    }

    .content {
      display: grid;
      gap: 1rem;
      padding: 1.4rem 1.5rem 1.5rem;
    }

    .kicker {
      margin: 0 0 0.3rem;
      color: #2b6eff;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-weight: 800;
    }

    h2 {
      margin: 0;
      color: #12314f;
      font-size: clamp(1.35rem, 2.4vw, 1.9rem);
    }

    .subtitle {
      margin: 0.35rem 0 0;
      color: #5f7895;
    }

    .close-button {
      border: 1px solid #d3e3f6;
      border-radius: 16px;
      padding: 0.85rem 1rem;
      background: #fff;
      color: #2454c5;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }

    @media (max-width: 720px) {
      .header {
        align-items: flex-start;
        flex-direction: column;
      }

      .footer {
        justify-content: stretch;
      }
    }
  `,
})
export class ModalShellComponent {
  @Input() kicker = '';
  @Input({ required: true }) title = '';
  @Input() subtitle = '';
  @Input() size: 'default' | 'xl' = 'default';
  @Input() showFooter = true;

  @Output() readonly close = new EventEmitter<void>();
}
