import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NavigationEnd, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import {
  Enrollment,
  EnrollmentWorkflowResult,
  Student,
  StudentProfile,
  SubjectEvaluationItem,
  SubjectEvaluationResponse,
} from '../../core/models';

@Component({
  selector: 'app-courses-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="evaluation-page">
      <header class="hero-card">
        <div>
          <p class="eyebrow">Academic Module</p>
          <h2>{{ heroTitle() }}</h2>
          <p>{{ heroDescription() }}</p>
        </div>
      </header>

      <p class="feedback success" *ngIf="successMessage()">{{ successMessage() }}</p>
      <p class="feedback error" *ngIf="errorMessage()">{{ errorMessage() }}</p>

      <section class="filter-shell">
        <label class="search-field">
          <span class="sr-only">Search students</span>
          <input [formControl]="filterForm.controls.search" type="text" placeholder="Search by Student ID or student name" />
        </label>

        <div class="type-tabs" role="tablist" aria-label="Student type filters">
          <button type="button" [class.active]="activeType() === 'all'" (click)="setType('all')">All</button>
          <button type="button" [class.active]="activeType() === 'new'" (click)="setType('new')">New</button>
          <button type="button" [class.active]="activeType() === 'old'" (click)="setType('old')">Old</button>
          <button type="button" [class.active]="activeType() === 'transferee'" (click)="setType('transferee')">Transferee</button>
        </div>
      </section>

      <section class="registry-card">
        <div class="registry-head">
          <div>
            <p class="eyebrow">Evaluation Registry</p>
            <h3>{{ registryTitle() }}</h3>
          </div>
          <span class="record-chip">Records: {{ filteredStudents().length }}</span>
        </div>

        <div class="table-wrap" *ngIf="filteredStudents().length; else noStudents">
          <table class="data-table">
            <thead>
              <tr *ngIf="pageMode() === 'students'">
                <th>Student Name</th>
                <th>Student ID</th>
                <th>Course</th>
                <th>Year Level</th>
                <th>Units</th>
                <th>Evaluated</th>
                <th>Action</th>
              </tr>
              <tr *ngIf="pageMode() !== 'students'">
                <th>Student Name</th>
                <th>Student ID</th>
                <th>Course</th>
                <th>Year Level</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let student of filteredStudents(); trackBy: trackStudent">
                <td>{{ student.full_name }}</td>
                <td>{{ student.student_number }}</td>
                <td>{{ courseName(student) }}</td>
                <td>{{ yearLevelLabel(student.year_level) }}</td>
                <td *ngIf="pageMode() === 'students'">{{ studentUnits(student.id) }}</td>
                <td *ngIf="pageMode() === 'students'">
                  <span class="pill" [class.valid]="isEvaluated(student.id)" [class.warning]="!isEvaluated(student.id)">
                    {{ isEvaluated(student.id) ? 'Yes' : 'No' }}
                  </span>
                </td>
                <td *ngIf="pageMode() !== 'students'">{{ student.student_type }}</td>
                <td *ngIf="pageMode() !== 'students'">
                  <span class="pill" [class.valid]="student.status === 'enrolled' || student.status === 'active'" [class.warning]="student.status === 'pending'">
                    {{ student.status }}
                  </span>
                </td>
                <td class="actions">
                  <button type="button" class="secondary-button" (click)="openProfile(student)">View Profile</button>
                  <button type="button" class="primary-button" (click)="evaluateStudent(student)">
                    {{ actionLabel() }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="workspace-grid" *ngIf="pageMode() !== 'students' && evaluation() as evaluation; else emptyState">
        <section class="summary-panel">
          <div class="section-head">
            <div>
              <p class="eyebrow">{{ pageMode() === 'summary' ? 'Evaluation Summary' : 'Subject Evaluation' }}</p>
              <h3>{{ evaluation.student.name }}</h3>
              <p>{{ evaluation.student.course || 'Unassigned course' }} • {{ yearLevelLabel(evaluation.student.year_level) }}</p>
            </div>
            <div class="summary-badges">
              <span class="pill">{{ evaluation.semester }}</span>
              <span class="pill muted">{{ evaluation.school_year }}</span>
            </div>
          </div>

          <form class="term-grid" [formGroup]="termForm">
            <label>
              <span>Course ID</span>
              <input formControlName="course_id" type="number" min="1" />
            </label>
            <label>
              <span>Year Level</span>
              <select formControlName="year_level">
                <option [ngValue]="1">1st Year</option>
                <option [ngValue]="2">2nd Year</option>
                <option [ngValue]="3">3rd Year</option>
                <option [ngValue]="4">4th Year</option>
              </select>
            </label>
            <label>
              <span>Semester</span>
              <select formControlName="semester">
                <option value="First Semester">First Semester</option>
                <option value="Second Semester">Second Semester</option>
                <option value="Summer">Summer</option>
              </select>
            </label>
            <label>
              <span>School Year</span>
              <input formControlName="school_year" type="text" />
            </label>
          </form>

          <div class="toolbar">
            <button type="button" class="secondary-button" (click)="reloadEvaluation()">Reload</button>
            <button type="button" class="secondary-button" (click)="assignSelection()" [disabled]="!selectedSubjectIds().length">
              Save Selection
            </button>
            <button type="button" class="secondary-button" (click)="generateSummary()" [disabled]="!selectedSubjectIds().length">
              Generate Summary
            </button>
            <button type="button" class="primary-button" (click)="confirmEnrollment()" [disabled]="!summary() || summary()!.status === 'invalid'">
              Confirm Enrollment
            </button>
          </div>

          <div class="metric-grid">
            <article>
              <span>Student ID</span>
              <strong>{{ evaluation.student.student_number }}</strong>
            </article>
            <article>
              <span>Evaluated Subjects</span>
              <strong>{{ evaluation.subjects.length }}</strong>
            </article>
            <article>
              <span>Selected Subjects</span>
              <strong>{{ selectedSubjectIds().length }}</strong>
            </article>
            <article>
              <span>Total Units</span>
              <strong>{{ selectedUnitTotal() }}</strong>
            </article>
          </div>
        </section>

        <section class="evaluation-table-card" *ngIf="pageMode() === 'subjects'">
          <div class="section-head">
            <div>
              <p class="eyebrow">Subject Evaluation</p>
              <h3>Eligible Subject Checklist</h3>
              <p>The system checks all subjects and determines what the student can or cannot take.</p>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Subject Name</th>
                  <th>Units</th>
                  <th>Prerequisite</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of evaluation.subjects; trackBy: trackSubject">
                  <td>{{ item.subject_code }}</td>
                  <td>
                    <strong>{{ item.subject_name }}</strong>
                    <div class="sub-copy" *ngIf="item.evaluation_status === 'credited'">Credited subject</div>
                    <div class="sub-copy warning-copy" *ngIf="item.evaluation_status === 'failed' || item.evaluation_status === 'inc'">
                      {{ item.evaluation_status === 'failed' ? 'Failed, retake available.' : 'INC, completion required.' }}
                    </div>
                  </td>
                  <td>{{ item.units }}</td>
                  <td>{{ prerequisiteText(item) }}</td>
                  <td>
                    <span
                      class="pill"
                      [class.valid]="item.evaluation_status === 'eligible' || item.evaluation_status === 'credited'"
                      [class.warning]="item.evaluation_status === 'failed' || item.evaluation_status === 'inc'"
                      [class.bad]="item.prerequisite_status === 'not met' || item.evaluation_status === 'not_credited'"
                    >
                      {{ subjectStatusLabel(item) }}
                    </span>
                  </td>
                  <td>
                    <label class="checkbox-cell">
                      <input
                        type="checkbox"
                        [checked]="isSelected(item.subject_id)"
                        [disabled]="!item.can_be_assigned"
                        (change)="toggleSubject(item, $any($event.target).checked)"
                      />
                      <span>{{ item.can_be_assigned ? 'Select' : 'Locked' }}</span>
                    </label>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <ng-container *ngIf="pageMode() === 'summary'">
          <section class="evaluation-table-card">
            <div class="section-head">
              <div>
                <p class="eyebrow">Selected Subjects</p>
                <h3>Pre-Summary Selection</h3>
                <p>Select the eligible subjects first, then validate before final enrollment.</p>
              </div>
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>Code</th>
                    <th>Subject</th>
                    <th>Units</th>
                    <th>Section</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of evaluation.subjects; trackBy: trackSubject">
                    <td>
                      <input
                        type="checkbox"
                        [checked]="isSelected(item.subject_id)"
                        [disabled]="!item.can_be_assigned"
                        (change)="toggleSubject(item, $any($event.target).checked)"
                      />
                    </td>
                    <td>{{ item.subject_code }}</td>
                    <td>{{ item.subject_name }}</td>
                    <td>{{ item.units }}</td>
                    <td>
                      <select
                        [value]="selectionMap()[item.subject_id]?.section_id ?? item.selected_section_id ?? ''"
                        [disabled]="!isSelected(item.subject_id)"
                        (change)="setSection(item.subject_id, $any($event.target).value)"
                      >
                        <option value="">Select section</option>
                        <option *ngFor="let section of item.available_sections" [value]="section.section_id">
                          {{ section.section_code }}{{ section.room ? ' • ' + section.room : '' }}
                        </option>
                      </select>
                    </td>
                    <td>{{ subjectStatusLabel(item) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="summary-card" *ngIf="summary() as summary">
            <div class="section-head">
              <div>
                <p class="eyebrow">Evaluation Summary</p>
                <h3>Validation Result</h3>
                <p>The system validates if the selected subjects are correct before saving.</p>
              </div>
              <span class="pill" [class.valid]="summary.status === 'valid'" [class.warning]="summary.status === 'warning'" [class.bad]="summary.status === 'invalid'">
                {{ summary.status }}
              </span>
            </div>

            <div class="summary-grid">
              <article>
                <span>Total Subjects</span>
                <strong>{{ summary.subjects.length }}</strong>
              </article>
              <article>
                <span>Total Units</span>
                <strong>{{ summary.total_units }}</strong>
              </article>
              <article>
                <span>Max Units Allowed</span>
                <strong>21</strong>
              </article>
              <article>
                <span>Remaining Units</span>
                <strong>{{ 21 - summary.total_units }}</strong>
              </article>
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Subject</th>
                    <th>Units</th>
                    <th>Schedule</th>
                    <th>Section</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of summary.subjects">
                    <td>{{ item.subject_code }}</td>
                    <td>{{ item.subject_name }}</td>
                    <td>{{ item.units }}</td>
                    <td>{{ scheduleText(item.schedule) }}</td>
                    <td>{{ item.section_id || 'Not assigned' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="summary-lists" *ngIf="summary.issues.length || summary.warnings.length">
              <section *ngIf="summary.issues.length">
                <h4>Issues</h4>
                <ul>
                  <li *ngFor="let issue of summary.issues">{{ issue }}</li>
                </ul>
              </section>
              <section *ngIf="summary.warnings.length">
                <h4>Warnings</h4>
                <ul>
                  <li *ngFor="let warning of summary.warnings">{{ warning }}</li>
                </ul>
              </section>
            </div>
          </section>

          <section class="summary-card" *ngIf="confirmed() as confirmed">
            <div class="section-head">
              <div>
                <p class="eyebrow">Enrollment Confirmation</p>
                <h3>Record Locked</h3>
              </div>
              <span class="pill valid">Confirmed</span>
            </div>
            <p class="confirmation-copy">
              Enrollment #{{ confirmed.enrollment_id }} was saved successfully with {{ confirmed.total_units }} total units.
            </p>
          </section>
        </ng-container>
      </section>

      <section class="modal-backdrop" *ngIf="profileOpen() && profile() as profile">
        <div class="modal-card profile-modal">
          <div class="section-head">
            <div>
              <p class="eyebrow">Student Profile</p>
              <h3>{{ profile.name }}</h3>
              <p>{{ profile.course?.name || 'Unassigned course' }} • {{ yearLevelLabel(profile.year_level) }}</p>
            </div>
            <button type="button" class="secondary-button" (click)="closeProfile()">Close</button>
          </div>

          <div class="profile-banner">
            <div class="profile-avatar">{{ initials(profile.name) }}</div>
            <div>
              <strong>{{ profile.student_number }}</strong>
              <p>{{ profile.basic_info.address || 'No address provided' }}</p>
            </div>
          </div>

          <div class="profile-grid">
            <article>
              <span>Student Type</span>
              <strong>{{ profile.student_type }}</strong>
            </article>
            <article>
              <span>Email</span>
              <strong>{{ profile.email }}</strong>
            </article>
            <article>
              <span>Contact Number</span>
              <strong>{{ profile.basic_info.contact_number || 'N/A' }}</strong>
            </article>
          </div>

          <div class="summary-grid compact">
            <article>
              <span>Completed</span>
              <strong>{{ profile.academic_summary.completed_count }}</strong>
            </article>
            <article>
              <span>Failed</span>
              <strong>{{ profile.academic_summary.failed_count }}</strong>
            </article>
            <article>
              <span>INC</span>
              <strong>{{ profile.academic_summary.inc_count }}</strong>
            </article>
          </div>
        </div>
      </section>

      <ng-template #emptyState>
        <section class="empty-card">
          <h3>{{ emptyStateTitle() }}</h3>
          <p>{{ emptyStateDescription() }}</p>
        </section>
      </ng-template>

      <ng-template #noStudents>
        <div class="empty-state-row">
          <h4>No students matched the current filter.</h4>
          <p>Try another search term or switch the type filter.</p>
        </div>
      </ng-template>
    </section>
  `,
  styles: `
    :host { display:block; }
    .evaluation-page { display:grid; gap:1.35rem; }
    .hero-card, .registry-card, .summary-panel, .evaluation-table-card, .summary-card, .empty-card, .modal-card {
      border:1px solid rgba(26,67,110,.12);
      border-radius:30px;
      background:linear-gradient(180deg, rgba(255,255,255,.98), rgba(247,250,255,.96));
      box-shadow:0 20px 40px rgba(31,69,109,.08);
    }
    .hero-card, .registry-card, .summary-panel, .evaluation-table-card, .summary-card, .empty-card, .modal-card { padding:1.5rem; }
    .hero-card h2, .registry-card h3, .summary-panel h3, .evaluation-table-card h3, .summary-card h3, .modal-card h3 { margin:.45rem 0; color:#102f4d; }
    .hero-card p:not(.eyebrow), .summary-panel p, .evaluation-table-card p, .summary-card p { margin:0; color:#5b7390; }
    .eyebrow { margin:0; color:#2c6eff; text-transform:uppercase; letter-spacing:.12em; font-size:.76rem; font-weight:800; }
    .filter-shell, .section-head, .toolbar, .summary-badges, .actions { display:flex; gap:1rem; align-items:center; flex-wrap:wrap; }
    .filter-shell { justify-content:space-between; }
    .search-field { flex:1 1 420px; }
    .search-field input, .term-grid input, .term-grid select, .data-table select {
      width:100%;
      padding:1rem 1.05rem;
      border-radius:18px;
      border:1px solid #d9e5f3;
      background:#fff;
      color:#173654;
    }
    .type-tabs {
      display:flex;
      gap:.4rem;
      padding:.4rem;
      border-radius:20px;
      background:#fff;
      border:1px solid #d7e4f1;
    }
    .type-tabs button, .primary-button, .secondary-button {
      border:0;
      border-radius:16px;
      padding:.9rem 1.1rem;
      font-weight:800;
      cursor:pointer;
      font:inherit;
    }
    .type-tabs button { background:transparent; color:#8a97ab; min-width:82px; text-transform:uppercase; letter-spacing:.05em; }
    .type-tabs button.active { background:linear-gradient(135deg, #2f6eff, #1f57df); color:#fff; }
    .registry-head { display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:1rem; }
    .record-chip, .pill {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      padding:.48rem .85rem;
      border-radius:999px;
      font-weight:800;
      background:#edf3fa;
      color:#5c7490;
    }
    .pill.valid { background:#dcf4e6; color:#15734d; }
    .pill.warning { background:#fff3dd; color:#b77911; }
    .pill.bad { background:#ffe4e9; color:#b3344b; }
    .pill.muted { background:#eef3f8; color:#6e8299; }
    .table-wrap { overflow:auto; }
    .data-table { width:100%; border-collapse:collapse; }
    .data-table th, .data-table td {
      padding:.95rem .8rem;
      border-bottom:1px solid #e6edf6;
      text-align:left;
      vertical-align:top;
    }
    .data-table th { color:#8194ab; font-size:.78rem; text-transform:uppercase; letter-spacing:.08em; }
    .primary-button { background:linear-gradient(135deg, #2f6eff, #1f57df); color:#fff; }
    .secondary-button { background:#fff; color:#2454c5; border:1px solid #cfe0ff; }
    .workspace-grid { display:grid; gap:1.25rem; }
    .summary-panel { display:grid; gap:1rem; }
    .term-grid { display:grid; gap:1rem; grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .term-grid label { display:grid; gap:.45rem; color:#5c7490; }
    .metric-grid, .summary-grid, .profile-grid { display:grid; gap:1rem; grid-template-columns:repeat(4, minmax(0, 1fr)); }
    .summary-grid.compact, .profile-grid { grid-template-columns:repeat(3, minmax(0, 1fr)); }
    .metric-grid article, .summary-grid article, .profile-grid article {
      padding:1rem;
      border-radius:22px;
      background:#f2f7fc;
      display:grid;
      gap:.35rem;
    }
    .metric-grid span, .summary-grid span, .profile-grid span { color:#8194ab; }
    .metric-grid strong, .summary-grid strong, .profile-grid strong { font-size:1.45rem; color:#102f4d; }
    .summary-lists { display:grid; gap:1rem; grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .summary-lists ul { margin:0; padding-left:1.1rem; color:#5c7490; }
    .checkbox-cell { display:inline-flex; align-items:center; gap:.5rem; }
    .sub-copy { color:#7a8ea6; margin-top:.25rem; }
    .warning-copy { color:#b3344b; }
    .confirmation-copy { color:#58718d; }
    .feedback { margin:0; padding:1rem 1.1rem; border-radius:18px; font-weight:700; }
    .feedback.success { background:#ddf6e7; color:#146f4b; }
    .feedback.error { background:#ffe7ec; color:#b3344b; }
    .empty-card, .empty-state-row { text-align:center; color:#5c7490; }
    .modal-backdrop {
      position:fixed; inset:0; padding:1.5rem; display:grid; place-items:center;
      background:rgba(10,22,36,.46); z-index:20;
    }
    .modal-card { width:min(900px, 100%); max-height:88vh; overflow:auto; }
    .profile-banner {
      display:flex;
      align-items:center;
      gap:1rem;
      padding:1rem 1.1rem;
      border-radius:22px;
      background:linear-gradient(135deg, rgba(47,110,255,.12), rgba(255,255,255,.8));
      margin-bottom:1rem;
    }
    .profile-avatar {
      width:56px;
      height:56px;
      border-radius:18px;
      display:grid;
      place-items:center;
      background:linear-gradient(135deg, #3f7dff, #2457d6);
      color:#fff;
      font-weight:800;
      font-size:1.1rem;
    }
    .actions { justify-content:flex-start; }
    .sr-only {
      position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden;
      clip:rect(0,0,0,0); white-space:nowrap; border:0;
    }
    @media (max-width: 960px) {
      .term-grid, .metric-grid, .summary-grid, .profile-grid, .summary-lists { grid-template-columns:1fr 1fr; }
    }
    @media (max-width: 720px) {
      .filter-shell { flex-direction:column; align-items:stretch; }
      .term-grid, .metric-grid, .summary-grid, .profile-grid, .summary-lists { grid-template-columns:1fr; }
      .actions, .toolbar { width:100%; }
      .actions button, .toolbar button { flex:1 1 100%; }
    }
  `,
})
export class CoursesPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly filterForm = this.formBuilder.group({
    search: [''],
  });

  protected readonly termForm = this.formBuilder.group({
    course_id: [null as number | null],
    year_level: [1],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer'],
    school_year: [this.currentSchoolYear()],
  });

  protected readonly activeType = signal<'all' | 'new' | 'old' | 'transferee'>('all');
  protected readonly pageMode = signal<'students' | 'subjects' | 'summary'>(this.resolvePageMode());
  protected readonly students = signal<Student[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly profile = signal<StudentProfile | null>(null);
  protected readonly profileOpen = signal(false);
  protected readonly evaluation = signal<SubjectEvaluationResponse | null>(null);
  protected readonly summary = signal<EnrollmentWorkflowResult | null>(null);
  protected readonly confirmed = signal<EnrollmentWorkflowResult | null>(null);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected readonly selectionMap = signal<Record<number, { selected: boolean; section_id: number | null }>>({});
  protected readonly selectedStudent = signal<Student | null>(null);

  protected readonly filteredStudents = computed(() => {
    const search = (this.filterForm.controls.search.value ?? '').trim().toLowerCase();

    return this.students().filter((student) => {
      const matchesType = this.activeType() === 'all' || student.student_type === this.activeType();
      const matchesSearch = !search
        || student.full_name.toLowerCase().includes(search)
        || student.student_number.toLowerCase().includes(search)
        || String(student.id).includes(search);

      return matchesType && matchesSearch;
    });
  });

  protected readonly selectedSubjectIds = computed(() =>
    Object.entries(this.selectionMap())
      .filter(([, value]) => value.selected)
      .map(([key]) => Number(key)),
  );

  protected readonly selectedUnitTotal = computed(() => {
    const selectedIds = new Set(this.selectedSubjectIds());

    return this.evaluation()?.subjects
      .filter((item) => selectedIds.has(item.subject_id))
      .reduce((sum, item) => sum + item.units, 0) ?? 0;
  });

  constructor() {
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event instanceof NavigationEnd) {
          this.pageMode.set(this.resolvePageMode());
          this.resetPageStateForMode();
        }
      });

    this.resetPageStateForMode();
    void this.loadRegistryData();
  }

  protected heroTitle(): string {
    return ({
      students: 'Student Evaluation',
      subjects: 'Subject Evaluation',
      summary: 'Evaluation Summary',
    } as const)[this.pageMode()];
  }

  protected heroDescription(): string {
    return ({
      students: 'This step only lists the student record, current units, and whether the student has already been evaluated.',
      subjects: 'This step checks all subjects against curriculum, prerequisites, and academic history to determine what the student can take.',
      summary: 'This step validates the selected subjects before saving and finalizing enrollment.',
    } as const)[this.pageMode()];
  }

  protected registryTitle(): string {
    return this.pageMode() === 'students' ? 'Student Evaluation Table' : 'Student Selection';
  }

  protected actionLabel(): string {
    return ({
      students: 'Review Record',
      subjects: 'Evaluate Subjects',
      summary: 'Open Summary',
    } as const)[this.pageMode()];
  }

  protected emptyStateTitle(): string {
    return ({
      students: 'Student Evaluation is already separated from the subject checklist.',
      subjects: 'Select a student to load the subject evaluation table.',
      summary: 'Select a student to generate the evaluation summary.',
    } as const)[this.pageMode()];
  }

  protected emptyStateDescription(): string {
    return ({
      students: 'This view intentionally excludes subject-level evaluation details.',
      subjects: 'Subject eligibility, prerequisite status, and selectable subjects are shown only here.',
      summary: 'Selected subjects, total units, and validation issues are shown only here.',
    } as const)[this.pageMode()];
  }

  protected async loadRegistryData(): Promise<void> {
    try {
      const [students, enrollments] = await Promise.all([
        firstValueFrom(this.api.getStudents()),
        firstValueFrom(this.api.getEnrollments()),
      ]);

      this.students.set(students);
      this.enrollments.set(enrollments);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to load students right now.'));
    }
  }

  protected setType(type: 'all' | 'new' | 'old' | 'transferee'): void {
    this.activeType.set(type);
  }

  protected studentUnits(studentId: number): number {
    return this.latestEnrollment(studentId)?.total_units ?? 0;
  }

  protected isEvaluated(studentId: number): boolean {
    return Boolean(this.latestEnrollment(studentId));
  }

  protected async openProfile(student: Student): Promise<void> {
    try {
      const profile = await firstValueFrom(this.api.getStudent(student.id));
      this.profile.set(profile);
      this.profileOpen.set(true);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to load the student profile right now.'));
    }
  }

  protected closeProfile(): void {
    this.profileOpen.set(false);
  }

  protected async evaluateStudent(student: Student): Promise<void> {
    if (this.pageMode() === 'students') {
      this.selectedStudent.set(null);
      this.evaluation.set(null);
      this.summary.set(null);
      this.confirmed.set(null);
      this.successMessage.set(`Student record reviewed for ${student.full_name}.`);
      this.errorMessage.set('');
      return;
    }

    this.selectedStudent.set(student);
    this.termForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: 'First Semester',
      school_year: this.currentSchoolYear(),
    });

    await this.reloadEvaluation();
  }

  protected async reloadEvaluation(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    try {
      const evaluation = await firstValueFrom(this.api.getSubjectEvaluation(student.id, this.termForm.getRawValue()));
      this.evaluation.set(evaluation);
      this.selectionMap.set(
        Object.fromEntries(
          evaluation.subjects.map((item) => [
            item.subject_id,
            {
              selected: item.is_selected || item.evaluation_status === 'credited',
              section_id: item.selected_section_id ?? null,
            },
          ]),
        ),
      );
      this.summary.set(null);
      this.confirmed.set(null);
      this.successMessage.set(`Loaded ${this.pageMode() === 'subjects' ? 'subject evaluation' : 'summary preparation'} for ${evaluation.student.name}.`);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to load evaluation data right now.'));
      this.successMessage.set('');
    }
  }

  protected toggleSubject(item: SubjectEvaluationItem, checked: boolean): void {
    const current = { ...this.selectionMap() };
    current[item.subject_id] = {
      selected: checked,
      section_id: checked ? current[item.subject_id]?.section_id ?? item.selected_section_id ?? null : null,
    };
    this.selectionMap.set(current);
  }

  protected setSection(subjectId: number, value: string): void {
    const current = { ...this.selectionMap() };
    current[subjectId] = {
      selected: current[subjectId]?.selected ?? false,
      section_id: value ? Number(value) : null,
    };
    this.selectionMap.set(current);
  }

  protected async assignSelection(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    try {
      const result = await firstValueFrom(this.api.assignSubjects({
        student_id: student.id,
        subject_ids: this.selectedSubjectIds(),
        ...this.termForm.getRawValue(),
      }));
      this.summary.set(result);
      this.successMessage.set('Selected checklist subjects were saved successfully.');
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to save the subject checklist right now.'));
      this.successMessage.set('');
    }
  }

  protected async generateSummary(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    try {
      const summary = await firstValueFrom(this.api.summarizeEnrollment({
        student_id: student.id,
        selected_subjects: this.selectedSubjectsPayload(),
        ...this.termForm.getRawValue(),
      }));
      this.summary.set(summary);
      this.successMessage.set('Enrollment summary generated successfully.');
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to generate the enrollment summary right now.'));
      this.successMessage.set('');
    }
  }

  protected async confirmEnrollment(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    try {
      const confirmed = await firstValueFrom(this.api.confirmEnrollment({
        student_id: student.id,
        selected_subjects: this.selectedSubjectsPayload(),
        ...this.termForm.getRawValue(),
      }));
      this.summary.set(confirmed);
      this.confirmed.set(confirmed);
      this.successMessage.set(`Enrollment confirmed successfully. ID #${confirmed.enrollment_id}`);
      this.errorMessage.set('');
      await this.loadRegistryData();
      await this.reloadEvaluation();
    } catch (error) {
      this.errorMessage.set(apiErrorMessage(error, 'Unable to confirm the enrollment right now.'));
      this.successMessage.set('');
    }
  }

  protected courseName(student: Student): string {
    return student.course?.course_name ?? 'Unassigned course';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected initials(name: string): string {
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  protected prerequisiteText(item: SubjectEvaluationItem): string {
    if (!item.missing_prerequisites.length) {
      return 'None';
    }

    return item.missing_prerequisites.map((value) => value.subject_code).join(', ');
  }

  protected subjectStatusLabel(item: SubjectEvaluationItem): string {
    if (item.evaluation_status === 'failed') {
      return 'Failed';
    }

    if (item.evaluation_status === 'inc') {
      return 'INC';
    }

    if (item.evaluation_status === 'credited') {
      return 'Credited';
    }

    if (item.prerequisite_status === 'not met') {
      return 'Not Met';
    }

    return item.evaluation_status === 'eligible' ? 'Eligible' : 'Not Credited';
  }

  protected scheduleText(schedule?: Array<{ day: string; start_time: string; end_time: string; room?: string | null }>): string {
    if (!schedule?.length) {
      return 'No schedule';
    }

    return schedule.map((item) => `${item.day} ${item.start_time}-${item.end_time}`).join(', ');
  }

  protected isSelected(subjectId: number): boolean {
    return this.selectionMap()[subjectId]?.selected ?? false;
  }

  protected trackStudent = (_: number, student: Student): number => student.id;
  protected trackSubject = (_: number, subject: SubjectEvaluationItem): number => subject.subject_id;

  private selectedSubjectsPayload(): Array<{ subject_id: number; section_id?: number | null }> {
    return this.selectedSubjectIds().map((subjectId) => ({
      subject_id: subjectId,
      section_id: this.selectionMap()[subjectId]?.section_id ?? null,
    }));
  }

  private latestEnrollment(studentId: number): Enrollment | undefined {
    return this.enrollments()
      .filter((enrollment) => enrollment.student_id === studentId)
      .sort((a, b) => b.id - a.id)[0];
  }

  private resolvePageMode(): 'students' | 'subjects' | 'summary' {
    const path = this.route.snapshot.routeConfig?.path ?? this.router.url.split('?')[0].replace(/^\//, '');

    return (['students', 'subjects', 'summary'].includes(path) ? path : 'students') as 'students' | 'subjects' | 'summary';
  }

  private resetPageStateForMode(): void {
    if (this.pageMode() === 'students') {
      this.selectedStudent.set(null);
      this.evaluation.set(null);
      this.summary.set(null);
      this.confirmed.set(null);
      this.selectionMap.set({});
    }
  }

  private currentSchoolYear(): string {
    const year = new Date().getFullYear();
    return `${year}-${year + 1}`;
  }
}
