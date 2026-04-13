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
          <h2>Connected module reports</h2>
        </div>
        <button class="print-button" type="button" (click)="printReports()">Printable PDF View</button>
      </div>

      <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

      <div class="stats-grid" *ngIf="reports">
        <article class="stat-card" *ngFor="let item of statusSummary">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </article>
      </div>

      <div class="report-grid" *ngIf="reports">
        <div class="panel">
          <h3>Students</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Year</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let student of reports.students">
                  <td>{{ student.full_name }}</td>
                  <td>{{ student.student_number }}</td>
                  <td>{{ student.course?.course_name || 'Unassigned' }}</td>
                  <td>{{ yearLevelLabel(student.year_level) }}</td>
                  <td>{{ student.student_type }}</td>
                  <td>{{ student.status }}</td>
                  <td>{{ student.outstanding_balance }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h3>Billing & Requirements</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Balance</th>
                  <th>Pending Requirements</th>
                  <th>Documents</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let student of reports.students">
                  <td>{{ student.full_name }}</td>
                  <td>{{ student.student_number }}</td>
                  <td>{{ student.course?.course_name || 'Unassigned' }}</td>
                  <td>{{ student.outstanding_balance }}</td>
                  <td>{{ student.pending_requirements_count }}</td>
                  <td>{{ student.documents_complete ? 'Complete' : 'Incomplete' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h3>Enrollments</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Status</th>
                  <th>Total Units</th>
                  <th>Term</th>
                  <th>Finalized</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let enrollment of reports.latest_enrollments">
                  <td>{{ enrollment.student?.full_name }}</td>
                  <td>{{ enrollment.student?.student_number }}</td>
                  <td>{{ enrollment.course?.course_name }}</td>
                  <td>{{ enrollment.status }}</td>
                  <td>{{ enrollment.total_units ?? 0 }}</td>
                  <td>{{ enrollment.semester }} / {{ enrollment.school_year }}</td>
                  <td>{{ enrollment.finalized_at ? 'Yes' : 'No' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h3>Courses</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let course of reports.courses">
                  <td>{{ course.student?.student_number || 'Not linked' }}</td>
                  <td>{{ course.student?.full_name || 'Not linked' }}</td>
                  <td>{{ course.course_name }}</td>
                  <td>{{ course.description || 'No description' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h3>Subjects</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Subject Code</th>
                  <th>Subject Name</th>
                  <th>Course</th>
                  <th>Units</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let subject of reports.subjects">
                  <td>{{ subject.student?.student_number || 'Not linked' }}</td>
                  <td>{{ subject.subject_code }}</td>
                  <td>{{ subject.subject_name }}</td>
                  <td>{{ subject.course?.course_name || 'Unassigned' }}</td>
                  <td>{{ subject.units }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel full-span">
          <h3>Sections and Rooms</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Section</th>
                  <th>Subject</th>
                  <th>Room</th>
                  <th>Capacity</th>
                  <th>Term</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let section of reports.sections">
                  <td>{{ section.student?.student_number || 'Not linked' }}</td>
                  <td>{{ section.section_code }}</td>
                  <td>{{ section.subject?.subject_name || 'No subject' }}</td>
                  <td>{{ section.room || section.schedules?.[0]?.room || 'Not assigned' }}</td>
                  <td>{{ section.capacity }}</td>
                  <td>{{ section.semester }} / {{ section.school_year }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel full-span">
          <h3>Subject Assignments</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Term</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Section</th>
                  <th>Room</th>
                </tr>
              </thead>
              <tbody>
                <ng-container *ngFor="let enrollment of reports.subject_assignments">
                  <tr *ngFor="let item of enrollment.enrollment_subjects || []">
                    <td>{{ enrollment.student?.full_name }}</td>
                    <td>{{ enrollment.student?.student_number }}</td>
                    <td>{{ enrollment.course?.course_name }}</td>
                    <td>{{ enrollment.semester }} / {{ enrollment.school_year }}</td>
                    <td>{{ item.subject?.subject_code }} - {{ item.subject?.subject_name }}</td>
                    <td>{{ item.status }}</td>
                    <td>{{ item.section?.section_code || 'Not set' }}</td>
                    <td>{{ item.section?.room || item.section?.schedules?.[0]?.room || 'Not set' }}</td>
                  </tr>
                </ng-container>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel full-span">
          <h3>Credited Subjects</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Subject</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of reports.credited_subjects">
                  <td>{{ item.student?.full_name }}</td>
                  <td>{{ item.student?.student_number }}</td>
                  <td>{{ item.student?.course?.course_name || 'Not linked' }}</td>
                  <td>{{ item.subject?.subject_code }} - {{ item.subject?.subject_name }}</td>
                  <td>{{ item.status }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel full-span">
          <h3>Registrar Forwarding & Confirmation</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Term</th>
                  <th>Enrollment Status</th>
                  <th>Review Status</th>
                  <th>Total Units</th>
                  <th>Transferred</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let record of reports.registrar_records">
                  <td>{{ record.full_name }}</td>
                  <td>{{ record.student_number }}</td>
                  <td>{{ record.course?.course_name || 'Unassigned' }}</td>
                  <td>{{ record.semester }} / {{ record.school_year }}</td>
                  <td>{{ record.status }}</td>
                  <td>{{ record.review_status }}</td>
                  <td>{{ record.total_units }}</td>
                  <td>{{ record.transferred_at ? 'Sent' : 'Not sent' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .page-section { display: grid; gap: 1.5rem; }
    .section-heading h2 { margin: 0.35rem 0 0; font-size: 1.85rem; }
    .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .section-kicker { margin: 0; color: #4a6f95; text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.82rem; }
    .stats-grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
    .stat-card, .panel { padding: 1.4rem; border-radius: 24px; border: 1px solid rgba(18,49,79,0.08); background: linear-gradient(180deg, #ffffff, #f7fbff); }
    .stat-card span { display: block; color: #5b7794; margin-bottom: 0.5rem; text-transform: capitalize; }
    .stat-card strong { font-size: 1.9rem; }
    .print-button { padding: 0.85rem 1rem; border: 0; border-radius: 14px; background: #12314f; color: #fff; font-weight: 700; }
    .report-grid { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .full-span { grid-column: 1 / -1; }
    .table-wrap { overflow-x: auto; margin-top: 1rem; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.8rem 0.65rem; border-bottom: 1px solid #e3ecf5; text-align: left; vertical-align: top; }
    th { color: #55728f; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.05em; }
    .feedback.error { color: #9f2436; background: #ffe8ec; padding: 0.9rem 1rem; border-radius: 14px; margin: 0; }
    @media (max-width: 900px) { .report-grid { grid-template-columns: 1fr; } }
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
    window.print();
  }

  protected yearLevelLabel(value?: number | null): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }
}
