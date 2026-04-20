import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import {
  Course,
  Enrollment,
  EnrollmentUnitsResponse,
  EnrollmentValidationResponse,
  RegistrarRecord,
  Student,
  SubjectPlanItem,
} from '../../core/models';

@Component({
  selector: 'app-enrollment-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header class="hero">
        <p class="kicker">Enrollment Page</p>
        <h2>Search a student, load available subjects, and complete one unified enrollment workflow.</h2>
        <p>This page now handles the student lookup, subject selection, prerequisite checking, unit computation, finalization, and registrar handoff in one place.</p>
      </header>

      <p class="msg ok" *ngIf="successMessage">{{ successMessage }}</p>
      <p class="msg err" *ngIf="errorMessage">{{ errorMessage }}</p>

      <section class="layout">
        <aside class="card side-panel">
          <div class="head">
            <div>
              <p class="kicker">Search Student</p>
              <h3>Enrollment queue</h3>
            </div>
          </div>

          <form class="search-box" [formGroup]="searchForm" (ngSubmit)="searchStudent()">
            <label>
              <span>Search student</span>
              <input formControlName="studentId" type="text" placeholder="Enter student ID or student name" />
            </label>
            <label>
              <span>Student ID spinner</span>
              <select formControlName="selectedStudentId" (change)="selectStudentFromSpinner()">
                <option [ngValue]="null">Choose student ID</option>
                <option *ngFor="let student of filteredStudents()" [ngValue]="student.id">
                  {{ student.student_number }} - {{ student.full_name }}
                </option>
              </select>
            </label>
            <button class="primary" type="submit">Search Student</button>
          </form>

          <div class="student-list">
            <button
              *ngFor="let student of filteredStudents()"
              type="button"
              class="student-item"
              [class.active]="selectedStudentId() === student.id"
              (click)="reviewStudent(student)"
            >
              <strong>{{ student.full_name }}</strong>
              <span>{{ student.student_number }}</span>
              <small>{{ courseName(student) }} • {{ yearLevelLabel(student.year_level) }}</small>
            </button>
            <p class="empty-note" *ngIf="!filteredStudents().length">No student matched the current search.</p>
          </div>
        </aside>

        <section class="workspace" *ngIf="selectedStudent() as student; else emptyState">
          <section class="card summary-card">
            <div class="summary-banner">
              <span><strong>Student:</strong> {{ student.full_name }}</span>
              <span><strong>ID:</strong> {{ student.student_number }}</span>
              <span><strong>Program:</strong> {{ courseName(student) }}</span>
              <span><strong>Current Credits:</strong> {{ totalUnits() }} / 30 Max</span>
            </div>

            <div class="stats">
              <article><span>Total Units</span><strong>{{ totalUnits() }}</strong></article>
              <article><span>Selected</span><strong>{{ selectedSubjectCount() }}</strong></article>
              <article><span>Dropped</span><strong>{{ droppedSubjectCount() }}</strong></article>
              <article><span>Credited</span><strong>{{ creditedSubjectCount() }}</strong></article>
            </div>

            <div class="summary-pills">
              <span class="pill">{{ enrollmentStatusLabel() }}</span>
              <span class="pill muted">Registrar: {{ registrarStatusLabel() }}</span>
              <span class="pill muted">Student: {{ studentStatusLabel(student) }}</span>
            </div>

            <div class="status-guide">
              <span><strong>Credited</strong>: completed in previous school.</span>
              <span><strong>Enrolled</strong>: currently taking this term.</span>
              <span><strong>Not Credited</strong>: failed or INC and must retake/complete.</span>
            </div>
          </section>

          <section class="card">
            <div class="head">
              <div>
                <p class="kicker">Checklist Filters</p>
                <h3>Available subjects</h3>
              </div>
              <button class="ghost add-button" type="button" (click)="selectAllAvailable()" [disabled]="isLocked() || !subjectPlan.length">Add Available Subjects</button>
            </div>

            <form class="filter-grid" [formGroup]="reviewForm">
              <label>
                <span>Course</span>
                <select formControlName="course_id" (change)="reloadChecklist()">
                  <option [ngValue]="null">Select course</option>
                  <option *ngFor="let course of courses" [ngValue]="course.id">{{ course.course_name }}</option>
                </select>
              </label>
              <label>
                <span>Year Level</span>
                <select formControlName="year_level" (change)="reloadChecklist()">
                  <option [ngValue]="1">1st Year</option>
                  <option [ngValue]="2">2nd Year</option>
                  <option [ngValue]="3">3rd Year</option>
                  <option [ngValue]="4">4th Year</option>
                </select>
              </label>
              <label>
                <span>Semester</span>
                <select formControlName="semester" (change)="reloadChecklist()">
                  <option value="First Semester">1st Sem</option>
                  <option value="Second Semester">2nd Sem</option>
                  <option value="Summer">Summer</option>
                </select>
              </label>
              <label>
                <span>School Year</span>
                <input formControlName="school_year" type="text" (change)="reloadChecklist()" />
              </label>
            </form>

            <div class="action-grid">
              <button class="ghost add-button" type="button" (click)="selectAllAvailable()" [disabled]="isLocked() || !subjectPlan.length">Add Available Subjects</button>
              <button class="ghost danger-button" type="button" (click)="dropAll()" [disabled]="isLocked() || !subjectPlan.length">Drop All Selected</button>
              <button class="ghost save-button" type="button" (click)="saveDrops()" [disabled]="isLocked() || !subjectPlan.length">Save Changes</button>
              <button class="primary finalize-button" type="button" (click)="finalize()" [disabled]="isLocked() || !subjectPlan.length">Finalize Enrollment</button>
              <button class="ghost" type="button" (click)="sendToRegistrar()" [disabled]="!canSendToRegistrar()">Send to Registrar</button>
            </div>
          </section>

          <section class="card validation-card" *ngIf="subjectPlan.length">
            <div class="head">
              <div>
                <p class="kicker">Validation</p>
                <h3>Flowchart checks</h3>
              </div>
              <button class="ghost" type="button" (click)="availableOpen.set(true)">Review checklist</button>
            </div>

            <div class="validation-grid">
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
                  {{ unitSummary?.total_units ?? totalUnits() }}
                </strong>
                <small>{{ unitSummaryMessage() }}</small>
              </article>
            </div>

            <p class="table-note" *ngIf="validationIssuesText()">{{ validationIssuesText() }}</p>
          </section>

          <section class="card" *ngIf="subjectPlan.length; else noSubjects">
            <div class="head">
              <div>
                <p class="kicker">Checklist Table</p>
                <h3>Enrollment subjects</h3>
              </div>
            </div>

            <div class="table-wrap">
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
                  <tr *ngFor="let item of subjectPlan">
                    <td>
                      <input
                        type="checkbox"
                        [checked]="item.checked"
                        [disabled]="isLocked() || item.status === 'credited' || item.can_enroll === false"
                        (change)="toggleSubject(item, $any($event.target).checked)"
                      />
                    </td>
                    <td>{{ item.subject_code }}</td>
                    <td>{{ item.subject_name }}</td>
                    <td>
                      <select
                        [value]="item.section_id ?? ''"
                        [disabled]="isLocked() || item.status !== 'selected'"
                        (change)="item.section_id = toNullableNumber($any($event.target).value)"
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
                        [disabled]="isLocked()"
                        (change)="setStatus(item, $any($event.target).value)"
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
                        [disabled]="isLocked() || item.status !== 'selected'"
                        (change)="setTerm(item, $any($event.target).value)"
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
          </section>
        </section>
      </section>

      <section class="modal-backdrop" *ngIf="availableOpen()">
        <div class="modal-card">
          <div class="head">
            <div>
              <p class="kicker">Add Available</p>
              <h3>Subjects for {{ yearLevelLabel(reviewForm.controls.year_level.value) }} • {{ semesterLabel(reviewForm.controls.semester.value) }}</h3>
            </div>
            <button class="ghost" type="button" (click)="availableOpen.set(false)">Close</button>
          </div>

          <div class="table-wrap">
            <table class="subject-table">
              <thead>
                <tr>
                    <th>Checklist</th>
                    <th>Subject Code</th>
                    <th>Subject Name</th>
                    <th>Units</th>
                    <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of subjectPlan">
                  <td>
                    <input
                      type="checkbox"
                      [checked]="item.checked"
                      [disabled]="isLocked() || item.status === 'credited' || item.can_enroll === false"
                      (change)="toggleSubject(item, $any($event.target).checked)"
                    />
                  </td>
                  <td>{{ item.subject_code }}</td>
                  <td>{{ item.subject_name }}</td>
                  <td>{{ item.units }}</td>
                  <td>{{ statusLabel(item.status) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <ng-template #emptyState>
        <section class="card empty-card">
          <p class="kicker">Enrollment Workspace</p>
          <h3>Select or search a student ID to load enrollment data.</h3>
        </section>
      </ng-template>

      <ng-template #noSubjects>
        <section class="card empty-card">
          <p class="kicker">Available Subjects</p>
          <h3>No subjects are available for the selected filters yet.</h3>
        </section>
      </ng-template>
    </section>
  `,
  styles: `
    :host { display:block; }
    .page, .workspace { display:grid; gap:1.25rem; }
    .layout { display:grid; grid-template-columns:minmax(280px,340px) 1fr; gap:1.25rem; align-items:start; }
    .hero, .card, .modal-card { border-radius:24px; border:1px solid rgba(18,49,79,.08); box-shadow:0 18px 36px rgba(17,41,63,.08); }
    .hero { padding:1.6rem; background:linear-gradient(135deg, rgba(17,57,90,.98), rgba(21,120,118,.95)); color:#f7fdff; }
    .card, .modal-card { padding:1.35rem; background:linear-gradient(180deg, rgba(255,255,255,.98), rgba(244,250,255,.96)); }
    .side-panel { position:sticky; top:0; }
    .head, .summary-pills, .summary-banner, .status-guide { display:flex; gap:1rem; flex-wrap:wrap; align-items:center; justify-content:space-between; }
    .action-grid { display:flex; gap:.85rem; flex-wrap:wrap; align-items:center; justify-content:flex-start; margin-top:1.1rem; }
    .search-box, .filter-grid { display:grid; gap:1rem; }
    .filter-grid { grid-template-columns:repeat(4, minmax(0,1fr)); }
    .search-box { grid-template-columns:repeat(2, minmax(0, 1fr)) auto; align-items:end; }
    .student-list { display:grid; gap:.75rem; max-height:65vh; overflow:auto; padding-right:.25rem; }
    .student-item { text-align:left; display:grid; gap:.35rem; padding:1rem; border:1px solid rgba(18,49,79,.08); border-radius:18px; background:#fff; }
    .student-item.active { border-color:#12314f; box-shadow:0 12px 24px rgba(17,41,63,.12); }
    .stats { display:grid; grid-template-columns:repeat(auto-fit, minmax(140px,1fr)); gap:1rem; }
    .stats article { padding:1rem; border-radius:18px; background:rgba(233,244,250,.72); }
    .stats span { color:#537694; display:block; }
    .stats strong { font-size:1.7rem; color:#12314f; }
    .summary-banner { padding:1rem 1.1rem; border-radius:18px; background:rgba(233,244,250,.72); justify-content:flex-start; }
    .summary-banner span { color:#35506d; }
    .status-guide { justify-content:flex-start; color:#537694; font-size:.88rem; }
    .validation-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px,1fr)); gap:1rem; }
    .validation-grid article { padding:1rem; border-radius:18px; background:rgba(233,244,250,.72); display:grid; gap:.35rem; }
    .validation-grid span, .validation-grid small { color:#537694; }
    .validation-grid strong { font-size:1.35rem; color:#12314f; }
    .subject-table { width:100%; border-collapse:collapse; }
    .subject-table th, .subject-table td { padding:.85rem .75rem; border-bottom:1px solid rgba(18,49,79,.08); text-align:left; vertical-align:top; }
    .table-wrap { overflow:auto; }
    .table-note { margin:.35rem 0 0; color:#9f2436; font-size:.84rem; }
    .row-status, .pill { display:inline-flex; align-items:center; padding:.4rem .75rem; border-radius:999px; background:#e8f0f8; color:#12314f; font-weight:700; }
    .pill.muted { background:#eef2f6; color:#50667c; }
    .invalid-pill { background:#ffe8ec; color:#9f2436; }
    .err-text { color:#9f2436 !important; }
    .msg { margin:0; padding:.95rem 1rem; border-radius:16px; font-weight:600; }
    .ok { background:#dff3e8; color:#116149; }
    .err { background:#ffe8ec; color:#9f2436; }
    .kicker { margin:0; text-transform:uppercase; letter-spacing:.08em; font-size:.78rem; font-weight:700; }
    .hero h2, .card h3, .modal-card h3 { margin:.35rem 0 .5rem; }
    input, select, button { font:inherit; }
    label { display:grid; gap:.45rem; color:#35506d; }
    input, select { width:100%; padding:.9rem 1rem; border-radius:14px; border:1px solid #c9d8e8; background:#fff; }
    button { border:0; border-radius:14px; padding:.85rem 1rem; font-weight:700; cursor:pointer; margin:0; }
    .primary { background:#12314f; color:#fff; }
    .ghost { background:#e8f0f8; color:#12314f; }
    .add-button { background:#1f8a56; color:#fff; }
    .danger-button { background:#c63d3d; color:#fff; }
    .save-button { background:#2368b5; color:#fff; }
    .finalize-button { background:linear-gradient(135deg, #12314f, #f0a33a); }
    .empty-card, .empty-note { text-align:center; color:#5d7793; }
    .modal-backdrop { position:fixed; inset:0; background:rgba(7,21,32,.42); display:grid; place-items:center; padding:1.5rem; z-index:20; }
    .modal-card { width:min(1080px, 100%); max-height:85vh; overflow:auto; }

    @media (max-width: 1080px) {
      .layout, .filter-grid { grid-template-columns:1fr; }
      .search-box { grid-template-columns:1fr; }
      .side-panel { position:static; }
    }
  `,
})
export class EnrollmentPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly searchForm = this.formBuilder.group({
    studentId: [''],
    selectedStudentId: [null as number | null],
  });

  protected readonly reviewForm = this.formBuilder.group({
    course_id: [null as number | null, Validators.required],
    year_level: [1, Validators.required],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer', Validators.required],
    school_year: ['2026-2027', Validators.required],
  });

  protected readonly selectedStudentId = signal<number | null>(null);
  protected readonly availableOpen = signal(false);

  protected readonly selectedStudent = computed(() => this.students.find((student) => student.id === this.selectedStudentId()) ?? null);
  protected readonly filteredStudents = computed(() => {
    const search = this.searchForm.controls.studentId.value?.trim().toLowerCase() ?? '';
    if (!search) {
      return this.students;
    }

    return this.students.filter((student) =>
      student.student_number.toLowerCase().includes(search) || String(student.id).includes(search) || student.full_name.toLowerCase().includes(search),
    );
  });
  protected readonly totalUnits = computed(() => this.subjectPlan.reduce((sum, item) => item.status === 'selected' ? sum + Number(item.units) : sum, 0));
  protected readonly selectedSubjectCount = computed(() => this.subjectPlan.filter((item) => item.status === 'selected').length);
  protected readonly droppedSubjectCount = computed(() => this.subjectPlan.filter((item) => item.status === 'dropped').length);
  protected readonly creditedSubjectCount = computed(() => this.subjectPlan.filter((item) => item.status === 'credited').length);

  protected courses: Course[] = [];
  protected students: Student[] = [];
  protected enrollments: Enrollment[] = [];
  protected registrarRecords: RegistrarRecord[] = [];
  protected subjectPlan: SubjectPlanItem[] = [];
  protected successMessage = '';
  protected errorMessage = '';
  protected locked = false;
  protected validationSummary: EnrollmentValidationResponse | null = null;
  protected unitSummary: EnrollmentUnitsResponse | null = null;

  constructor() {
    this.loadPageData();
  }

  protected loadPageData(): void {
    forkJoin({
      courses: this.api.getCourses(),
      students: this.api.getStudents(),
      enrollments: this.api.getEnrollments(),
      registrarRecords: this.api.getRegistrarStudents(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ courses, students, enrollments, registrarRecords }) => {
        this.courses = courses;
        this.students = [...students].sort((a, b) => a.full_name.localeCompare(b.full_name));
        this.enrollments = enrollments;
        this.registrarRecords = registrarRecords;
      },
      error: (error) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to load the enrollment workspace right now.');
      },
    });
  }

  protected async searchStudent(): Promise<void> {
    const query = this.searchForm.controls.studentId.value?.trim();
    const spinnerId = this.searchForm.controls.selectedStudentId.value;
    if (!query && !spinnerId) {
      return;
    }

    const match = spinnerId
      ? this.students.find((student) => student.id === spinnerId)
      : this.students.find((student) =>
          student.student_number === query
          || String(student.id) === query
          || student.full_name.toLowerCase().includes((query ?? '').toLowerCase()),
        );
    if (!match) {
      this.errorMessage = 'No student matched that student ID.';
      this.successMessage = '';
      return;
    }

    this.reviewStudent(match);
  }

  protected selectStudentFromSpinner(): void {
    const selectedId = this.searchForm.controls.selectedStudentId.value;
    const match = this.students.find((student) => student.id === selectedId);
    if (match) {
      this.reviewStudent(match);
    }
  }

  protected reviewStudent(student: Student): void {
    const latestEnrollment = this.latestEnrollmentForStudent(student.id);
    this.selectedStudentId.set(student.id);
    this.searchForm.patchValue({ selectedStudentId: student.id }, { emitEvent: false });
    this.reviewForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: this.normalizeSemester(latestEnrollment?.semester),
      school_year: latestEnrollment?.school_year ?? '2026-2027',
    });
    void this.reloadChecklist();
  }

  protected async reloadChecklist(): Promise<void> {
    const student = this.selectedStudent();
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    if (!student || !course_id || !year_level || !semester || !school_year) {
      this.subjectPlan = [];
      return;
    }

    try {
      const response = await firstValueFrom(
        this.api.getStudentSubjectPlan(student.id, semester, school_year, course_id, year_level),
      );
      this.subjectPlan = response.subjects.map((item: SubjectPlanItem) => ({ ...item }));
      this.locked = Boolean(response.locked);
      this.validationSummary = this.localValidationSummary();
      this.unitSummary = this.localUnitSummary();
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to load the filtered subjects for this student.');
      this.successMessage = '';
    }
  }

  protected toggleSubject(item: SubjectPlanItem, checked: boolean): void {
    if (this.locked || item.status === 'credited') {
      return;
    }

    item.checked = checked;
    item.status = checked ? 'selected' : 'not_credited';
    if (!checked) {
      item.section_id = null;
      item.term = null;
    }
    if (checked && !item.section_id && item.available_sections.length === 1) {
      item.section_id = item.available_sections[0].id;
    }
    if (checked && !item.term) {
      item.term = '1st Term';
    }
    this.refreshLocalValidationState();
  }

  protected setStatus(item: SubjectPlanItem, status: SubjectPlanItem['status']): void {
    if (this.locked) {
      return;
    }

    item.status = status;
    item.checked = status === 'credited' || status === 'selected';

    if (status !== 'selected') {
      item.section_id = null;
      item.term = null;
    } else if (!item.term) {
      item.term = '1st Term';
    }
    this.refreshLocalValidationState();
  }

  protected setTerm(item: SubjectPlanItem, value: string): void {
    item.term = (value || null) as SubjectPlanItem['term'];
    this.refreshLocalValidationState();
  }

  protected selectAllAvailable(): void {
    if (this.locked) {
      return;
    }

    this.subjectPlan.forEach((item) => {
      if (item.status === 'credited' || item.can_enroll === false) {
        return;
      }

      item.checked = true;
      item.status = 'selected';
      if (!item.section_id && item.available_sections.length === 1) {
        item.section_id = item.available_sections[0].id;
      }
      if (!item.term) {
        item.term = '1st Term';
      }
    });

    this.successMessage = 'Available subjects were added to the checklist.';
    this.errorMessage = '';
    this.availableOpen.set(true);
    this.refreshLocalValidationState();
  }

  protected async dropAll(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    this.subjectPlan.forEach((item) => {
      if (item.status !== 'credited') {
        item.status = 'dropped';
        item.checked = false;
        item.section_id = null;
      }
    });

    try {
      const enrollment = await firstValueFrom(this.api.dropAllEnrollmentSubjects(this.buildPayload(student.id)));
      this.mergeEnrollment(enrollment);
      this.successMessage = 'All non-credited subjects were marked as dropped.';
      this.errorMessage = '';
      await this.reloadChecklist();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to drop all non-credited subjects right now.');
      this.successMessage = '';
    }
  }

  protected async saveDrops(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    try {
      const matchingCurrent = this.currentEnrollmentForStudent(student.id);
      const request = matchingCurrent?.status === 'DRAFT'
        ? this.api.updateEnrollmentChecklist({ enrollment_id: matchingCurrent.id, ...this.buildPayload(student.id) })
        : this.api.saveEnrollmentDraft(this.buildPayload(student.id));
      const enrollment = await firstValueFrom(request);
      this.mergeEnrollment(enrollment);
      this.successMessage = 'Dropped and selected subjects were saved successfully.';
      this.errorMessage = '';
      await this.reloadChecklist();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to save the checklist changes right now.');
      this.successMessage = '';
    }
  }

  protected async validatePrerequisites(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    const localValidation = this.localValidationSummary();
    this.validationSummary = localValidation;

    try {
      const serverValidation = await firstValueFrom(this.api.validateEnrollmentSelection(student.id, this.currentFilterPayload()));
      if (!serverValidation.valid && localValidation.valid) {
        this.validationSummary = serverValidation;
      }
    } catch {
      // Keep local validation visible when the saved draft is not yet aligned with the current unsaved checklist.
    }

    if (this.validationSummary?.valid) {
      this.successMessage = 'Prerequisite validation passed for the current checklist.';
      this.errorMessage = '';
    } else {
      this.errorMessage = this.validationSummary?.issues[0] ?? 'Some selected subjects still need adjustment.';
      this.successMessage = '';
    }
  }

  protected async computeUnits(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    const localUnits = this.localUnitSummary();
    this.unitSummary = localUnits;

    try {
      const serverUnits = await firstValueFrom(this.api.computeEnrollmentUnits(student.id, this.currentFilterPayload()));
      if (this.currentEnrollmentForStudent(student.id)) {
        this.unitSummary = serverUnits;
      }
    } catch {
      // Fall back to the local unit computation when the current draft is not saved yet.
    }

    if (this.unitSummary?.valid) {
      this.successMessage = `Total units computed successfully: ${this.unitSummary.total_units}.`;
      this.errorMessage = '';
    } else {
      this.errorMessage = this.unitSummary?.message ?? 'Unable to compute units.';
      this.successMessage = '';
    }
  }

  protected async finalize(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    await this.validatePrerequisites();
    await this.computeUnits();

    const validationError = this.finalizeValidation();
    if (validationError) {
      this.errorMessage = validationError;
      this.successMessage = '';
      return;
    }

    try {
      const enrollment = await firstValueFrom(this.api.finalizeStudentEnrollment(student.id, this.buildPayload(student.id)));
      this.mergeEnrollment(enrollment);
      this.successMessage = 'Enrollment finalized and locked successfully.';
      this.errorMessage = '';
      await this.reloadChecklist();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to finalize the enrollment right now.');
      this.successMessage = '';
    }
  }

  protected async sendToRegistrar(): Promise<void> {
    const enrollment = this.enrollmentForStudent(this.selectedStudentId());
    if (!enrollment) {
      return;
    }

    try {
      const record = await firstValueFrom(this.api.sendEnrollmentToRegistrar(enrollment.id));
      this.registrarRecords = [...this.registrarRecords.filter((item) => item.id !== record.id), record];
      this.successMessage = 'Finalized enrollment was sent to registrar and is now pending review.';
      this.errorMessage = '';
      this.loadPageData();
      await this.reloadChecklist();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to send this enrollment to registrar right now.');
      this.successMessage = '';
    }
  }

  protected canSendToRegistrar(): boolean {
    const enrollment = this.currentEnrollmentForStudent(this.selectedStudentId());
    return enrollment?.status === 'FINALIZED';
  }

  protected isLocked(): boolean {
    return this.locked;
  }

  protected enrollmentStatusLabel(): string {
    const enrollment = this.currentEnrollmentForStudent(this.selectedStudentId());
    return enrollment?.status ?? 'Not Saved';
  }

  protected registrarStatusLabel(): string {
    return this.registrarRecordForStudent(this.selectedStudentId())?.review_status ?? 'not sent';
  }

  protected studentStatusLabel(student: Student): string {
    return student.status ?? 'pending';
  }

  protected courseName(student: Student): string {
    return this.courses.find((course) => course.id === student.course_id)?.course_name ?? 'Unassigned';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected semesterLabel(value: string | null | undefined): string {
    return value === 'Second Semester' ? '2nd Sem' : value === 'Summer' ? 'Summer' : '1st Sem';
  }

  protected statusLabel(status: SubjectPlanItem['status']): string {
    return ({
      credited: 'Credited',
      selected: 'Enrolled',
      dropped: 'Dropped',
      not_credited: 'Not Credited',
    } as const)[status];
  }

  protected validityLabel(item: SubjectPlanItem): string {
    if (item.status === 'credited') {
      return 'Credited';
    }

    if (item.status === 'not_credited') {
      return 'Retake Required';
    }

    if (item.can_enroll === false) {
      return 'Prereq Missing';
    }

    return 'Eligible';
  }

  protected prerequisiteCodes(item: SubjectPlanItem): string {
    return item.missing_prerequisites?.map((prerequisite) => prerequisite.subject_code).join(', ') ?? '';
  }

  protected toNullableNumber(value: string): number | null {
    return value ? Number(value) : null;
  }

  protected validationSummaryMessage(): string {
    if (!this.validationSummary) {
      return 'Run prerequisite validation before finalizing enrollment.';
    }

    return this.validationSummary.valid
      ? `${this.validationSummary.selected_subjects} selected subject(s) passed prerequisite checks.`
      : `${this.validationSummary.issues.length} issue(s) need adjustment before finalization.`;
  }

  protected unitSummaryMessage(): string {
    if (!this.unitSummary) {
      return 'Run total-unit computation before finalizing enrollment.';
    }

    return this.unitSummary.message;
  }

  protected validationIssuesText(): string {
    return this.validationSummary?.issues?.join(' ') ?? '';
  }

  private buildPayload(studentId: number) {
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    return {
      student_id: studentId,
      course_id,
      year_level,
      semester: semester ?? 'First Semester',
      school_year: school_year ?? '2026-2027',
      assignments: this.subjectPlan.map((item) => ({
        subject_id: item.id,
        checked: item.checked,
        status: item.status,
        section_id: item.status === 'selected' ? item.section_id ?? null : null,
        term: item.status === 'selected' ? item.term ?? null : null,
        room: item.room ?? null,
      })),
    };
  }

  private finalizeValidation(): string | null {
    if (this.validationSummary && !this.validationSummary.valid) {
      return this.validationSummary.issues[0] ?? 'Prerequisite validation failed.';
    }

    if (this.unitSummary && !this.unitSummary.valid) {
      return this.unitSummary.message;
    }

    const selected = this.subjectPlan.filter((item) => item.status === 'selected' || item.status === 'credited');
    if (!selected.length) {
      return 'Select at least one subject before finalizing enrollment.';
    }

    const blocked = selected.find((item) => item.status === 'selected' && item.can_enroll === false);
    if (blocked) {
      return `Remove blocked subject ${blocked.subject_code} before finalizing enrollment.`;
    }

    const missingSection = selected.find((item) => item.status === 'selected' && !item.section_id);
    if (missingSection) {
      return `Assign a section for ${missingSection.subject_code} before finalizing enrollment.`;
    }

    return null;
  }

  private enrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    return this.enrollments.find((enrollment) => enrollment.student_id === studentId) ?? null;
  }

  private currentEnrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    const semester = this.reviewForm.controls.semester.value;
    const schoolYear = this.reviewForm.controls.school_year.value;

    return this.enrollments
      .filter((enrollment) =>
        enrollment.student_id === studentId
        && (!semester || enrollment.semester === semester)
        && (!schoolYear || enrollment.school_year === schoolYear))
      .sort((a, b) => b.id - a.id)[0] ?? null;
  }

  private latestEnrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    return this.enrollments
      .filter((enrollment) => enrollment.student_id === studentId)
      .sort((a, b) => b.id - a.id)[0] ?? this.enrollmentForStudent(studentId);
  }

  private registrarRecordForStudent(studentId: number | null | undefined): RegistrarRecord | null {
    return this.registrarRecords.find((record) => record.student_id === studentId) ?? null;
  }

  private mergeEnrollment(enrollment: Enrollment): void {
    this.enrollments = [...this.enrollments.filter((item) => item.id !== enrollment.id), enrollment].sort((a, b) => b.id - a.id);
  }

  private normalizeSemester(value: string | null | undefined): 'First Semester' | 'Second Semester' | 'Summer' {
    return value === 'Second Semester' || value === 'Summer' ? value : 'First Semester';
  }

  private refreshLocalValidationState(): void {
    this.validationSummary = this.localValidationSummary();
    this.unitSummary = this.localUnitSummary();
  }

  private currentFilterPayload(): {
    semester: string;
    school_year: string;
    course_id?: number | null;
    year_level?: number | null;
  } {
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    return {
      semester: semester ?? 'First Semester',
      school_year: school_year ?? '2026-2027',
      course_id,
      year_level,
    };
  }

  private localValidationSummary(): EnrollmentValidationResponse {
    const selectedSubjects = this.subjectPlan.filter((item) => item.status === 'selected' || item.status === 'credited');
    const issues: string[] = [];

    if (!selectedSubjects.length) {
      issues.push('Select at least one subject before validating enrollment.');
    }

    selectedSubjects.forEach((item) => {
      if (item.status === 'selected' && item.missing_prerequisites?.length) {
        issues.push(`${item.subject_code} is missing prerequisite(s): ${this.prerequisiteCodes(item)}.`);
      }

      if (item.status === 'selected' && !item.section_id) {
        issues.push(`Assign a section for ${item.subject_code} before finalizing enrollment.`);
      }

      if (item.status === 'selected' && !item.term) {
        issues.push(`Assign a term for ${item.subject_code} before finalizing enrollment.`);
      }
    });

    return {
      valid: issues.length === 0,
      issues,
      selected_subjects: selectedSubjects.length,
      blocked_subjects: this.subjectPlan
        .filter((item) => item.status === 'selected' && item.can_enroll === false)
        .map((item) => ({
          subject_id: item.id,
          subject_code: item.subject_code,
          subject_name: item.subject_name,
        })),
    };
  }

  private localUnitSummary(): EnrollmentUnitsResponse {
    const totalUnits = this.totalUnits();
    return {
      total_units: totalUnits,
      valid: totalUnits > 0 && totalUnits <= 30,
      minimum_units: 1,
      maximum_units: 30,
      message: totalUnits > 30
        ? 'The current unit load exceeds the 30-unit cap.'
        : (totalUnits > 0 ? 'The current unit load is within the allowed range.' : 'No selected subjects yet.'),
    };
  }
}
