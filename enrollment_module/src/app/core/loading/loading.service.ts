import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly httpRequests = signal(0);
  private readonly navigationRequests = signal(0);
  private readonly visible = signal(false);
  private visibleSince = 0;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly minimumVisibleMs = 450;

  readonly isLoading = computed(() => this.visible());

  beginHttp(): void {
    this.httpRequests.update((count) => count + 1);
    this.syncVisibility();
  }

  endHttp(): void {
    this.httpRequests.update((count) => Math.max(0, count - 1));
    this.syncVisibility();
  }

  beginNavigation(): void {
    this.navigationRequests.update((count) => count + 1);
    this.syncVisibility();
  }

  endNavigation(): void {
    this.navigationRequests.update((count) => Math.max(0, count - 1));
    this.syncVisibility();
  }

  private syncVisibility(): void {
    const hasPendingWork = this.httpRequests() > 0 || this.navigationRequests() > 0;

    if (hasPendingWork) {
      if (this.hideTimer) {
        clearTimeout(this.hideTimer);
        this.hideTimer = null;
      }

      if (!this.visible()) {
        this.visibleSince = Date.now();
        this.visible.set(true);
      }

      return;
    }

    if (!this.visible()) {
      return;
    }

    const elapsed = Date.now() - this.visibleSince;
    const remaining = Math.max(0, this.minimumVisibleMs - elapsed);

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
    }

    this.hideTimer = setTimeout(() => {
      this.visible.set(false);
      this.hideTimer = null;
    }, remaining);
  }
}
