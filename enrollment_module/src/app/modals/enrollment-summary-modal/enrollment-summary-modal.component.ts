import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

import { RegistrarRecord, Student, StudentProfile, SubjectPlanItem } from '../../core/models';
import { ModalShellComponent } from '../shared/modal-shell.component';

@Component({
  selector: 'app-enrollment-summary-modal',
  standalone: true,
  imports: [CommonModule, ModalShellComponent],
  template: `
    <app-modal-shell
      kicker="Enrollment Summary"
      title="Enrollment Summary"
      [subtitle]="student ? student.full_name + ' • ' + student.student_number : 'Summary workflow'"
      size="xl"
      (close)="close.emit()"
    >
      <p class="msg ok" *ngIf="success">{{ success }}</p>
      <p class="msg err" *ngIf="error">{{ error }}</p>

      <div class="loading-card" *ngIf="loading">
        <div class="spinner"></div>
        <p>{{ loadingMessage || 'Loading enrollment summary...' }}</p>
      </div>

      <ng-container *ngIf="!loading && student && profile">
        <section class="student-card">
          <div class="avatar">{{ initials(profile.name) }}</div>
          <div class="student-copy">
            <h3>{{ profile.name }}</h3>
            <p>{{ profile.student_number }} • {{ profile.course?.name || 'Unassigned course' }}</p>
            <p>{{ displayStudentType(profile.student_type) }} • {{ yearLevelLabel(profile.year_level) }}</p>
          </div>
          <div class="status-pills">
            <span class="pill">{{ enrollmentStatus }}</span>
            <span class="pill muted">Registrar: {{ registrarStatus }}</span>
          </div>
        </section>

        <section class="info-grid">
          <article>
            <span>Total Units</span>
            <strong>{{ totalUnits }}</strong>
          </article>
          <article>
            <span>Selected Subjects</span>
            <strong>{{ selectedCount }}</strong>
          </article>
          <article>
            <span>Credited</span>
            <strong>{{ creditedCount }}</strong>
          </article>
          <article>
            <span>Dropped</span>
            <strong>{{ droppedCount }}</strong>
          </article>
          <article>
            <span>Passed</span>
            <strong>{{ profile.academic_summary.completed_count }}</strong>
          </article>
          <article>
            <span>INC</span>
            <strong>{{ profile.academic_summary.inc_count }}</strong>
          </article>
          <article>
            <span>Failed</span>
            <strong>{{ profile.academic_summary.failed_count }}</strong>
          </article>
          <article>
            <span>Contact</span>
            <strong>{{ profile.basic_info.contact_number || 'N/A' }}</strong>
          </article>
        </section>

        <section class="record-grid">
          <article class="record-card">
            <h4>Academic Records</h4>
            <ul>
              <li>Passed: {{ profile.academic_summary.completed_count }}</li>
              <li>Failed: {{ profile.academic_summary.failed_count }}</li>
              <li>INC: {{ profile.academic_summary.inc_count }}</li>
            </ul>
          </article>
          <article class="record-card">
            <h4>Student Information</h4>
            <ul>
              <li>Email: {{ profile.email || 'N/A' }}</li>
              <li>Address: {{ profile.basic_info.address || 'N/A' }}</li>
              <li>Type: {{ displayStudentType(profile.student_type) }}</li>
            </ul>
          </article>
        </section>

        <div class="table-wrap">
          <table class="subject-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject</th>
                <th>Units</th>
                <th>Section</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of subjectPlan; trackBy: trackSubject">
                <td>{{ item.subject_code }}</td>
                <td>{{ item.subject_name }}</td>
                <td>{{ item.units }}</td>
                <td>{{ sectionLabel(item) }}</td>
                <td><span class="pill">{{ statusLabel(item.status) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </ng-container>

      <div modal-actions>
        <button class="ghost" type="button" (click)="close.emit()">Close</button>
      </div>
    </app-modal-shell>
  `,
  styles: `
    .student-card, .info-grid article, .record-card { border-radius:24px; border:1px solid rgba(18,49,79,.08); background:#f7fbff; }
    .student-card { display:grid; grid-template-columns:auto 1fr auto; gap:1rem; align-items:center; padding:1rem 1.1rem; }
    .avatar { width:58px; height:58px; border-radius:18px; display:grid; place-items:center; background:linear-gradient(135deg,#2f6eff,#1eb7ff); color:#fff; font-weight:800; }
    .student-copy h3 { margin:0 0 .35rem; color:#12314f; }
    .student-copy p { margin:.2rem 0; color:#5d7793; }
    .status-pills { display:flex; gap:.65rem; flex-wrap:wrap; justify-content:flex-end; }
    .pill { display:inline-flex; align-items:center; padding:.45rem .8rem; border-radius:999px; background:#e8f0f8; color:#12314f; font-weight:700; }
    .pill.muted { background:#eef2f6; color:#50667c; }
    .info-grid, .record-grid { display:grid; gap:1rem; }
    .info-grid { grid-template-columns:repeat(4, minmax(0,1fr)); }
    .record-grid { grid-template-columns:repeat(2, minmax(0,1fr)); }
    .info-grid article, .record-card { padding:1rem; }
    .info-grid span { display:block; color:#537694; margin-bottom:.25rem; }
    .info-grid strong { color:#12314f; font-size:1.35rem; }
    .record-card h4 { margin:0 0 .6rem; color:#12314f; }
    .record-card ul { margin:0; padding-left:1.1rem; color:#5d7793; }
    .subject-table { width:100%; border-collapse:collapse; }
    .subject-table th, .subject-table td { padding:.85rem .75rem; border-bottom:1px solid rgba(18,49,79,.08); text-align:left; vertical-align:top; }
    .table-wrap { overflow:auto; }
    .msg { margin:0; padding:.95rem 1rem; border-radius:16px; font-weight:600; }
    .ok { background:#dff3e8; color:#116149; }
    .err { background:#ffe8ec; color:#9f2436; }
    .loading-card { display:grid; place-items:center; gap:.75rem; min-height:220px; color:#5d7793; }
    .spinner { width:42px; height:42px; border-radius:50%; border:4px solid #dbe8f7; border-top-color:#2b6eff; animation:spin .8s linear infinite; }
    .ghost { border:0; border-radius:14px; padding:.85rem 1rem; font-weight:700; cursor:pointer; background:#e8f0f8; color:#12314f; }
    @keyframes spin { to { transform:rotate(360deg); } }
    @media (max-width: 1080px) { .info-grid { grid-template-columns:1fr 1fr; } .student-card { grid-template-columns:1fr; } .status-pills { justify-content:flex-start; } }
    @media (max-width: 720px) { .info-grid, .record-grid { grid-template-columns:1fr; } }
  `,
})
export class EnrollmentSummaryModalComponent {
  @Input() student: Student | null = null;
  @Input() profile: StudentProfile | null = null;
  @Input() subjectPlan: SubjectPlanItem[] = [];
  @Input() loading = false;
  @Input() loadingMessage = '';
  @Input() locked = false;
  @Input() error = '';
  @Input() success = '';
  @Input() totalUnits = 0;
  @Input() selectedCount = 0;
  @Input() droppedCount = 0;
  @Input() creditedCount = 0;
  @Input() enrollmentStatus = 'Not Saved';
  @Input() registrarStatus = 'not sent';
  @Input() canSendRegistrar = false;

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

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected sectionLabel(item: SubjectPlanItem): string {
    const section = item.available_sections.find((entry) => entry.id === item.section_id);
    return section ? `${section.section_code}${section.room ? ' • ' + section.room : ''}` : 'Not assigned';
  }

  protected statusLabel(status: SubjectPlanItem['status']): string {
    return ({
      credited: 'Credited',
      selected: 'Enrolled',
      dropped: 'Dropped',
      not_credited: 'Not Credited',
    } as const)[status];
  }

  protected trackSubject = (_: number, item: SubjectPlanItem): number => item.id;
}
