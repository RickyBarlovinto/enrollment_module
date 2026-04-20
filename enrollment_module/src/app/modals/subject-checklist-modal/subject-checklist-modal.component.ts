import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

import { Course, EnrollmentUnitsResponse, EnrollmentValidationResponse, Student, SubjectPlanItem } from '../../core/models';
import { ModalShellComponent } from '../shared/modal-shell.component';

@Component({
  selector: 'app-subject-checklist-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ModalShellComponent],
  template: `
    <app-modal-shell
      kicker="Subject Evaluation"
      title="Subject Checklist"
      [subtitle]="student ? student.full_name + ' • ' + student.student_number : 'Checklist workflow'"
      size="xl"
      (close)="close.emit()"
    >
      <p class="msg ok" *ngIf="success">{{ success }}</p>
      <p class="msg err" *ngIf="error">{{ error }}</p>

      <div class="loading-card" *ngIf="loading">
        <div class="spinner"></div>
        <p>{{ loadingMessage || 'Loading subject checklist...' }}</p>
      </div>

      <ng-container *ngIf="!loading && student">
        <section class="summary-banner">
          <span><strong>Student:</strong> {{ student.full_name }}</span>
          <span><strong>ID:</strong> {{ student.student_number }}</span>
          <span><strong>Course:</strong> {{ courseName(student) }}</span>
          <span><strong>Year Level:</strong> {{ yearLevelLabel(student.year_level) }}</span>
        </section>

        <form class="filter-grid" [formGroup]="reviewForm">
          <label>
            <span>Course</span>
            <select formControlName="course_id" (change)="reload.emit()" [disabled]="loading">
              <option [ngValue]="null">Select course</option>
              <option *ngFor="let course of courses" [ngValue]="course.id">{{ course.course_name }}</option>
            </select>
          </label>
          <label>
            <span>Year Level</span>
            <select formControlName="year_level" (change)="reload.emit()" [disabled]="loading">
              <option [ngValue]="1">1st Year</option>
              <option [ngValue]="2">2nd Year</option>
              <option [ngValue]="3">3rd Year</option>
              <option [ngValue]="4">4th Year</option>
            </select>
          </label>
          <label>
            <span>Semester</span>
            <select formControlName="semester" (change)="reload.emit()" [disabled]="loading">
              <option value="First Semester">1st Sem</option>
              <option value="Second Semester">2nd Sem</option>
              <option value="Summer">Summer</option>
            </select>
          </label>
          <label>
            <span>School Year</span>
            <input formControlName="school_year" type="text" (change)="reload.emit()" [disabled]="loading" />
          </label>
        </form>

        <section class="action-grid">
          <button class="ghost add-button" type="button" (click)="selectAll.emit()" [disabled]="loading || locked || !subjectPlan.length">Add Available Subjects</button>
          <button class="ghost danger-button" type="button" (click)="dropAll.emit()" [disabled]="loading || locked || !subjectPlan.length">Drop All Selected</button>
          <button class="ghost save-button" type="button" (click)="save.emit()" [disabled]="loading || locked || !subjectPlan.length">Save Changes</button>
        </section>

        <section class="validation-grid" *ngIf="subjectPlan.length">
          <article>
            <span>Prerequisites</span>
            <strong [class.err-text]="validationSummary && !validationSummary.valid">
              {{ validationSummary?.valid ? 'Passed' : 'Needs review' }}
            </strong>
            <small>{{ validationSummaryMessage() }}</small>
          </article>
          <article>
            <span>Total Units</span>
            <strong [class.err-text]="unitSummary && !unitSummary.valid">
              {{ unitSummary?.total_units ?? totalUnits }}
            </strong>
            <small>{{ unitSummaryMessage() }}</small>
          </article>
        </section>

        <div class="table-wrap" *ngIf="subjectPlan.length; else emptyState">
          <table class="subject-table">
            <thead>
              <tr>
                <th>Select</th>
                <th>Course Code</th>
                <th>Course Title</th>
                <th>Section</th>
                <th>Credits</th>
                <th>Status</th>
                <th>Term</th>
                <th>Validity</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of subjectPlan; trackBy: trackSubject">
                <td>
                  <input
                    type="checkbox"
                    [checked]="item.checked"
                    [disabled]="loading || locked || item.status === 'credited' || item.can_enroll === false"
                    (change)="toggleSubject.emit({ item, checked: $any($event.target).checked })"
                  />
                </td>
                <td>{{ item.subject_code }}</td>
                <td>{{ item.subject_name }}</td>
                <td>
                  <select
                    [value]="item.section_id ?? ''"
                    [disabled]="loading || locked || item.status !== 'selected'"
                    (change)="setSection.emit({ item, value: $any($event.target).value })"
                  >
                    <option value="">Select section</option>
                    <option *ngFor="let section of item.available_sections" [value]="section.id">
                      {{ section.section_code }}{{ section.room ? ' • ' + section.room : '' }}
                    </option>
                  </select>
                </td>
                <td>{{ item.units }}</td>
                <td>
                  <select
                    [value]="item.status"
                    [disabled]="loading || locked"
                    (change)="setStatus.emit({ item, status: $any($event.target).value })"
                  >
                    <option value="credited">Credited</option>
                    <option value="selected">Enrolled</option>
                    <option value="not_credited">Not Credited</option>
                    <option value="dropped">Dropped</option>
                  </select>
                </td>
                <td>
                  <select
                    [value]="item.term ?? ''"
                    [disabled]="loading || locked || item.status !== 'selected'"
                    (change)="setTerm.emit({ item, value: $any($event.target).value })"
                  >
                    <option value="">Select term</option>
                    <option value="1st Term">1st Term</option>
                    <option value="2nd Term">2nd Term</option>
                  </select>
                </td>
                <td>
                  <span class="row-status" [class.invalid-pill]="item.can_enroll === false">{{ validityLabel(item) }}</span>
                  <p class="table-note" *ngIf="item.missing_prerequisites?.length">
                    Missing: {{ prerequisiteCodes(item) }}
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ng-template #emptyState>
          <section class="empty-card">
            <h3>No subjects are available for the selected filters yet.</h3>
          </section>
        </ng-template>
      </ng-container>

      <div modal-actions>
        <button class="ghost" type="button" (click)="close.emit()">Close</button>
      </div>
    </app-modal-shell>
  `,
  styles: `
    .summary-banner { display:flex; gap:1rem; flex-wrap:wrap; align-items:center; }
    .action-grid { display:flex; gap:.85rem; flex-wrap:wrap; align-items:center; margin-top:1rem; }
    .summary-banner { padding:1rem 1.1rem; border-radius:18px; background:rgba(233,244,250,.72); justify-content:flex-start; }
    .summary-banner span { color:#35506d; }
    .filter-grid { display:grid; gap:1rem; grid-template-columns:repeat(4, minmax(0,1fr)); }
    label { display:grid; gap:.45rem; color:#35506d; }
    input, select, button { font:inherit; }
    input, select { width:100%; padding:.9rem 1rem; border-radius:14px; border:1px solid #c9d8e8; background:#fff; }
    button { border:0; border-radius:14px; padding:.85rem 1rem; font-weight:700; cursor:pointer; margin:0; }
    .ghost { background:#e8f0f8; color:#12314f; }
    .add-button { background:#1f8a56; color:#fff; }
    .danger-button { background:#c63d3d; color:#fff; }
    .save-button { background:#2368b5; color:#fff; }
    .validation-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px,1fr)); gap:1rem; }
    .validation-grid article { padding:1rem; border-radius:18px; background:rgba(233,244,250,.72); display:grid; gap:.35rem; }
    .validation-grid span, .validation-grid small { color:#537694; }
    .validation-grid strong { font-size:1.35rem; color:#12314f; }
    .subject-table { width:100%; border-collapse:collapse; }
    .subject-table th, .subject-table td { padding:.85rem .75rem; border-bottom:1px solid rgba(18,49,79,.08); text-align:left; vertical-align:top; }
    .table-wrap { overflow:auto; }
    .table-note { margin:.35rem 0 0; color:#9f2436; font-size:.84rem; }
    .row-status { display:inline-flex; align-items:center; padding:.4rem .75rem; border-radius:999px; background:#e8f0f8; color:#12314f; font-weight:700; }
    .invalid-pill { background:#ffe8ec; color:#9f2436; }
    .err-text { color:#9f2436 !important; }
    .msg { margin:0; padding:.95rem 1rem; border-radius:16px; font-weight:600; }
    .ok { background:#dff3e8; color:#116149; }
    .err { background:#ffe8ec; color:#9f2436; }
    .loading-card, .empty-card { text-align:center; color:#5d7793; padding:2rem; }
    .loading-card { display:grid; place-items:center; gap:.75rem; min-height:220px; }
    .spinner { width:42px; height:42px; border-radius:50%; border:4px solid #dbe8f7; border-top-color:#2b6eff; animation:spin .8s linear infinite; }
    @keyframes spin { to { transform:rotate(360deg); } }
    @media (max-width: 1080px) { .filter-grid { grid-template-columns:1fr 1fr; } }
    @media (max-width: 720px) { .filter-grid { grid-template-columns:1fr; } }
  `,
})
export class SubjectChecklistModalComponent {
  @Input() student: Student | null = null;
  @Input() courses: Course[] = [];
  @Input({ required: true }) reviewForm!: FormGroup;
  @Input() subjectPlan: SubjectPlanItem[] = [];
  @Input() locked = false;
  @Input() loading = false;
  @Input() loadingMessage = '';
  @Input() error = '';
  @Input() success = '';
  @Input() totalUnits = 0;
  @Input() validationSummary: EnrollmentValidationResponse | null = null;
  @Input() unitSummary: EnrollmentUnitsResponse | null = null;

