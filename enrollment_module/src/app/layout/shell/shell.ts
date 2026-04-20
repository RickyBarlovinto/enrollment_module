import { CommonModule } from '@angular/common';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { ConfirmationDialogComponent } from '../../shared/confirmation-dialog.component';

@Component({
  selector: 'app-shell',
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet, ConfirmationDialogComponent],
  template: `
    <div
      class="shell"
      [class.shell-collapsed]="collapsed()"
      [class.shell-mobile]="isMobileViewport()"
      [class.shell-mobile-nav-open]="isMobileViewport() && mobileNavOpen()"
    >
      <button
        *ngIf="isMobileViewport() && mobileNavOpen()"
        class="mobile-overlay"
        type="button"
        aria-label="Close navigation menu"
        (click)="closeMobileNav()"
      ></button>

      <aside class="sidebar" [attr.aria-hidden]="isMobileViewport() && !mobileNavOpen()">
        <div class="brand">
          <div class="brand-mark">
            <img src="assets/icons/aces_logo.png" alt="ACES Tagum College Inc logo" />
          </div>
          <div class="brand-copy" *ngIf="!collapsed()">
            <strong>ACES Tagum College Inc</strong>
            <span>Enrollment Module</span>
          </div>
        </div>

        <button class="toggle-button" type="button" (click)="toggleSidebar()">
          <span>{{ isMobileViewport() ? '×' : (collapsed() ? '>>' : '<<') }}</span>
          <span *ngIf="!collapsed()">{{ isMobileViewport() ? 'Close' : 'Collapse' }}</span>
        </button>

        <nav class="menu">
          <a
            *ngFor="let item of menuItems"
            class="menu-item"
            [routerLink]="item.route"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: true }"
            (click)="handleMenuItemClick()"
          >
            <span class="menu-icon">
              <img [src]="item.icon" [alt]="item.label" />
            </span>
            <span class="menu-label" *ngIf="!collapsed()">{{ item.label }}</span>
          </a>
        </nav>
      </aside>

      <main class="content-area">
        <header class="topbar">
          <button class="mobile-menu-button" type="button" (click)="openMobileNav()" aria-label="Open navigation menu">
            <span></span>
            <span></span>
            <span></span>
          </button>

          <div class="topbar-copy">
            <p class="eyebrow">ACES Tagum College Inc</p>
            <h1>Student Evaluation, Subject Loading, and Enrollment Summary</h1>
          </div>
          <div class="topbar-actions">
            <div class="profile-chip" *ngIf="currentUser() as user">
              <span class="profile-dot"></span>
              <div>
                <strong>{{ user.name }}</strong>
                <small>{{ user.role }}</small>
              </div>
            </div>
            <button class="logout-button" type="button" (click)="logout()">Log Out</button>
          </div>
        </header>

        <section class="page-frame">
          <router-outlet></router-outlet>
        </section>
      </main>
    </div>
    <app-confirmation-dialog></app-confirmation-dialog>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }

    .shell {
      position: relative;
      min-height: 100vh;
      overflow-x: hidden;
    }

    .shell::before {
      content: '';
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at top left, rgba(25, 114, 191, 0.2), transparent 24%),
        radial-gradient(circle at bottom right, rgba(28, 171, 133, 0.18), transparent 26%),
        linear-gradient(135deg, #edf6ff 0%, #e7f4fb 38%, #f3fbf6 100%);
      z-index: 0;
    }

    .shell::after {
      content: '';
      position: absolute;
      inset: 0;
      background:
        linear-gradient(180deg, rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0.08)),
        radial-gradient(circle at center, rgba(255, 255, 255, 0.4), transparent 62%);
      z-index: 0;
    }

    .shell.shell-collapsed {
    }

    .mobile-overlay {
      display: none;
    }

    .sidebar {
      position: fixed;
      inset: 0 auto 0 0;
      width: 280px;
      z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      padding: 1.5rem 1rem;
      overflow-y: auto;
      background: linear-gradient(180deg, rgba(10, 38, 61, 0.96) 0%, rgba(22, 78, 106, 0.94) 100%);
      backdrop-filter: blur(18px);
      color: #effaff;
      box-shadow: 22px 0 46px rgba(23, 87, 127, 0.24);
      transition: width 220ms ease;
    }

    .shell.shell-collapsed .sidebar {
      width: 96px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      overflow: hidden;
    }

    .brand-mark,
    .menu-icon {
      display: grid;
      place-items: center;
      width: 42px;
      min-width: 42px;
      height: 42px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.16);
      font-weight: 700;
      letter-spacing: 0.04em;
      box-shadow: inset 0 0 0 1px rgba(172, 234, 255, 0.12);
    }

    .brand-mark img {
      width: 28px;
      height: 28px;
      object-fit: contain;
    }

    .menu-icon img {
      width: 22px;
      height: 22px;
      object-fit: contain;
      filter: brightness(0) invert(1);
      opacity: 0.92;
      transition: filter 180ms ease, opacity 180ms ease, transform 180ms ease;
    }

    .brand-copy {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      white-space: nowrap;
    }

    .brand-copy span,
    .eyebrow {
      color: #a7dfff;
      font-size: 0.85rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .toggle-button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.65rem;
      padding: 0.9rem;
      border: 0;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.1);
      color: inherit;
      transition: transform 180ms ease, background 180ms ease, box-shadow 180ms ease;
    }

    .toggle-button:hover {
      background: rgba(133, 230, 255, 0.2);
      transform: translateY(-1px);
      box-shadow: 0 14px 26px rgba(2, 20, 36, 0.2);
    }

    .menu {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }

    .menu-item {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      padding: 0.7rem;
      border-radius: 18px;
      color: inherit;
      text-decoration: none;
      border: 1px solid transparent;
      transition: transform 180ms ease, background 180ms ease, color 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
    }

    .menu-item:hover,
    .menu-item.is-active {
      background: rgba(128, 224, 255, 0.18);
      transform: translateX(4px);
      box-shadow: 0 16px 28px rgba(4, 15, 27, 0.18);
    }

    .menu-item.is-active {
      border-color: rgba(168, 238, 255, 0.3);
      background: linear-gradient(135deg, rgba(120, 232, 255, 0.32), rgba(255, 255, 255, 0.14));
    }

    .menu-item.is-active .menu-icon {
      background: linear-gradient(135deg, #79e6ff, #f2fdff);
      box-shadow: 0 12px 22px rgba(121, 230, 255, 0.34);
    }

    .menu-item.is-active .menu-icon img {
      filter: none;
      opacity: 1;
      transform: scale(1.04);
    }

    .content-area {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      padding: 1.5rem;
      gap: 1.25rem;
      margin-left: 280px;
      transition: margin-left 220ms ease;
      min-height: 100vh;
    }

    .shell.shell-collapsed .content-area {
      margin-left: 96px;
    }

    .topbar,
    .page-frame {
      border: 1px solid rgba(255, 255, 255, 0.5);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.94), rgba(244, 252, 255, 0.88));
      backdrop-filter: blur(18px);
      border-radius: 28px;
      box-shadow: 0 22px 44px rgba(17, 95, 140, 0.14);
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.5rem 1.75rem;
    }

    .mobile-menu-button {
      display: none;
      flex-direction: column;
      justify-content: center;
      gap: 0.28rem;
      width: 3rem;
      min-width: 3rem;
      height: 3rem;
      border: 0;
      border-radius: 16px;
      background: rgba(120, 228, 255, 0.18);
      box-shadow: inset 0 0 0 1px rgba(111, 217, 247, 0.22);
    }

    .mobile-menu-button span {
      display: block;
      width: 1.25rem;
      height: 2px;
      margin-inline: auto;
      border-radius: 999px;
      background: #14395a;
    }

    .topbar h1 {
      margin: 0.35rem 0 0;
      font-size: clamp(1.5rem, 3vw, 2.3rem);
      color: #14395a;
    }

    .page-frame {
      padding: 1.5rem;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .profile-chip {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.7rem 0.95rem;
      border-radius: 18px;
      background: rgba(120, 228, 255, 0.14);
      color: #12314f;
      box-shadow: inset 0 0 0 1px rgba(111, 217, 247, 0.16);
    }

    .profile-chip strong,
    .profile-chip small {
      display: block;
    }

    .profile-chip small {
      text-transform: capitalize;
      color: #537694;
    }

    .profile-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: linear-gradient(135deg, #7ce7ff, #14b8ff);
      box-shadow: 0 0 18px rgba(20, 184, 255, 0.55);
    }

    .logout-button {
      padding: 0.8rem 1rem;
      border: 0;
      border-radius: 16px;
      background: linear-gradient(135deg, #75e3ff, #1dc3ff);
      color: #082741;
      font-weight: 800;
      box-shadow: 0 16px 28px rgba(29, 195, 255, 0.22);
      transition: transform 180ms ease, box-shadow 180ms ease;
    }

    .logout-button:hover {
      transform: translateY(-1px);
      box-shadow: 0 18px 30px rgba(29, 195, 255, 0.28);
    }

    @media (max-width: 960px) {
      .sidebar {
        width: min(86vw, 320px);
        transform: translateX(calc(-100% - 1rem));
        transition: transform 220ms ease, width 220ms ease;
      }

      .shell.shell-mobile-nav-open .sidebar,
      .shell.shell-collapsed.shell-mobile-nav-open .sidebar {
        transform: translateX(0);
      }

      .mobile-overlay {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 1;
        border: 0;
        background: rgba(7, 24, 40, 0.28);
        backdrop-filter: blur(3px);
      }

      .content-area,
      .shell.shell-collapsed .content-area {
        margin-left: 0;
        padding: 1rem;
      }

      .topbar {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: flex-start;
        padding: 1.15rem;
      }

      .mobile-menu-button {
        display: inline-flex;
        grid-column: 1;
        grid-row: 1;
        align-self: start;
        flex-shrink: 0;
        position: relative;
        z-index: 2;
      }

      .menu {
        display: grid;
        grid-template-columns: 1fr;
      }

      .page-frame {
        padding: 1rem;
      }

      .topbar-copy {
        grid-column: 1 / -1;
        grid-row: 2;
      }

      .topbar-actions {
        grid-column: 1 / -1;
        grid-row: 3;
      }
    }

    @media (max-width: 640px) {
      .topbar-actions {
        width: 100%;
        justify-content: stretch;
      }

      .profile-chip,
      .logout-button {
        width: 100%;
      }

      .profile-chip {
        justify-content: flex-start;
      }
    }

    :host-context(body.printing-reports) .sidebar,
    :host-context(body.printing-reports) .topbar {
      display: none !important;
    }

    :host-context(body.printing-reports) .content-area,
    :host-context(body.printing-reports) .shell.shell-collapsed .content-area {
      margin-left: 0 !important;
      padding: 0 !important;
      min-height: auto;
    }

    :host-context(body.printing-reports) .page-frame {
      padding: 0 !important;
      border: 0 !important;
      box-shadow: none !important;
      background: transparent !important;
      border-radius: 0 !important;
      backdrop-filter: none !important;
    }

    :host-context(body.printing-reports) .shell::before,
    :host-context(body.printing-reports) .shell::after {
      display: none !important;
    }

    @media print {
      .mobile-overlay,
      .mobile-menu-button,
      .sidebar,
      .topbar {
        display: none !important;
      }

      .content-area,
      .shell.shell-collapsed .content-area {
        margin-left: 0 !important;
        padding: 0 !important;
      }

      .page-frame {
        padding: 0 !important;
        border: 0 !important;
        box-shadow: none !important;
        background: transparent !important;
      }
    }
  `,
})
export class Shell {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly collapsed = signal(false);
  protected readonly mobileNavOpen = signal(false);
  protected readonly isMobileViewport = signal(typeof window !== 'undefined' ? window.innerWidth <= 960 : false);
  protected readonly currentUser = computed(() => this.authService.session()?.user ?? null);
  protected readonly menuItems = [
    { route: '/dashboard', label: 'Dashboard', icon: 'assets/icons/dashboard.png' },
    { route: '/students', label: 'Student Evaluation', icon: 'assets/icons/enrollment.png' },
    { route: '/subjects', label: 'Subject Evaluation', icon: 'assets/icons/subjects.png' },
    { route: '/summary', label: 'Enrollment Summary', icon: 'assets/icons/report.png' },
    { route: '/reports', label: 'Reports', icon: 'assets/icons/report.png' },
  ];

  constructor() {
    this.syncViewportState();
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.syncViewportState();
  }

  protected toggleSidebar(): void {
    if (this.isMobileViewport()) {
      this.mobileNavOpen.update((value) => !value);
      return;
    }

    this.collapsed.update((value) => !value);
  }

  protected openMobileNav(): void {
    this.mobileNavOpen.set(true);
  }

  protected closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  protected handleMenuItemClick(): void {
    if (this.isMobileViewport()) {
      this.closeMobileNav();
    }
  }

  protected async logout(): Promise<void> {
    await firstValueFrom(this.authService.logout());
    await this.router.navigateByUrl('/login');
  }

  private syncViewportState(): void {
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 960;
    this.isMobileViewport.set(isMobile);

    if (!isMobile) {
      this.mobileNavOpen.set(false);
    }
  }
}
