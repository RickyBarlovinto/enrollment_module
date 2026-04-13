import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type Chart from 'chart.js/auto';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { DashboardStats, TimelineItem } from '../../core/models';

type DashboardCard = {
  label: string;
  value: number;
  icon: string;
  tone: string;
  change: number;
  note: string;
};

type StatusSegment = {
  key: string;
  label: string;
  value: number;
  share: number;
  color: string;
  tone: string;
  icon: string;
};

let chartModulePromise: Promise<typeof import('chart.js/auto')> | null = null;

function loadChartModule() {
  chartModulePromise ??= import('chart.js/auto');
  return chartModulePromise;
}

@Component({
  selector: 'app-dashboard-page',
  imports: [CommonModule, DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page-section" *ngIf="stats as dashboard">
      <div class="hero-panel">
        <div class="hero-copy">
          <p class="section-kicker">Dashboard</p>
          <h2>Enrollment analytics at a glance</h2>
          <p class="hero-text">
            Track student movement across enrollment, balances, pending requirements, and registrar-ready actions for
            ACES Tagum College Inc from one dashboard view.
          </p>
        </div>
        <div class="hero-summary">
          <span>Overall enrolled share</span>
          <strong>{{ dashboard.enrollment_percentage.percentage }}%</strong>
          <small>{{ dashboard.summary_cards.total_enrolled_students }} students currently enrolled</small>
        </div>
      </div>

      <p class="feedback error" *ngIf="error">{{ error }}</p>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Search & Filter</p>
            <h3>Jump straight to the right student records</h3>
          </div>
        </div>

        <form class="filter-grid panel" [formGroup]="filterForm" (ngSubmit)="openStudentFilters()">
          <label>
            <span>Search student</span>
            <input formControlName="search" type="text" placeholder="Search by student ID or full name" />
          </label>
          <button class="primary-button filter-submit" type="submit">Search Students</button>
        </form>
      </section>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Overview Cards</p>
            <h3>Real-time enrollment summary</h3>
          </div>
        </div>

        <div class="stats-grid">
          <article class="stat-card" *ngFor="let card of summaryCards(dashboard)">
            <div class="stat-top">
              <span class="card-icon" [class]="'tone-' + card.tone">{{ card.icon }}</span>
              <span class="trend-chip" [class.up]="card.change >= 0" [class.down]="card.change < 0">
                {{ card.change >= 0 ? '+' : '' }}{{ card.change | number:'1.0-1' }}%
              </span>
            </div>
            <span class="label">{{ card.label }}</span>
            <strong>{{ card.value }}</strong>
            <small>{{ card.note }}</small>
          </article>
        </div>
      </section>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Analytics Charts</p>
            <h3>Enrollment progress, trends, and course load</h3>
          </div>
        </div>

        <div class="analytics-grid">
          <section class="panel chart-panel">
            <div class="panel-header">
              <div>
                <p class="panel-kicker">Chart.js Doughnut</p>
                <h4>Enrollment progress</h4>
              </div>
            </div>

            <div class="donut-layout">
              <div class="canvas-wrap compact">
                <canvas #statusChart></canvas>
              </div>

              <div class="legend">
                <article class="legend-row" *ngFor="let segment of statusSegments(dashboard)">
                  <div class="legend-main">
                    <span class="legend-icon" [class]="'tone-' + segment.tone">{{ segment.icon }}</span>
                    <div>
                      <strong>{{ segment.label }}</strong>
                      <small>{{ segment.value }} students</small>
                    </div>
                  </div>
                  <div class="legend-meta">
                    <span class="legend-share">{{ segment.share | number:'1.0-1' }}%</span>
                    <span class="legend-dot" [style.background]="segment.color"></span>
                  </div>
                </article>
              </div>
            </div>
          </section>

          <section class="panel chart-panel">
            <div class="panel-header">
              <div>
                <p class="panel-kicker">Chart.js Line</p>
                <h4>Enrollment trends</h4>
              </div>
            </div>

            <div class="canvas-wrap">
              <canvas #monthlyTrendChart></canvas>
            </div>
          </section>
        </div>

        <div class="analytics-grid single-secondary">
          <section class="panel chart-panel">
            <div class="panel-header">
              <div>
                <p class="panel-kicker">Chart.js Bar</p>
                <h4>Students per course</h4>
              </div>
            </div>

            <div class="canvas-wrap">
              <canvas #courseChart></canvas>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <div>
                <p class="panel-kicker">Top Courses</p>
                <h4>Most active programs</h4>
              </div>
            </div>

            <div class="top-course-list">
              <article class="top-course-item" *ngFor="let course of dashboard.top_courses">
                <strong>{{ course.course_name }}</strong>
                <span>{{ course.students_count || 0 }} students</span>
              </article>
            </div>
          </section>
        </div>
      </section>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Quick Actions</p>
            <h3>Registrar shortcuts</h3>
          </div>
        </div>

        <div class="quick-actions-grid">
          <a class="quick-action-card" routerLink="/students">
            <strong>Review Submissions</strong>
            <span>Open the students page to review forms, assign subjects, and finalize enrollment.</span>
          </a>
          <a class="quick-action-card" routerLink="/">
            <strong>Public Landing Page</strong>
            <span>Open the student-facing enrollment form.</span>
          </a>
          <a class="quick-action-card" routerLink="/subjects">
            <strong>Assign Subjects</strong>
            <span>Maintain the structured subject catalog and prerequisites.</span>
          </a>
          <a class="quick-action-card" routerLink="/reports">
            <strong>Reports</strong>
            <span>Open registrar-ready reports and printable tables.</span>
          </a>
        </div>
      </section>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Pending & Alerts</p>
            <h3>Action-needed records</h3>
          </div>
        </div>

        <div class="alerts-grid">
          <section class="panel">
            <div class="panel-header panel-head-action">
              <div>
                <p class="panel-kicker">Pending Requirements</p>
                <h4>Incomplete requirements</h4>
              </div>
              <a class="inline-link" routerLink="/students" [queryParams]="{ alert: 'pending_requirements' }">View All</a>
            </div>
            <div class="alert-table-wrap">
              <table class="alert-table" *ngIf="dashboard.alerts.pending_requirements.length; else emptyPendingRequirements">
                <thead>
                  <tr><th>ID</th><th>Name</th><th>Pending</th></tr>
                </thead>
                <tbody>
                  <tr
                    *ngFor="let student of dashboard.alerts.pending_requirements"
                    [routerLink]="['/students']"
                    [queryParams]="{ search: student.student_number, alert: 'pending_requirements' }"
                  >
                    <td>{{ student.student_number }}</td>
                    <td>{{ student.full_name }}</td>
                    <td>{{ student.pending_requirements_count }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #emptyPendingRequirements>
              <p class="empty-state">No pending requirements records right now.</p>
            </ng-template>
          </section>

          <section class="panel">
            <div class="panel-header panel-head-action">
              <div>
                <p class="panel-kicker">With Balance</p>
                <h4>Outstanding balances</h4>
              </div>
              <a class="inline-link" routerLink="/students" [queryParams]="{ alert: 'with_balance' }">View All</a>
            </div>
            <div class="alert-table-wrap">
              <table class="alert-table" *ngIf="dashboard.alerts.with_balance.length; else emptyBalanceAlerts">
                <thead>
                  <tr><th>ID</th><th>Name</th><th>Balance</th></tr>
                </thead>
                <tbody>
                  <tr
                    *ngFor="let student of dashboard.alerts.with_balance"
                    [routerLink]="['/students']"
                    [queryParams]="{ search: student.student_number, alert: 'with_balance' }"
                  >
                    <td>{{ student.student_number }}</td>
                    <td>{{ student.full_name }}</td>
                    <td>{{ student.outstanding_balance | number:'1.2-2' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #emptyBalanceAlerts>
              <p class="empty-state">No students with outstanding balances right now.</p>
            </ng-template>
          </section>

          <section class="panel">
            <div class="panel-header panel-head-action">
              <div>
                <p class="panel-kicker">Not Enrolled</p>
                <h4>Students still pending enrollment</h4>
              </div>
              <a class="inline-link" routerLink="/students" [queryParams]="{ alert: 'not_enrolled' }">View All</a>
            </div>
            <div class="alert-table-wrap">
              <table class="alert-table" *ngIf="dashboard.alerts.not_enrolled.length; else emptyNotEnrolledAlerts">
                <thead>
                  <tr><th>ID</th><th>Name</th><th>Year</th></tr>
                </thead>
                <tbody>
                  <tr
                    *ngFor="let student of dashboard.alerts.not_enrolled"
                    [routerLink]="['/students']"
                    [queryParams]="{ search: student.student_number, alert: 'not_enrolled' }"
                  >
                    <td>{{ student.student_number }}</td>
                    <td>{{ student.full_name }}</td>
                    <td>{{ yearLevelLabel(student.year_level) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #emptyNotEnrolledAlerts>
              <p class="empty-state">No pending enrollment records right now.</p>
            </ng-template>
          </section>
        </div>
      </section>

      <section class="section-block">
        <div class="block-heading">
          <div>
            <p class="block-kicker">Activity Timeline</p>
            <h3>Recent student and admin activity</h3>
          </div>
        </div>

        <section class="panel timeline-panel">
          <div class="timeline" *ngIf="dashboard.activity.recent_timeline.length; else emptyTimeline">
            <article class="timeline-item" *ngFor="let item of dashboard.activity.recent_timeline">
              <span class="timeline-icon" [class]="'tone-' + item.type">{{ timelineIcon(item.type) }}</span>
              <div class="timeline-content">
                <div class="timeline-head">
                  <strong>{{ item.title }}</strong>
                  <span class="timeline-tag" [class]="'tone-' + item.type">{{ timelineLabel(item.type) }}</span>
                </div>
                <p>{{ item.description }}</p>
                <small>{{ item.date | date:'MMM d, y h:mm a' }}</small>
              </div>
            </article>
          </div>

          <ng-template #emptyTimeline>
            <p class="empty-state">No recent dashboard activity is available yet.</p>
          </ng-template>
        </section>
      </section>
    </section>

    <section class="page-section" *ngIf="!stats && error">
      <p class="feedback error">{{ error }}</p>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }

    .page-section {
      display: grid;
      gap: 1.5rem;
    }

    .hero-panel {
      display: grid;
      grid-template-columns: minmax(0, 1.8fr) minmax(280px, 0.9fr);
      gap: 1rem;
      padding: 1.5rem;
      border-radius: 28px;
      background:
        radial-gradient(circle at top left, rgba(138, 201, 255, 0.38), transparent 42%),
        linear-gradient(135deg, rgba(19, 53, 83, 0.96), rgba(32, 89, 130, 0.92));
      color: #f3f8fd;
      box-shadow: 0 24px 48px rgba(9, 31, 49, 0.2);
    }

    .section-kicker,
    .block-kicker,
    .panel-kicker {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-size: 0.76rem;
      font-weight: 700;
    }

    .section-kicker {
      color: rgba(226, 239, 250, 0.82);
    }

    .hero-copy h2 {
      margin: 0.45rem 0 0.6rem;
      font-size: clamp(1.9rem, 2vw, 2.45rem);
      line-height: 1.1;
    }

    .hero-text {
      margin: 0;
      max-width: 60ch;
      color: rgba(236, 244, 251, 0.86);
      line-height: 1.65;
    }

    .hero-summary {
      display: grid;
      align-content: center;
      gap: 0.35rem;
      padding: 1.25rem;
      border-radius: 22px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.18);
      backdrop-filter: blur(10px);
    }

    .hero-summary span,
    .hero-summary small {
      color: rgba(236, 244, 251, 0.82);
    }

    .hero-summary strong {
      font-size: 2.6rem;
      line-height: 1;
    }

    .section-block {
      display: grid;
      gap: 1rem;
    }

    .block-heading h3 {
      margin: 0.35rem 0 0;
      color: #173553;
      font-size: 1.45rem;
    }

    .block-kicker {
      color: #587896;
    }

    .panel,
    .stat-card {
      background: linear-gradient(180deg, rgba(251, 253, 255, 0.98), rgba(242, 247, 252, 0.95));
      border: 1px solid rgba(23, 53, 83, 0.08);
      box-shadow: 0 18px 36px rgba(17, 41, 63, 0.1);
    }

    .panel {
      padding: 1.35rem;
      border-radius: 28px;
    }

    .filter-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: end;
      width: min(100%, 1280px);
      margin-left: auto;
      margin-right: 0.75rem;
    }

    .filter-grid label {
      display: grid;
      gap: 0.45rem;
      color: #35506d;
    }

    .filter-grid input,
    .filter-grid select {
      width: 100%;
      padding: 0.85rem 0.95rem;
      border-radius: 14px;
      border: 1px solid #c9d8e8;
      background: #fff;
    }

    .filter-submit,
    .primary-button {
      padding: 0.85rem 1rem;
      border-radius: 14px;
      border: 0;
      background: #12314f;
      color: #fff;
      font-weight: 700;
    }

    .stats-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }

    .stat-card {
      display: grid;
      gap: 0.65rem;
      padding: 1.2rem;
      border-radius: 24px;
    }

    .stat-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .card-icon,
    .legend-icon,
    .timeline-icon {
      display: grid;
      place-items: center;
      font-weight: 800;
      border-radius: 16px;
    }

    .card-icon {
      width: 44px;
      height: 44px;
      font-size: 0.8rem;
    }

    .trend-chip,
    .timeline-tag {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.35rem 0.7rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .trend-chip.up {
      background: rgba(29, 138, 92, 0.12);
      color: #1d8a5c;
    }

    .trend-chip.down {
      background: rgba(201, 69, 69, 0.12);
      color: #b73a3a;
    }

    .label {
      color: #597390;
      font-size: 0.95rem;
    }

    .stat-card strong {
      font-size: 2rem;
      line-height: 1;
      color: #173553;
    }

    .stat-card small {
      color: #6e8498;
      line-height: 1.5;
    }

    .analytics-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
    }

    .single-secondary {
      grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr);
    }

    .chart-panel {
      min-height: 360px;
    }

    .panel-header {
      margin-bottom: 1rem;
    }

    .panel-head-action {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
    }

    .panel-kicker {
      color: #5f7b96;
    }

    .panel h4 {
      margin: 0.35rem 0 0;
      font-size: 1.25rem;
      color: #173553;
    }

    .inline-link {
      color: #1f6fb2;
      font-weight: 700;
      text-decoration: none;
    }

    .canvas-wrap {
      position: relative;
      min-height: 280px;
      height: 280px;
    }

    .canvas-wrap.compact {
      min-height: 240px;
      height: 240px;
    }

    .canvas-wrap canvas {
      width: 100% !important;
      height: 100% !important;
    }

    .donut-layout {
      display: grid;
      gap: 1.25rem;
      grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
      align-items: center;
    }

    .legend {
      display: grid;
      gap: 0.75rem;
    }

    .legend-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 0.95rem;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.7);
      border: 1px solid rgba(18, 49, 79, 0.08);
    }

    .legend-main {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-width: 0;
    }

    .legend-main strong,
    .timeline-head strong {
      display: block;
      color: #173553;
    }

    .legend-main small,
    .timeline-item small {
      color: #6d8297;
    }

    .legend-icon {
      width: 38px;
      height: 38px;
      font-size: 0.75rem;
      flex: 0 0 auto;
    }

    .legend-meta {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      white-space: nowrap;
    }

    .legend-share {
      color: #35506d;
      font-weight: 700;
    }

    .legend-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }

    .quick-actions-grid,
    .alerts-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }

    .alert-table-wrap {
      overflow: auto;
      border-radius: 18px;
      border: 1px solid rgba(18, 49, 79, 0.08);
      background: rgba(255, 255, 255, 0.72);
    }

    .alert-table {
      width: 100%;
      border-collapse: collapse;
    }

    .alert-table th,
    .alert-table td {
      padding: 0.85rem 0.95rem;
      border-bottom: 1px solid rgba(18, 49, 79, 0.08);
      text-align: left;
      vertical-align: top;
    }

    .alert-table th {
      color: #5f7b96;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      background: rgba(240, 247, 253, 0.92);
    }

    .alert-table tbody tr {
      cursor: pointer;
      transition: background 0.18s ease;
    }

    .alert-table tbody tr:hover {
      background: rgba(238, 246, 252, 0.9);
    }

    .quick-action-card {
      display: grid;
      gap: 0.35rem;
      padding: 1.2rem;
      border-radius: 22px;
      border: 1px solid rgba(23, 53, 83, 0.08);
      background: linear-gradient(180deg, rgba(251, 253, 255, 0.98), rgba(242, 247, 252, 0.95));
      box-shadow: 0 18px 36px rgba(17, 41, 63, 0.1);
      text-decoration: none;
    }

    .quick-action-card strong,
    .top-course-item strong,
    .alert-item strong {
      color: #173553;
    }

    .quick-action-card span,
    .top-course-item span,
    .alert-item span {
      color: #5d7793;
      line-height: 1.5;
      font-size: 0.88rem;
    }

    .top-course-list,
    .alert-list {
      display: grid;
      gap: 0.8rem;
    }

    .top-course-item,
    .alert-item {
      display: grid;
      gap: 0.25rem;
      padding: 0.9rem 1rem;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid rgba(18, 49, 79, 0.08);
    }

    .link-card {
      text-decoration: none;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }

    .link-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 16px 28px rgba(17, 41, 63, 0.12);
    }

    .timeline-panel {
      padding-top: 1.1rem;
    }

    .timeline {
      display: grid;
      gap: 0.95rem;
    }

    .timeline-item {
      display: grid;
      grid-template-columns: 52px 1fr;
      gap: 0.95rem;
      align-items: start;
      padding: 1rem;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.76);
      border: 1px solid rgba(18, 49, 79, 0.08);
    }

    .timeline-icon {
      width: 52px;
      height: 52px;
      font-size: 0.78rem;
    }

    .timeline-content {
      display: grid;
      gap: 0.35rem;
    }

    .timeline-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .timeline-item p {
      margin: 0;
      color: #48627e;
      line-height: 1.55;
    }

    .empty-state,
    .feedback.error {
      padding: 0.95rem 1rem;
      border-radius: 16px;
    }

    .empty-state {
      color: #5f7890;
      background: rgba(235, 242, 248, 0.8);
    }

    .feedback.error {
      color: #9f2436;
      background: #ffe8ec;
    }

    .tone-blue,
    .tone-enrolled {
      background: rgba(31, 111, 178, 0.14);
      color: #1f6fb2;
    }

    .tone-green,
    .tone-active {
      background: rgba(29, 138, 92, 0.14);
      color: #1d8a5c;
    }

    .tone-gray {
      background: rgba(107, 124, 141, 0.14);
      color: #5d7793;
    }

    .tone-slate,
    .tone-inactive,
    .tone-admin {
      background: rgba(113, 133, 153, 0.14);
      color: #648099;
    }

    .tone-amber,
    .tone-pending {
      background: rgba(224, 146, 33, 0.14);
      color: #c77d0c;
    }

    .tone-red,
    .tone-dropped {
      background: rgba(201, 69, 69, 0.14);
      color: #c94545;
    }

    .tone-teal,
    .tone-cleared {
      background: rgba(25, 165, 155, 0.14);
      color: #15837b;
    }

    @media (max-width: 1380px) {
      .stats-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .analytics-grid,
      .filter-grid {
        grid-template-columns: 1fr;
        width: 100%;
        margin-left: 0;
        margin-right: 0;
      }
    }

    @media (max-width: 960px) {
      .hero-panel,
      .donut-layout {
        grid-template-columns: 1fr;
      }

      .hero-summary {
        min-height: 0;
      }
    }

    @media (max-width: 720px) {
      .stats-grid {
        grid-template-columns: 1fr;
      }

      .timeline-item {
        grid-template-columns: 1fr;
      }

      .timeline-head,
      .legend-row,
      .panel-head-action {
        align-items: flex-start;
      }

      .legend-row,
      .panel-head-action {
        flex-direction: column;
      }
    }
  `,
})
export class DashboardPage implements AfterViewInit {
  private readonly api = inject(EnrollmentApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);

  @ViewChild('statusChart') private statusChartRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('monthlyTrendChart') private monthlyTrendChartRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('courseChart') private courseChartRef?: ElementRef<HTMLCanvasElement>;

  protected readonly filterForm = this.formBuilder.group({
    search: [''],
  });

  protected stats: DashboardStats | null = null;
  protected error = '';

  private viewReady = false;
  private statusChart: Chart | null = null;
  private monthlyTrendChart: Chart | null = null;
  private courseChart: Chart | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.destroyCharts());

    this.api
      .getDashboardStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => {
          this.error = '';
          this.stats = stats;
          void this.renderCharts();
        },
        error: () => {
          this.error = 'Unable to load dashboard statistics.';
        },
      });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    void this.renderCharts();
  }

  protected openStudentFilters(): void {
    const { search } = this.filterForm.getRawValue();
    const queryParams: Record<string, string> = {};

    if (search?.trim()) {
      queryParams['search'] = search.trim();
    }

    this.router.navigate(['/students'], { queryParams });
  }

  protected summaryCards(dashboard: DashboardStats): DashboardCard[] {
    return [
      {
        label: 'Total Students',
        value: dashboard.summary_cards.total_enrolled_students,
        icon: 'TS',
        tone: 'blue',
        change: dashboard.summary_cards.changes['total_enrolled_students'] ?? 0,
        note: 'Students with active enrollment records.',
      },
      {
        label: 'New Students',
        value: dashboard.summary_cards.new_students,
        icon: 'NW',
        tone: 'blue',
        change: dashboard.summary_cards.changes['new_students'] ?? 0,
        note: 'Recently added new student records.',
      },
      {
        label: 'Old Students',
        value: dashboard.summary_cards.old_students,
        icon: 'OD',
        tone: 'slate',
        change: dashboard.summary_cards.changes['old_students'] ?? 0,
        note: 'Returning student records.',
      },
      {
        label: 'Transferees',
        value: dashboard.summary_cards.transferees,
        icon: 'TR',
        tone: 'teal',
        change: dashboard.summary_cards.changes['transferees'] ?? 0,
        note: 'Students marked as transferees.',
      },
      {
        label: 'Enrolled',
        value: dashboard.summary_cards.active_students,
        icon: 'EN',
        tone: 'green',
        change: dashboard.summary_cards.changes['active_students'] ?? 0,
        note: 'Students currently marked active or enrolled.',
      },
      {
        label: 'Not Enrolled',
        value: dashboard.summary_cards.not_enrolled_students,
        icon: 'NE',
        tone: 'red',
        change: dashboard.summary_cards.changes['not_enrolled_students'] ?? 0,
        note: 'Students without an enrolled record.',
      },
      {
        label: 'Pending Requirements',
        value: dashboard.summary_cards.pending_requirements,
        icon: 'RQ',
        tone: 'amber',
        change: dashboard.summary_cards.changes['pending_requirements'] ?? 0,
        note: 'Students missing documentary requirements.',
      },
      {
        label: 'With Balance',
        value: dashboard.summary_cards.with_balance,
        icon: 'BL',
        tone: 'red',
        change: dashboard.summary_cards.changes['with_balance'] ?? 0,
        note: 'Students with unpaid balances.',
      },
      {
        label: 'Pending Students',
        value: dashboard.summary_cards.pending_students,
        icon: 'PD',
        tone: 'amber',
        change: dashboard.summary_cards.changes['pending_students'] ?? 0,
        note: 'Waiting for approval or next action.',
      },
      {
        label: 'Inactive Students',
        value: dashboard.summary_cards.inactive_students,
        icon: 'IN',
        tone: 'slate',
        change: dashboard.summary_cards.changes['inactive_students'] ?? 0,
        note: 'Students not active this term.',
      },
      {
        label: 'Dropped Students',
        value: dashboard.summary_cards.dropped_students,
        icon: 'DR',
        tone: 'red',
        change: dashboard.summary_cards.changes['dropped_students'] ?? 0,
        note: 'Subjects or records recently dropped.',
      },
      {
        label: 'Cleared Students',
        value: dashboard.summary_cards.cleared_students,
        icon: 'CL',
        tone: 'teal',
        change: dashboard.summary_cards.changes['cleared_students'] ?? 0,
        note: 'Students with no outstanding balance.',
      },
    ];
  }

  protected statusSegments(stats: DashboardStats): StatusSegment[] {
    const total = this.statusTotal(stats);

    return [
      { key: 'enrolled', label: 'Enrolled', value: stats.status_breakdown.enrolled, share: this.ratio(stats.status_breakdown.enrolled, total), color: '#1f6fb2', tone: 'enrolled', icon: 'EN' },
      { key: 'active', label: 'Active', value: stats.status_breakdown.active, share: this.ratio(stats.status_breakdown.active, total), color: '#1d8a5c', tone: 'active', icon: 'AC' },
      { key: 'inactive', label: 'Inactive', value: stats.status_breakdown.inactive, share: this.ratio(stats.status_breakdown.inactive, total), color: '#b9cad8', tone: 'inactive', icon: 'IN' },
      { key: 'pending', label: 'Pending', value: stats.status_breakdown.pending, share: this.ratio(stats.status_breakdown.pending, total), color: '#d79229', tone: 'pending', icon: 'PD' },
      { key: 'dropped', label: 'Dropped', value: stats.status_breakdown.dropped, share: this.ratio(stats.status_breakdown.dropped, total), color: '#c94545', tone: 'dropped', icon: 'DR' },
      { key: 'cleared', label: 'Cleared', value: stats.status_breakdown.cleared, share: this.ratio(stats.status_breakdown.cleared, total), color: '#19a59b', tone: 'cleared', icon: 'CL' },
    ];
  }

  protected ratio(value: number, total: number): number {
    return total > 0 ? (value / total) * 100 : 0;
  }

  protected statusTotal(stats: DashboardStats): number {
    return stats.status_breakdown.enrolled
      + stats.status_breakdown.active
      + stats.status_breakdown.inactive
      + stats.status_breakdown.pending
      + stats.status_breakdown.dropped
      + stats.status_breakdown.cleared;
  }

  protected timelineIcon(type: TimelineItem['type']): string {
    return {
      enrolled: 'EN',
      active: 'AC',
      pending: 'PD',
      dropped: 'DR',
      cleared: 'CL',
      admin: 'AD',
    }[type] ?? 'EV';
  }

  protected timelineLabel(type: TimelineItem['type']): string {
    return {
      enrolled: 'Student registered',
      active: 'Enrolled',
      pending: 'Pending approval',
      dropped: 'Payment updated',
      cleared: 'Cleared',
      admin: 'Record edited',
    }[type] ?? 'Activity';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return {
      1: '1st Year',
      2: '2nd Year',
      3: '3rd Year',
      4: '4th Year',
    }[value ?? 0] ?? 'Not set';
  }

  private async renderCharts(): Promise<void> {
    if (!this.viewReady || !this.stats || !this.statusChartRef || !this.monthlyTrendChartRef || !this.courseChartRef) {
      return;
    }

    const { default: Chart } = await loadChartModule();

    const stats = this.stats;
    const segments = this.statusSegments(stats);
    this.destroyCharts();

    this.statusChart = new Chart(this.statusChartRef.nativeElement, {
      type: 'doughnut',
      data: {
        labels: segments.map((segment) => segment.label),
        datasets: [
          {
            data: segments.map((segment) => segment.value),
            backgroundColor: segments.map((segment) => segment.color),
            borderWidth: 0,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
        },
      },
    });

    this.monthlyTrendChart = new Chart(this.monthlyTrendChartRef.nativeElement, {
      type: 'line',
      data: {
        labels: stats.activity.monthly.map((point) => point.label),
        datasets: [
          {
            label: 'Enrollments',
            data: stats.activity.monthly.map((point) => point.value),
            borderColor: '#1f6fb2',
            backgroundColor: 'rgba(31, 111, 178, 0.18)',
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#12314f',
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
          },
        },
      },
    });

    this.courseChart = new Chart(this.courseChartRef.nativeElement, {
      type: 'bar',
      data: {
        labels: stats.course_breakdown.map((point) => point.label),
        datasets: [
          {
            label: 'Students',
            data: stats.course_breakdown.map((point) => point.value),
            backgroundColor: ['#1f6fb2', '#4ea6df', '#7fd0f5', '#19a59b', '#d79229', '#648099'],
            borderRadius: 12,
            maxBarThickness: 48,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
          },
        },
      },
    });
  }

  private destroyCharts(): void {
    this.statusChart?.destroy();
    this.monthlyTrendChart?.destroy();
    this.courseChart?.destroy();
    this.statusChart = null;
    this.monthlyTrendChart = null;
    this.courseChart = null;
  }
}
