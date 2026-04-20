import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';

import { LoadingService } from '../../core/loading/loading.service';

@Component({
  selector: 'app-global-loading-indicator',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="progress-bar" [class.progress-bar-active]="isLoading()"></div>

    <div class="overlay" *ngIf="showOverlay()">
      <div class="loader-card">
        <div class="flower-loader" aria-hidden="true">
          <span class="petal petal-1"></span>
          <span class="petal petal-2"></span>
          <span class="petal petal-3"></span>
          <span class="petal petal-4"></span>
          <span class="petal petal-5"></span>
          <span class="petal petal-6"></span>
        </div>
        <p class="loading-title">LOADING.....</p>
        <div class="loading-track" aria-hidden="true">
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
          <span class="loading-cell"></span>
        </div>
        <p class="loading-copy">Please wait while the page finishes loading.</p>
      </div>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      z-index: 70;
    }

    .progress-bar {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 4px;
      background: transparent;
      overflow: hidden;
      pointer-events: none;
      z-index: 80;
    }

    .progress-bar::before {
      content: '';
      position: absolute;
      inset: 0 auto 0 0;
      width: 24%;
      background: linear-gradient(90deg, #12314f, #157876, #8ae9ff);
      border-radius: 999px;
      opacity: 0;
      transform: translateX(-120%);
    }

    .progress-bar.progress-bar-active::before {
      opacity: 1;
      animation: loading-slide 1.1s ease-in-out infinite;
    }

    .overlay {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgba(17, 49, 79, 0.18);
      backdrop-filter: blur(4px);
      pointer-events: none;
      z-index: 75;
      padding: 1.25rem;
    }

    .loader-card {
      display: grid;
      place-items: center;
      gap: 0.9rem;
      min-width: min(420px, calc(100vw - 2rem));
      padding: 1.4rem 1.5rem;
      border-radius: 28px;
      border: 1px solid rgba(18, 49, 79, 0.12);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.97), rgba(236, 251, 255, 0.96));
      box-shadow: 0 24px 60px rgba(18, 49, 79, 0.18);
      color: #12314f;
      font-weight: 700;
    }

    .loader-card p {
      margin: 0;
    }

    .loading-title {
      letter-spacing: 0.22em;
      font-size: 1.05rem;
      color: #12314f;
      text-align: center;
    }

    .loading-copy {
      color: #4a6886;
      font-size: 0.92rem;
      text-align: center;
    }

    .flower-loader {
      position: relative;
      width: 88px;
      height: 88px;
      animation: spin 1.35s linear infinite;
    }

    .petal {
      position: absolute;
      width: 24px;
      height: 42px;
      border-radius: 999px;
      transform-origin: center;
      background: linear-gradient(180deg, #86d93d, #2b9441);
      box-shadow: 0 8px 18px rgba(21, 120, 118, 0.18);
      animation: petal-pulse 0.95s ease-in-out infinite alternate;
    }

    .petal-1 { top: 0; left: 32px; }
    .petal-2 { top: 11px; right: 4px; transform: rotate(60deg); animation-delay: 0.1s; }
    .petal-3 { bottom: 11px; right: 4px; transform: rotate(120deg); animation-delay: 0.2s; }
    .petal-4 { bottom: 0; left: 32px; animation-delay: 0.3s; }
    .petal-5 { bottom: 11px; left: 4px; transform: rotate(60deg); animation-delay: 0.4s; }
    .petal-6 { top: 11px; left: 4px; transform: rotate(120deg); animation-delay: 0.5s; }

    .loading-track {
      display: grid;
      grid-template-columns: repeat(10, minmax(0, 1fr));
      gap: 0.35rem;
      width: min(100%, 320px);
      padding: 0.45rem;
      border-radius: 8px;
      border: 3px solid #3d4e55;
      background: rgba(255, 255, 255, 0.98);
    }

    .loading-cell {
      height: 34px;
      border-radius: 4px;
      background: rgba(61, 78, 85, 0.16);
      animation: cell-fill 1.2s steps(1, end) infinite;
    }

    .loading-cell:nth-child(1) { animation-delay: 0s; }
    .loading-cell:nth-child(2) { animation-delay: 0.1s; }
    .loading-cell:nth-child(3) { animation-delay: 0.2s; }
    .loading-cell:nth-child(4) { animation-delay: 0.3s; }
    .loading-cell:nth-child(5) { animation-delay: 0.4s; }
    .loading-cell:nth-child(6) { animation-delay: 0.5s; }
    .loading-cell:nth-child(7) { animation-delay: 0.6s; }
    .loading-cell:nth-child(8) { animation-delay: 0.7s; }
    .loading-cell:nth-child(9) { animation-delay: 0.8s; }
    .loading-cell:nth-child(10) { animation-delay: 0.9s; }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes loading-slide {
      0% {
        transform: translateX(-120%);
      }

      50% {
        transform: translateX(180%);
      }

      100% {
        transform: translateX(340%);
      }
    }

    @keyframes petal-pulse {
      from {
        filter: saturate(0.95);
      }

      to {
        filter: saturate(1.15);
      }
    }

    @keyframes cell-fill {
      0%,
      100% {
        background: rgba(61, 78, 85, 0.16);
      }

      50% {
        background: #3d4e55;
      }
    }
  `,
})
export class GlobalLoadingIndicatorComponent {
  private readonly loadingService = inject(LoadingService);

  protected readonly isLoading = this.loadingService.isLoading;
  protected readonly showOverlay = computed(() => this.isLoading());
}