  @Output() readonly close = new EventEmitter<void>();
  @Output() readonly reload = new EventEmitter<void>();
  @Output() readonly selectAll = new EventEmitter<void>();
  @Output() readonly dropAll = new EventEmitter<void>();
  @Output() readonly save = new EventEmitter<void>();
  @Output() readonly toggleSubject = new EventEmitter<{ item: SubjectPlanItem; checked: boolean }>();
  @Output() readonly setStatus = new EventEmitter<{ item: SubjectPlanItem; status: SubjectPlanItem['status'] }>();
  @Output() readonly setSection = new EventEmitter<{ item: SubjectPlanItem; value: string }>();
  @Output() readonly setTerm = new EventEmitter<{ item: SubjectPlanItem; value: string }>();

  protected courseName(student: Student): string {
    return this.courses.find((course) => course.id === student.course_id)?.course_name ?? 'Unassigned';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected prerequisiteCodes(item: SubjectPlanItem): string {
    return item.missing_prerequisites?.map((prerequisite) => prerequisite.subject_code).join(', ') ?? '';
  }

  protected validityLabel(item: SubjectPlanItem): string {
    if (item.status === 'credited') return 'Credited';
    if (item.status === 'not_credited') return 'Retake Required';
    if (item.can_enroll === false) return 'Prereq Missing';
    return 'Eligible';
  }

  protected validationSummaryMessage(): string {
    if (!this.validationSummary) {
      return 'Prerequisite checks update automatically while you adjust the checklist.';
    }

    return this.validationSummary.valid
      ? `${this.validationSummary.selected_subjects} selected subject(s) passed prerequisite checks.`
      : `${this.validationSummary.issues.length} issue(s) need adjustment before finalization.`;
  }

  protected unitSummaryMessage(): string {
    if (!this.unitSummary) {
      return 'Total units update automatically while you adjust the checklist.';
    }

    return this.unitSummary.message;
  }

  protected trackSubject = (_: number, item: SubjectPlanItem): number => item.id;
}
