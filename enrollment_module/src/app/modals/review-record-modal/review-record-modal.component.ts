import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

import { StudentAcademicRecord, StudentProfile } from '../../core/models';
import { ModalShellComponent } from '../shared/modal-shell.component';

@Component({
  selector: 'app-review-record-modal',
  standalone: true,
  imports: [CommonModule, ModalShellComponent],
  template: `
    <app-modal-shell
      kicker="Student Record"
      title="Review Student Record"
      [subtitle]="profile ? profile.student_number : 'Loading student information...'"
      (close)="close.emit()"
    >
      <p class="feedback error" *ngIf="error">{{ error }}</p>

      <div class="loading-card" *ngIf="loading">
        <div class="spinner"></div>
        <p>Loading the student profile...</p>
      </div>

      <ng-container *ngIf="!loading && profile as current">
        <section class="hero">
          <div class="avatar">{{ initials(current.name) }}</div>
          <div>
            <h3>{{ current.name }}</h3>
            <p>{{ current.course?.name || 'Unassigned course' }} • {{ yearLabel(current.year_level) }}</p>
          </div>
        </section>

        <section class="info-grid">
          <article>
            <span>Student Type</span>
            <strong>{{ displayStudentType(current.student_type) }}</strong>
          </article>
          <article>
            <span>Email</span>
            <strong>{{ current.email || 'N/A' }}</strong>
          </article>
          <article>
            <span>Contact Number</span>
            <strong>{{ current.basic_info.contact_number || 'N/A' }}</strong>
          </article>
          <article>
            <span>Address</span>
            <strong>{{ current.basic_info.address || 'N/A' }}</strong>
          </article>
        </section>

        <section class="summary-grid">
          <article>
            <span>Obtained Subjects</span>
            <strong>{{ obtainedSubjects(current) }}</strong>
          </article>
          <article>
            <span>Obtained Units</span>
            <strong>{{ obtainedUnits(current) }}</strong>
          </article>
          <article>
            <span>Completed Subjects</span>
            <strong>{{ current.academic_summary.completed_count }}</strong>
          </article>
          <article>
            <span>Failed Subjects</span>
            <strong>{{ current.academic_summary.failed_count }}</strong>
          </article>
          <article>
            <span>INC Subjects</span>
            <strong>{{ current.academic_summary.inc_count }}</strong>
          </article>
          <article>
            <span>Dropped Subjects</span>
            <strong>{{ current.academic_summary.dropped_count }}</strong>
          </article>
        </section>

        <section class="record-grid">
          <article class="record-card">
            <div class="section-head">
              <h4>Completed</h4>
              <span>{{ current.academic_records.completed_subjects.length }}</span>
            </div>
            <div class="table-wrap" *ngIf="current.academic_records.completed_subjects.length; else noCompleted">
              <table>
                <tbody>
                  <tr *ngFor="let item of current.academic_records.completed_subjects; trackBy: trackRecord">
                    <td>{{ item.subject_code || 'N/A' }}</td>
                    <td>{{ item.subject_name || 'Untitled subject' }}</td>
                    <td>{{ item.grade || 'Passed' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #noCompleted><p class="empty-copy">No completed subject records yet.</p></ng-template>
          </article>

          <article class="record-card">
            <div class="section-head">
              <h4>Failed</h4>
              <span>{{ current.academic_records.failed_subjects.length }}</span>
            </div>
            <div class="table-wrap" *ngIf="current.academic_records.failed_subjects.length; else noFailed">
              <table>
                <tbody>
                  <tr *ngFor="let item of current.academic_records.failed_subjects; trackBy: trackRecord">
                    <td>{{ item.subject_code || 'N/A' }}</td>
                    <td>{{ item.subject_name || 'Untitled subject' }}</td>
                    <td>{{ item.grade || 'Failed' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #noFailed><p class="empty-copy">No failed subjects recorded.</p></ng-template>
          </article>

          <article class="record-card">
            <div class="section-head">
              <h4>Incomplete</h4>
              <span>{{ current.academic_records.inc_subjects.length }}</span>
            </div>
            <div class="table-wrap" *ngIf="current.academic_records.inc_subjects.length; else noInc">
              <table>
                <tbody>
                  <tr *ngFor="let item of current.academic_records.inc_subjects; trackBy: trackRecord">
                    <td>{{ item.subject_code || 'N/A' }}</td>
                    <td>{{ item.subject_name || 'Untitled subject' }}</td>
                    <td>{{ item.grade || 'INC' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ng-template #noInc><p class="empty-copy">No INC subjects recorded.</p></ng-template>
          </article>
        </section>
      </ng-container>

      <div modal-actions>
        <button type="button" class="secondary-button" (click)="close.emit()">Close</button>
      </div>
    </app-modal-shell>
  `,
  styles: `
    .feedback {
      margin: 0;
      padding: 1rem 1.1rem;
      border-radius: 18px;
      font-weight: 700;
    }

    .feedback.error {
      background: #ffe7ec;
      color: #b3344b;
    }

    .loading-card,
    .hero,
    .record-card,
    .info-grid article,
    .summary-grid article {
      border: 1px solid rgba(26, 67, 110, 0.1);
      border-radius: 24px;
      background: #f8fbff;
    }

    .loading-card {
      display: grid;
      place-items: center;
      gap: 0.75rem;
      min-height: 220px;
      color: #5f7895;
    }

    .spinner {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 4px solid #dbe8f7;
      border-top-color: #2b6eff;
      animation: spin 0.8s linear infinite;
    }

    .hero {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1.15rem;
    }

    .hero h3,
    .section-head h4 {
      margin: 0;
      color: #12314f;
    }

    .hero p {
      margin: 0.35rem 0 0;
      color: #5f7895;
    }

    .avatar {
      width: 64px;
      height: 64px;
      border-radius: 22px;
      display: grid;
      place-items: center;
      background: linear-gradient(135deg, #2f6eff, #1eb7ff);
      color: #fff;
      font-weight: 800;
      font-size: 1.1rem;
    }

    .info-grid,
    .summary-grid,
    .record-grid {
      display: grid;
      gap: 1rem;
    }

    .info-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .summary-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .record-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .info-grid article,
    .summary-grid article {
      display: grid;
      gap: 0.35rem;
      padding: 1rem;
    }

    .info-grid span,
    .summary-grid span {
      color: #7c91aa;
      font-size: 0.86rem;
    }

    .info-grid strong,
    .summary-grid strong {
      color: #12314f;
    }

    .summary-grid strong {
      font-size: 1.55rem;
    }

    .record-card {
      padding: 1rem;
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.85rem;
    }

    .section-head span {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 38px;
      height: 38px;
      border-radius: 999px;
      background: #e8f1fb;
      color: #29548d;
      font-weight: 800;
    }

    .table-wrap {
      overflow: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    td {
      padding: 0.8rem 0.45rem;
      border-bottom: 1px solid #e5eef7;
      color: #36506b;
      vertical-align: top;
    }

    .empty-copy {
      margin: 0;
      color: #6b829c;
    }

    .secondary-button {
      border: 1px solid #cfe0ff;
      border-radius: 16px;
      padding: 0.9rem 1.05rem;
      background: #fff;
      color: #2454c5;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 900px) {
      .record-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 720px) {
      .info-grid,
      .summary-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ReviewRecordModalComponent {
  @Input() profile: StudentProfile | null = null;
  @Input() loading = false;
  @Input() error = '';

  @Output() readonly close = new EventEmitter<void>();

  protected initials(name: string): string {
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  protected displayStudentType(type: StudentProfile['student_type']): string {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  protected yearLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected obtainedSubjects(profile: StudentProfile): number {
    return profile.academic_records.completed_subjects.length;
  }

  protected obtainedUnits(profile: StudentProfile): number {
    return profile.academic_records.completed_subjects.reduce((sum, record) => sum + Number(record.units ?? 0), 0);
  }

  protected trackRecord = (_: number, record: StudentAcademicRecord): number => record.subject_id;
}
