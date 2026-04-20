import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { ReportsOverview } from '../../core/models';

@Component({
  selector: 'app-reports-page',
  imports: [CommonModule],
  template: `
    <section class="page-section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">Reports</p>
          <h2>Evaluation and enrollment monitoring</h2>
        </div>
        <button class="print-button" type="button" (click)="printReports()">Printable View</button>
      </div>

      <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

      <div class="stats-grid" *ngIf="reports">
        <article class="stat-card" *ngFor="let item of statusSummary">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </article>
      </div>

      <div class="report-grid" *ngIf="reports as report">
        <div class="panel">
          <h3>Student Evaluation Report</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Type</th>
                  <th>Year</th>
                  <th>Units</th>
                  <th>Evaluated</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of report.student_evaluation_report">
                  <td>{{ item.student_name }}</td>
                  <td>{{ item.student_id }}</td>
                  <td>{{ item.course || 'Unassigned' }}</td>
                  <td>{{ item.student_type }}</td>
                  <td>{{ yearLevelLabel(item.year_level) }}</td>
                  <td>{{ item.units }}</td>
                  <td>{{ item.evaluated ? 'Yes' : 'No' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h3>Evaluation Report</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Eligible</th>
                  <th>Failed</th>
                  <th>INC</th>
                  <th>Credited</th>
                  <th>Total Evaluated</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of report.evaluation_report">
                  <td>{{ item.student_name }}</td>
                  <td>{{ item.course || 'Unassigned' }}</td>
                  <td>{{ item.eligible_subjects }}</td>
                  <td>{{ item.failed_subjects }}</td>
                  <td>{{ item.inc_subjects }}</td>
                  <td>{{ item.credited_subjects }}</td>
                  <td>{{ item.total_subjects_evaluated }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel full-span">
          <h3>Enrollment Report</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Enrollment ID</th>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Total Units</th>
                  <th>Date Enrolled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of report.enrollment_report">
                  <td>{{ item.enrollment_id }}</td>
                  <td>{{ item.student_name }}</td>
                  <td>{{ item.student_id }}</td>
                  <td>{{ item.course || 'Unassigned' }}</td>
                  <td>{{ item.total_units }}</td>
                  <td>{{ item.date_enrolled || 'Not set' }}</td>
                  <td>{{ item.status }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .page-section { display:grid; gap:1.5rem; }
    .section-heading { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
    .section-heading h2 { margin:.35rem 0 0; font-size:1.85rem; }
    .section-kicker { margin:0; color:#4a6f95; text-transform:uppercase; letter-spacing:.08em; font-size:.82rem; }
    .stats-grid { display:grid; gap:1rem; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); }
    .stat-card, .panel {
      padding:1.4rem;
      border-radius:24px;
      border:1px solid rgba(18,49,79,.08);
      background:linear-gradient(180deg, #ffffff, #f7fbff);
    }
    .stat-card span { display:block; color:#5b7794; margin-bottom:.5rem; text-transform:capitalize; }
    .stat-card strong { font-size:1.9rem; }
    .print-button { padding:.85rem 1rem; border:0; border-radius:14px; background:#12314f; color:#fff; font-weight:700; }
    .report-grid { display:grid; gap:1rem; grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .full-span { grid-column:1 / -1; }
    .table-wrap { overflow-x:auto; margin-top:1rem; }
    table { width:100%; border-collapse:collapse; }
    th, td { padding:.8rem .65rem; border-bottom:1px solid #e3ecf5; text-align:left; vertical-align:top; }
    th { color:#55728f; font-size:.82rem; text-transform:uppercase; letter-spacing:.05em; }
    .feedback.error { color:#9f2436; background:#ffe8ec; padding:.9rem 1rem; border-radius:14px; margin:0; }
    @media (max-width: 900px) { .report-grid { grid-template-columns:1fr; } }
    @media print {
      .section-heading .print-button { display:none !important; }
      .page-section { gap: 1rem; }
      .panel, .stat-card {
        border: 1px solid #d8e4ee;
        box-shadow: none;
        background: #fff;
        break-inside: avoid;
      }
      .table-wrap { overflow: visible; }
      table { font-size: 11px; }
      th, td { padding: .45rem .35rem; }
    }
  `,
})
export class ReportsPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected reports: ReportsOverview | null = null;
  protected statusSummary: Array<{ label: string; value: number }> = [];
  protected errorMessage = '';

  constructor() {
    this.api
      .getReportsOverview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reports) => {
          this.reports = reports;
          this.statusSummary = Object.entries(reports.student_status_summary).map(([label, value]) => ({
            label,
            value,
          }));
        },
        error: () => {
          this.errorMessage = 'Unable to load report data.';
        },
      });
  }

  protected printReports(): void {
    document.body.classList.add('printing-reports');

    const cleanup = () => {
      document.body.classList.remove('printing-reports');
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();

    window.setTimeout(() => {
      if (document.body.classList.contains('printing-reports')) {
        cleanup();
      }
    }, 1000);
  }

  protected yearLevelLabel(value?: number | null): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }
}
