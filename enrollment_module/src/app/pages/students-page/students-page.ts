import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import { Course, Enrollment, RegistrarRecord, Student, SubjectPlanItem } from '../../core/models';
import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';

type EnrollmentAction = 'draft' | 'finalize';

@Component({
  selector: 'app-students-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header class="hero">
        <p class="kicker">Enrollment Checklist</p>
        <h2>Review submitted students and finalize their enrollment load.</h2>
        <p>Students are created from the landing page. This module now focuses on edit/delete, add subjects, drop subjects, prerequisite validation, total units, and finalization.</p>
      </header>

      <p class="msg ok" *ngIf="successMessage">{{ successMessage }}</p>
      <p class="msg err" *ngIf="errorMessage">{{ errorMessage }}</p>

      <section class="layout">
        <aside class="card">
          <div class="head">
            <div>
              <p class="kicker">Submitted Students</p>
              <h3>Enrollment queue</h3>
            </div>
          </div>

          <form class="filters" [formGroup]="filterForm">
            <label class="full"><span>Search</span><input formControlName="search" type="text" placeholder="Search by student name or student ID" /></label>
            <button class="ghost" type="button" (click)="clearFilters()">Clear</button>
          </form>

          <p class="flow-note" *ngIf="activeAlert() as alert">
            Showing <strong>{{ alertLabel(alert) }}</strong> records from dashboard alerts.
          </p>

          <div class="student-list">
            <button *ngFor="let student of filteredStudents" type="button" class="student-item" [class.active]="selectedStudentId()===student.id" (click)="reviewStudent(student)">
              <div class="row">
                <strong>{{ student.full_name }}</strong>
                <span class="pill" [class]="'tone-' + studentTone(student.status)">{{ student.status }}</span>
              </div>
              <span>{{ student.student_number }}</span>
              <small>{{ courseName(student) }} • {{ yearLevelLabel(student.year_level) }} • {{ enrollmentForStudent(student.id)?.total_units ?? 0 }} units</small>
            </button>
            <p class="empty" *ngIf="!filteredStudents.length">No students matched the current filters.</p>
          </div>
        </aside>

        <section class="workspace" *ngIf="selectedStudent() as student; else emptyWorkspace">
          <section class="card">
            <div class="head">
              <div>
                <p class="kicker">Selected Student</p>
                <h3>{{ student.full_name }}</h3>
                <p>{{ student.student_number }} • {{ courseName(student) }} • {{ yearLevelLabel(student.year_level) }}</p>
              </div>
              <div class="row">
                <span class="pill" [class]="'tone-' + studentTone(student.status)">Student: {{ student.status }}</span>
                <span class="pill tone-slate">Registrar: {{ selectedRegistrarRecord()?.review_status ?? 'not sent' }}</span>
              </div>
            </div>

            <div class="stats">
              <article><span>Total Units</span><strong>{{ selectedUnits() }}</strong></article>
              <article><span>Checked Subjects</span><strong>{{ checkedSubjectCount() }}</strong></article>
              <article><span>Blocked Subjects</span><strong>{{ blockedSubjectCount() }}</strong></article>
            </div>

            <div class="workflow-grid">
              <article class="workflow-card">
                <span>Checklist state</span>
                <strong>{{ enrollmentStageLabel() }}</strong>
                <small>{{ enrollmentStageNote() }}</small>
              </article>
              <article class="workflow-card">
                <span>Registrar handoff</span>
                <strong>{{ registrarStageLabel() }}</strong>
                <small>{{ registrarStageNote() }}</small>
              </article>
              <article class="workflow-card">
                <span>Loaded checklist</span>
                <strong>{{ reviewForm.controls.semester.value }} / {{ reviewForm.controls.year_level.value }}{{ ordinalSuffix(reviewForm.controls.year_level.value ?? 1) }} Year</strong>
                <small>Subjects below are filtered by the selected course, year level, and semester.</small>
              </article>
            </div>

            <div class="actions">
              <button class="ghost" type="button" (click)="toggleEditMode()">{{ editingStudent() ? 'Close Editor' : 'Edit Student' }}</button>
              <button class="danger" type="button" (click)="deleteStudent(student.id)">Delete Student</button>
            </div>

            <form *ngIf="editingStudent()" class="edit-grid" [formGroup]="editForm" (ngSubmit)="saveStudentEdits()">
              <label><span>Full Name</span><input formControlName="full_name" type="text" /></label>
              <label><span>Email</span><input formControlName="email" type="email" /></label>
              <label><span>Contact</span><input formControlName="contact_number" type="text" /></label>
              <label><span>Gender</span><select formControlName="gender"><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></label>
              <label><span>Course</span><select formControlName="course_id"><option [ngValue]="null">Select course</option><option *ngFor="let course of courses" [ngValue]="course.id">{{ course.course_name }}</option></select></label>
              <label><span>Year Level</span><select formControlName="year_level"><option [ngValue]="1">1st Year</option><option [ngValue]="2">2nd Year</option><option [ngValue]="3">3rd Year</option><option [ngValue]="4">4th Year</option></select></label>
              <label><span>Status</span><select formControlName="status"><option value="active">Active</option><option value="enrolled">Enrolled</option><option value="pending">Pending</option><option value="inactive">Inactive</option><option value="with_balance">With Balance</option></select></label>
              <label><span>Type</span><select formControlName="student_type"><option value="new">New</option><option value="old">Old</option><option value="transferee">Transferee</option></select></label>
              <label><span>Balance</span><input formControlName="outstanding_balance" type="number" min="0" /></label>
              <label><span>Pending Requirements</span><input formControlName="pending_requirements_count" type="number" min="0" /></label>
              <label><span>Documents</span><select formControlName="documents_complete"><option [ngValue]="true">Complete</option><option [ngValue]="false">Incomplete</option></select></label>
              <label><span>Birthdate</span><input formControlName="birthdate" type="date" /></label>
              <label class="full"><span>Address</span><textarea formControlName="address" rows="3"></textarea></label>
              <div class="actions full">
                <button class="primary" type="submit" [disabled]="editForm.invalid">Save Student</button>
                <button class="ghost" type="button" (click)="cancelStudentEdits()">Cancel</button>
              </div>
            </form>
          </section>

          <section class="card function-board">
            <div class="head">
              <div>
                <p class="kicker">Checklist Setup</p>
                <h3>Enrollment controls</h3>
              </div>
            </div>

            <form class="edit-grid" [formGroup]="reviewForm">
              <label><span>Course</span><select formControlName="course_id" (change)="loadSubjectPlan()"><option [ngValue]="null">Select course</option><option *ngFor="let course of courses" [ngValue]="course.id">{{ course.course_name }}</option></select></label>
              <label><span>Year Level</span><select formControlName="year_level" (change)="loadSubjectPlan()"><option [ngValue]="1">1st Year</option><option [ngValue]="2">2nd Year</option><option [ngValue]="3">3rd Year</option><option [ngValue]="4">4th Year</option></select></label>
              <label><span>Semester</span><select formControlName="semester" (change)="loadSubjectPlan()"><option value="First Semester">First Semester</option><option value="Second Semester">Second Semester</option><option value="Summer">Summer</option></select></label>
              <label><span>School Year</span><input formControlName="school_year" type="text" (change)="loadSubjectPlan()" /></label>
            </form>

            <div class="action-grid">
              <button class="ghost wide-button" type="button" (click)="selectAllAvailable()">Add All Available</button>
              <button class="ghost wide-button" type="button" (click)="dropAllSubjects()">Drop All</button>
              <button class="ghost wide-button" type="button" (click)="saveSubjectPlan('draft')">Save Draft</button>
              <button class="primary wide-button" type="button" (click)="saveSubjectPlan('finalize')">Finalize Enrollment</button>
              <button class="ghost wide-button" type="button" (click)="sendToRegistrar()">Send to Registrar</button>
            </div>

            <div class="function-guide">
              <article class="guide-card">
                <strong>Add All Available</strong>
                <span>Checks all subjects for the selected year level and semester, except blocked prerequisite subjects and credited subjects.</span>
              </article>
              <article class="guide-card">
                <strong>Drop All</strong>
                <span>Marks all non-credited subjects as dropped so the checklist resets quickly.</span>
              </article>
              <article class="guide-card">
                <strong>Save Draft</strong>
                <span>Saves the current checklist as a draft, even if some sections are still incomplete.</span>
              </article>
              <article class="guide-card">
                <strong>Finalize Enrollment</strong>
                <span>Validates prerequisites and sections, computes total units, and locks the checklist as ready for registrar forwarding.</span>
              </article>
              <article class="guide-card">
                <strong>Send to Registrar</strong>
                <span>Sends the finalized enrollment to the registrar queue with pending review status for final confirmation.</span>
              </article>
            </div>

            <p class="flow-note">
              Subjects shown below depend on the selected <strong>course</strong>, <strong>year level</strong>,
              <strong>semester</strong>, and <strong>school year</strong>.
            </p>
          </section>

          <section class="card function-board" *ngIf="subjectPlan.length; else noPlan">
            <div class="head">
              <div>
                <p class="kicker">Core Functions</p>
                <h3>Subject checklist</h3>
              </div>
            </div>

            <p class="flow-note" *ngIf="isTransfereeSelected()">
              For transferees, use the checklist to review which subjects are already <strong>credited</strong> and
              which are still <strong>not taken</strong> before finalizing.
            </p>

            <div class="table-wrap">
              <table class="subject-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Units</th>
                    <th>Credited</th>
                    <th>Not Taken</th>
                    <th>Include</th>
                    <th>Drop</th>
                    <th>Section</th>
                    <th>Remarks</th>
                    <th>Functions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of subjectPlan">
                    <td>
                      <strong>{{ item.subject_code }}</strong><br />
                      <small>{{ item.subject_name }}</small>
                    </td>
                    <td>{{ item.units }}</td>
                    <td>
                      <input
                        type="checkbox"
                        [checked]="item.status === 'credited'"
                        (change)="setCreditedStatus(item, $any($event.target).checked)"
                      />
                    </td>
                    <td><input type="checkbox" [checked]="item.status !== 'credited' && !item.checked" disabled /></td>
                    <td>
                      <input
                        type="checkbox"
                        [checked]="item.checked"
                        [disabled]="item.status==='credited' || item.can_enroll===false"
                        (change)="toggleSubject(item, $any($event.target).checked)"
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        [checked]="item.status !== 'credited' && !item.checked"
                        [disabled]="item.status === 'credited'"
                        (change)="setDroppedStatus(item, $any($event.target).checked)"
                      />
                    </td>
                    <td>
                      <select
                        [value]="item.section_id ?? ''"
                        [disabled]="!item.checked || item.status==='credited' || item.can_enroll===false"
                        (change)="setSubjectSection(item, toNullableNumber($any($event.target).value))"
                      >
                        <option value="">Select section</option>
                        <option *ngFor="let section of item.available_sections" [value]="section.id">
                          {{ section.section_code }}{{ section.room ? ' • ' + section.room : '' }}
                        </option>
                      </select>
                    </td>
                    <td>
                      <span class="pill" [class]="'tone-' + subjectStatusTone(item)">{{ subjectStatusLabel(item) }}</span>
                      <p class="table-note" *ngIf="item.missing_prerequisites?.length">{{ prerequisiteCodes(item) }}</p>
                    </td>
                    <td>
                      <div class="table-actions">
                        <button class="ghost" type="button" (click)="toggleSubject(item, true)" [disabled]="item.checked || item.can_enroll===false || item.status==='credited'">Add</button>
                        <button class="ghost" type="button" (click)="setCreditedStatus(item, true)" [disabled]="item.status==='credited'">Credit</button>
                        <button class="danger" type="button" (click)="dropSubject(item)" [disabled]="!item.checked || item.status==='credited'">Drop</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="card" *ngIf="selectedRegistrarRecord() as record">
            <div class="head">
              <div>
                <p class="kicker">Registrar Review</p>
                <h3>Approval controls</h3>
              </div>
            </div>
            <p>{{ record.review_status }} • {{ record.status }} • {{ record.total_units }} total units</p>
            <div class="actions">
              <button class="ghost" type="button" (click)="approveRegistrar()">Approve</button>
              <button class="danger" type="button" (click)="rejectRegistrar()">Reject</button>
            </div>
          </section>
        </section>

        <ng-template #emptyWorkspace>
          <section class="card empty">
            <p class="kicker">Enrollment Workspace</p>
            <h3>Select a submitted student to start the checklist workflow.</h3>
          </section>
        </ng-template>

        <ng-template #noPlan>
          <section class="card empty">
            <p class="kicker">Subject Checklist</p>
            <h3>No subject plan loaded yet.</h3>
            <p>Pick the course, year, semester, and school year first.</p>
          </section>
        </ng-template>
      </section>
    </section>
  `,
  styles: `
    :host { display:block; }
    .page, .workspace, .student-list { display:grid; gap:1.25rem; }
    .layout { display:grid; grid-template-columns:minmax(280px,360px) 1fr; gap:1.25rem; align-items:start; }
    .hero, .card { border-radius:24px; border:1px solid rgba(18,49,79,.08); box-shadow:0 18px 36px rgba(17,41,63,.08); }
    .hero { padding:1.65rem; background:linear-gradient(135deg, rgba(17,57,90,.98), rgba(25,97,136,.94)); color:#f4fbff; }
    .card { padding:1.4rem; background:linear-gradient(180deg, rgba(255,255,255,.98), rgba(245,250,255,.96)); }
    .function-board { gap:1.2rem; }
    .kicker { margin:0; text-transform:uppercase; letter-spacing:.08em; font-size:.78rem; font-weight:700; }
    .hero h2, .card h3 { margin:.4rem 0 .5rem; }
    .msg { margin:0; padding:.95rem 1rem; border-radius:16px; font-weight:600; }
    .ok { background:#dff3e8; color:#116149; }
    .err { background:#ffe8ec; color:#9f2436; }
    .head, .row, .actions { display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; }
    .filters, .edit-grid { display:grid; gap:1rem; }
    .filters { grid-template-columns:minmax(0, 1fr) auto; align-items:end; }
    .edit-grid { grid-template-columns:repeat(2, minmax(0,1fr)); }
    .full { grid-column:1 / -1; }
    label { display:grid; gap:.45rem; color:#35506d; }
    input, select, textarea, button { font:inherit; }
    input, select, textarea { width:100%; padding:.9rem 1rem; border-radius:14px; border:1px solid #c9d8e8; background:#fff; }
    .primary, .ghost, .danger, .student-item { border:0; border-radius:14px; font-weight:700; }
    .primary, .ghost, .danger { padding:.9rem 1.05rem; cursor:pointer; }
    .wide-button { min-height:48px; }
    .primary { background:#12314f; color:#fff; }
    .ghost { background:#e8f0f8; color:#12314f; }
    .danger { background:#ffe8ec; color:#9f2436; }
    .student-item { display:grid; gap:.5rem; text-align:left; padding:1.05rem; border:1px solid rgba(18,49,79,.08); background:rgba(255,255,255,.82); color:#173553; }
    .student-item.active { box-shadow:0 14px 24px rgba(17,41,63,.12); border-color:rgba(18,49,79,.2); }
    .student-item span, .student-item small, .card p { color:#5d7793; }
    .stats, .workflow-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px,1fr)); gap:1rem; }
    .stats article { padding:1.1rem; border-radius:18px; border:1px solid rgba(18,49,79,.08); background:rgba(255,255,255,.82); }
    .stats span, .stats small { color:#5d7793; }
    .stats strong { display:block; font-size:1.8rem; color:#173553; }
    .workflow-card { padding:1rem 1.1rem; border-radius:18px; border:1px solid rgba(18,49,79,.08); background:rgba(241,247,253,.72); display:grid; gap:.35rem; }
    .workflow-card span, .workflow-card small { color:#5d7793; }
    .workflow-card strong { color:#173553; font-size:1.05rem; }
    .pill { display:inline-flex; align-items:center; justify-content:center; padding:.3rem .7rem; border-radius:999px; font-size:.76rem; font-weight:700; text-transform:capitalize; }
    .check { display:flex; align-items:flex-start; gap:.75rem; color:#173553; }
    .check input { width:18px; height:18px; margin-top:.1rem; accent-color:#14395a; }
    .tone-enrolled { background:rgba(29,138,92,.14); color:#1d8a5c; }
    .tone-pending { background:rgba(224,146,33,.14); color:#c77d0c; }
    .tone-danger { background:rgba(201,69,69,.14); color:#c94545; }
    .tone-warning { background:#fff3d6; color:#aa6a00; }
    .tone-slate, .tone-active, .tone-inactive, .tone-with_balance, .tone-neutral, .tone-credited { background:rgba(113,133,153,.14); color:#648099; }
    .warn { margin:0; padding:.9rem 1rem; border-radius:14px; background:#fff5df; color:#95630e; }
    .action-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px,1fr)); gap:.9rem; margin-top:.35rem; }
    .compact-grid { grid-template-columns:repeat(2, minmax(0,1fr)); width:min(100%, 360px); }
    .subject-grid { display:grid; gap:1rem; }
    .subject-card { padding:1.15rem; gap:.85rem; }
    .subject-tools { display:grid; grid-template-columns:minmax(220px, 1fr) auto; gap:1rem; align-items:end; }
    .function-guide { display:grid; grid-template-columns:repeat(auto-fit, minmax(180px,1fr)); gap:.85rem; }
    .guide-card { display:grid; gap:.35rem; padding:1rem; border-radius:18px; border:1px solid rgba(18,49,79,.08); background:rgba(255,255,255,.78); }
    .guide-card strong { color:#173553; }
    .guide-card span, .flow-note, .table-note { color:#5d7793; line-height:1.5; }
    .flow-note { margin:0; }
    .table-wrap { overflow:auto; border-radius:18px; border:1px solid rgba(18,49,79,.08); background:rgba(255,255,255,.82); }
    .subject-table { width:100%; border-collapse:collapse; min-width:900px; }
    .subject-table th, .subject-table td { padding:1rem .85rem; border-bottom:1px solid #e3ecf5; text-align:left; vertical-align:top; }
    .subject-table th { color:#35506d; background:rgba(241,247,253,.92); font-size:.82rem; text-transform:uppercase; letter-spacing:.05em; }
    .subject-table td small { color:#5d7793; }
    .subject-table input[type='checkbox'] { width:18px; height:18px; accent-color:#14395a; }
    .subject-table select { min-width:180px; }
    .table-actions { display:grid; gap:.55rem; }
    .table-note { margin:.45rem 0 0; font-size:.82rem; }
    .empty { color:#5d7793; }
    @media (max-width: 1200px) { .layout { grid-template-columns:1fr; } }
    @media (max-width: 900px) { .edit-grid, .subject-tools, .compact-grid { grid-template-columns:1fr; width:100%; } }
  `,
})
export class StudentsPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmDialog = inject(ConfirmationDialogService);

  protected readonly filterForm = this.formBuilder.group({
    search: [''],
  });

  protected readonly reviewForm = this.formBuilder.group({
    course_id: [null as number | null, Validators.required],
    year_level: [1, Validators.required],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer', Validators.required],
    school_year: ['2026-2027', Validators.required],
  });

  protected readonly editForm = this.formBuilder.group({
    full_name: ['', Validators.required],
    course_id: [null as number | null],
    year_level: [1, Validators.required],
    email: ['', [Validators.required, Validators.email]],
    contact_number: ['', Validators.required],
    gender: ['Male', Validators.required],
    status: ['pending', Validators.required],
    student_type: ['new' as 'new' | 'old' | 'transferee', Validators.required],
    outstanding_balance: [0, [Validators.required, Validators.min(0)]],
    documents_complete: [true, Validators.required],
    pending_requirements_count: [0, [Validators.required, Validators.min(0)]],
    birthdate: ['', Validators.required],
    address: ['', Validators.required],
  });

  protected courses: Course[] = [];
  protected students: Student[] = [];
  protected enrollments: Enrollment[] = [];
  protected registrarRecords: RegistrarRecord[] = [];
  protected subjectPlan: SubjectPlanItem[] = [];
  protected successMessage = '';
  protected errorMessage = '';

  protected readonly selectedStudentId = signal<number | null>(null);
  protected readonly editingStudent = signal(false);
  protected readonly activeAlert = signal<'pending_requirements' | 'with_balance' | 'not_enrolled' | null>(null);
  protected readonly selectedStudent = computed(() => this.students.find((student) => student.id === this.selectedStudentId()) ?? null);
  protected readonly selectedEnrollment = computed(() => this.enrollmentForStudent(this.selectedStudentId()));
  protected readonly selectedRegistrarRecord = computed(() => this.registrarRecordForStudent(this.selectedStudentId()));
  protected readonly selectedUnits = computed(() => this.subjectPlan.reduce((sum, item) => item.checked && item.status !== 'credited' ? sum + Number(item.units) : sum, 0));
  protected readonly checkedSubjectCount = computed(() => this.subjectPlan.filter((item) => item.checked).length);
  protected readonly blockedSubjectCount = computed(() => this.subjectPlan.filter((item) => item.can_enroll === false).length);

  constructor() {
    this.loadPageData();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.filterForm.patchValue({
        search: params.get('search') ?? '',
      }, { emitEvent: false });
      const alert = params.get('alert');
      this.activeAlert.set(alert === 'pending_requirements' || alert === 'with_balance' || alert === 'not_enrolled' ? alert : null);
    });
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
        const current = this.selectedStudent();
        if (current) {
          const fresh = this.students.find((item) => item.id === current.id);
          if (fresh) this.patchEditForm(fresh);
        }
      },
      error: (error) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to load students, enrollments, and registrar data.');
      },
    });
  }

  protected get filteredStudents(): Student[] {
    const search = this.filterForm.controls.search.value?.trim().toLowerCase() ?? '';
    const activeAlert = this.activeAlert();
    return this.students.filter((student) => {
      const matchesSearch = !search || [student.full_name, student.student_number].some((value) => String(value).toLowerCase().includes(search));
      return matchesSearch && this.matchesAlert(student, activeAlert);
    });
  }

  protected reviewStudent(student: Student): void {
    this.selectedStudentId.set(student.id);
    this.editingStudent.set(false);
    this.patchEditForm(student);
    this.reviewForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: this.normalizeSemester(this.enrollmentForStudent(student.id)?.semester),
      school_year: this.enrollmentForStudent(student.id)?.school_year ?? '2026-2027',
    });
    void this.loadSubjectPlan();
  }

  protected toggleEditMode(): void {
    const student = this.selectedStudent();
    if (!student) return;
    this.patchEditForm(student);
    this.editingStudent.update((value) => !value);
  }

  protected cancelStudentEdits(): void {
    const student = this.selectedStudent();
    if (!student) return;
    this.patchEditForm(student);
    this.editingStudent.set(false);
  }

  protected async saveStudentEdits(): Promise<void> {
    const student = this.selectedStudent();
    if (!student || this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      this.errorMessage = 'Please complete the student details before saving.';
      return;
    }
    try {
      const updated = await firstValueFrom(this.api.updateStudent(student.id, this.editForm.getRawValue()));
      this.students = this.students.map((item) => item.id === updated.id ? updated : item).sort((a, b) => a.full_name.localeCompare(b.full_name));
      this.patchEditForm(updated);
      this.reviewForm.patchValue({ course_id: updated.course_id ?? null, year_level: updated.year_level ?? 1 });
      this.editingStudent.set(false);
      this.successMessage = 'Student details updated successfully.';
      this.errorMessage = '';
      await this.loadSubjectPlan();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to save the student details right now.');
    }
  }

  protected async deleteStudent(id: number): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({ title: 'Delete Student', message: 'This will remove the student and related enrollment records. Continue?', confirmLabel: 'Delete Student', tone: 'danger' });
    if (!confirmed) return;
    this.api.deleteStudent(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.students = this.students.filter((student) => student.id !== id);
        this.enrollments = this.enrollments.filter((enrollment) => enrollment.student_id !== id);
        this.registrarRecords = this.registrarRecords.filter((record) => record.student_id !== id);
        if (this.selectedStudentId() === id) {
          this.selectedStudentId.set(null);
          this.editingStudent.set(false);
          this.subjectPlan = [];
        }
        this.successMessage = 'Student deleted successfully.';
        this.errorMessage = '';
      },
      error: (error) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to delete this student right now.');
      },
    });
  }

  protected async loadSubjectPlan(): Promise<void> {
    const studentId = this.selectedStudentId();
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    if (!studentId || !course_id || !year_level || !semester || !school_year) {
      this.subjectPlan = [];
      return;
    }
    try {
      const response = await firstValueFrom(this.api.getStudentSubjectPlan(studentId, semester, school_year, course_id, year_level));
      this.subjectPlan = response.subjects.map((item) => ({ ...item }));
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to load the subject checklist for this student.');
    }
  }

  protected toggleSubject(item: SubjectPlanItem, checked: boolean): void {
    if (checked && item.status === 'credited') {
      return;
    }

    item.checked = checked;
    item.status = checked ? 'pending' : 'not_credited';

    if (checked && !item.section_id && item.available_sections.length === 1) {
      item.section_id = item.available_sections[0].id;
    }

    if (!checked) {
      item.section_id = null;
    }
  }

  protected dropSubject(item: SubjectPlanItem): void {
    item.checked = false;
    item.status = 'not_credited';
    item.section_id = null;
  }

  protected setCreditedStatus(item: SubjectPlanItem, credited: boolean): void {
    if (credited) {
      item.checked = true;
      item.status = 'credited';
      item.section_id = null;
      return;
    }

    if (item.status === 'credited') {
      item.checked = false;
      item.status = 'not_credited';
    }
  }

  protected setDroppedStatus(item: SubjectPlanItem, dropped: boolean): void {
    if (dropped) {
      this.dropSubject(item);
      return;
    }

    if (item.status !== 'credited' && item.can_enroll !== false) {
      this.toggleSubject(item, true);
    }
  }

  protected selectAllAvailable(): void {
    this.subjectPlan.forEach((item) => {
      if (item.can_enroll !== false && item.status !== 'credited') {
        item.checked = true;
        item.status = 'pending';
        if (!item.section_id && item.available_sections.length === 1) {
          item.section_id = item.available_sections[0].id;
        }
      }
    });
  }

  protected dropAllSubjects(): void {
    this.subjectPlan.forEach((item) => {
      if (item.status !== 'credited') this.dropSubject(item);
    });
  }

  protected setSubjectSection(item: SubjectPlanItem, sectionId: number | null): void {
    item.section_id = sectionId;
  }

  protected async saveSubjectPlan(action: EnrollmentAction): Promise<void> {
    const student = this.selectedStudent();
    if (!student) return;

    if (action === 'finalize') {
      const finalizeError = this.finalizeValidationMessage();
      if (finalizeError) {
        this.errorMessage = finalizeError;
        this.successMessage = '';
        return;
      }
    }

    try {
      const enrollment = await firstValueFrom(this.api.saveStudentSubjectPlan(student.id, {
        course_id: this.reviewForm.controls.course_id.value,
        year_level: this.reviewForm.controls.year_level.value,
        semester: this.reviewForm.controls.semester.value ?? 'First Semester',
        school_year: this.reviewForm.controls.school_year.value ?? '2026-2027',
        enrollment_status: action === 'finalize' ? 'enrolled' : 'pending',
        assignments: this.subjectPlan.map((item) => ({
          subject_id: item.id,
          checked: item.checked,
          status: item.status === 'credited' ? 'credited' : item.checked ? 'pending' : 'not_credited',
          section_id: item.checked ? item.section_id ?? null : null,
          room: item.room ?? null,
        })),
      }));
      this.enrollments = [...this.enrollments.filter((item) => item.id !== enrollment.id), enrollment].sort((a, b) => b.id - a.id);
      this.successMessage = action === 'finalize'
        ? 'Enrollment finalized successfully. You can now send this checklist to registrar.'
        : 'Enrollment checklist draft saved successfully.';
      this.errorMessage = '';
      await this.loadSubjectPlan();
      this.loadPageData();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to save the subject checklist right now.');
    }
  }

  protected async sendToRegistrar(): Promise<void> {
    const student = this.selectedStudent();
    const enrollment = student ? this.enrollmentForStudent(student.id) : null;
    if (!enrollment) {
      this.errorMessage = 'Finalize or save the enrollment checklist first before sending it to registrar.';
      return;
    }
    if (enrollment.status !== 'enrolled') {
      this.errorMessage = 'Finalize the enrollment checklist first before sending it to registrar.';
      return;
    }
    try {
      const record = await firstValueFrom(this.api.sendEnrollmentToRegistrar(enrollment.id, {
        status: enrollment.status,
        review_status: 'pending',
      }));
      this.registrarRecords = [...this.registrarRecords.filter((item) => item.id !== record.id), record].sort((a, b) => b.id - a.id);
      this.successMessage = 'Enrollment was sent to registrar successfully and is now waiting for registrar confirmation.';
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to send the enrollment to registrar right now.');
    }
  }

  protected async approveRegistrar(): Promise<void> {
    const record = this.selectedRegistrarRecord();
    if (!record) return;
    try {
      const updated = await firstValueFrom(this.api.decideRegistrarStudent(record.id, { decision: 'approved' }));
      this.registrarRecords = [...this.registrarRecords.filter((item) => item.id !== updated.id), updated].sort((a, b) => b.id - a.id);
      this.successMessage = 'Registrar record approved successfully.';
      this.errorMessage = '';
      this.loadPageData();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to approve the registrar record.');
    }
  }

  protected async rejectRegistrar(): Promise<void> {
    const record = this.selectedRegistrarRecord();
    if (!record) return;
    try {
      const updated = await firstValueFrom(this.api.decideRegistrarStudent(record.id, { decision: 'rejected' }));
      this.registrarRecords = [...this.registrarRecords.filter((item) => item.id !== updated.id), updated].sort((a, b) => b.id - a.id);
      this.successMessage = 'Registrar record rejected successfully.';
      this.errorMessage = '';
      this.loadPageData();
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to reject the registrar record.');
    }
  }

  protected clearFilters(): void {
    this.filterForm.reset({ search: '' });
    this.activeAlert.set(null);
  }

  protected courseName(student: Student): string {
    return this.courses.find((course) => course.id === student.course_id)?.course_name ?? 'Unassigned';
  }

  protected prerequisiteCodes(item: SubjectPlanItem): string {
    return item.missing_prerequisites?.map((prerequisite) => prerequisite.subject_code).join(', ') ?? '';
  }

  protected toNullableNumber(value: string): number | null {
    return value ? Number(value) : null;
  }

  protected enrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    return this.enrollments.find((enrollment) => enrollment.student_id === studentId) ?? null;
  }

  protected registrarRecordForStudent(studentId: number | null | undefined): RegistrarRecord | null {
    return this.registrarRecords.find((record) => record.student_id === studentId) ?? null;
  }

  protected subjectStatusLabel(item: SubjectPlanItem): string {
    if (item.status === 'credited') return 'Credited';
    if (item.can_enroll === false) return 'Blocked';
    return item.checked ? 'Included' : 'Dropped';
  }

  protected subjectStatusTone(item: SubjectPlanItem): string {
    if (item.status === 'credited') return 'credited';
    if (item.can_enroll === false) return 'warning';
    return item.checked ? 'enrolled' : 'danger';
  }

  protected studentTone(status: string): string {
    return ({ enrolled: 'enrolled', pending: 'pending', active: 'active', inactive: 'inactive', with_balance: 'with_balance' } as Record<string, string>)[status] ?? 'neutral';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected isTransfereeSelected(): boolean {
    return this.selectedStudent()?.student_type === 'transferee';
  }

  protected alertLabel(alert: 'pending_requirements' | 'with_balance' | 'not_enrolled'): string {
    return ({
      pending_requirements: 'Pending Requirements',
      with_balance: 'With Balance',
      not_enrolled: 'Not Enrolled',
    } as const)[alert];
  }

  protected enrollmentStageLabel(): string {
    const enrollment = this.selectedEnrollment();

    if (!enrollment) {
      return 'Not Saved Yet';
    }

    return enrollment.status === 'enrolled' ? 'Finalized' : 'Draft Saved';
  }

  protected enrollmentStageNote(): string {
    const enrollment = this.selectedEnrollment();

    if (!enrollment) {
      return 'Use Save Draft or Finalize Enrollment after reviewing the checklist table.';
    }

    return enrollment.status === 'enrolled'
      ? `Finalized for ${enrollment.semester} ${enrollment.school_year}.`
      : `Draft saved for ${enrollment.semester} ${enrollment.school_year}.`;
  }

  protected registrarStageLabel(): string {
    const record = this.selectedRegistrarRecord();

    if (!record) {
      return 'Not Sent';
    }

    return record.review_status === 'pending'
      ? 'Waiting for Registrar'
      : record.review_status === 'approved'
        ? 'Registrar Approved'
        : 'Registrar Rejected';
  }

  protected registrarStageNote(): string {
    const record = this.selectedRegistrarRecord();

    if (!record) {
      return 'Use Send to Registrar after finalizing the enrollment checklist.';
    }

    return `Current registrar review status: ${record.review_status}.`;
  }

  protected ordinalSuffix(value: number): string {
    return ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[value] ?? 'th';
  }

  private finalizeValidationMessage(): string | null {
    const includedSubjects = this.subjectPlan.filter((item) => item.checked);

    if (!includedSubjects.length) {
      return 'Select at least one credited or included subject before finalizing enrollment.';
    }

    const missingSection = includedSubjects.find((item) => item.status !== 'credited' && !item.section_id);

    if (missingSection) {
      return `Assign a section for ${missingSection.subject_code} before finalizing enrollment.`;
    }

    const blockedSubject = includedSubjects.find((item) => item.status !== 'credited' && item.can_enroll === false);

    if (blockedSubject) {
      return `Remove blocked subject ${blockedSubject.subject_code} before finalizing enrollment.`;
    }

    return null;
  }

  private patchEditForm(student: Student): void {
    this.editForm.patchValue({
      full_name: student.full_name,
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      email: student.email,
      contact_number: student.contact_number,
      gender: student.gender,
      status: student.status,
      student_type: student.student_type,
      outstanding_balance: Number(student.outstanding_balance ?? 0),
      documents_complete: student.documents_complete,
      pending_requirements_count: student.pending_requirements_count,
      birthdate: student.birthdate?.slice(0, 10) ?? '',
      address: student.address,
    }, { emitEvent: false });
  }

  private matchesAlert(student: Student, alert: 'pending_requirements' | 'with_balance' | 'not_enrolled' | null): boolean {
    if (!alert) {
      return true;
    }

    if (alert === 'pending_requirements') {
      return Number(student.pending_requirements_count ?? 0) > 0;
    }

    if (alert === 'with_balance') {
      return Number(student.outstanding_balance ?? 0) > 0;
    }

    return student.status === 'pending' || student.status === 'inactive';
  }

  private normalizeSemester(value: string | null | undefined): 'First Semester' | 'Second Semester' | 'Summer' {
    return value === 'Second Semester' || value === 'Summer' ? value : 'First Semester';
  }
}
