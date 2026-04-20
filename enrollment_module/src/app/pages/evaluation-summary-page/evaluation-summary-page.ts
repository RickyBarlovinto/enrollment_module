import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';
import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import { Course, Enrollment, RegistrarRecord, Student, StudentProfile, SubjectPlanItem } from '../../core/models';
import { EnrollmentSummaryModalComponent } from '../../modals/enrollment-summary-modal/enrollment-summary-modal.component';

@Component({
  selector: 'app-evaluation-summary-page',
  standalone: true,
  imports: [CommonModule, FormsModule, EnrollmentSummaryModalComponent],
  template: `
    <section class="records-page">
      <header class="hero-card">
        <div>
          <p class="eyebrow">Enrollment Summary</p>
          <h2>Review, Save, Finalize, and Send to Registrar</h2>
          <p>Open the summary modal to see all student information, unit counts, academic record totals, and the current enrollment checklist before finalizing.</p>
        </div>
      </header>

      <p class="feedback success" *ngIf="pageSuccess()">{{ pageSuccess() }}</p>
      <p class="feedback error" *ngIf="pageError()">{{ pageError() }}</p>

      <section class="filter-shell">
        <label class="search-field">
          <span class="sr-only">Search students</span>
          <input [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)" type="text" placeholder="Search by student ID or student name" />
        </label>

        <div class="type-tabs">
          <button type="button" [class.active]="activeType() === 'all'" (click)="setType('all')">All</button>
          <button type="button" [class.active]="activeType() === 'new'" (click)="setType('new')">New</button>
          <button type="button" [class.active]="activeType() === 'old'" (click)="setType('old')">Old</button>
          <button type="button" [class.active]="activeType() === 'transferee'" (click)="setType('transferee')">Transferee</button>
        </div>
      </section>

      <section class="registry-card">
        <div class="registry-head">
          <div>
            <p class="eyebrow">Summary Queue</p>
            <h3>Enrollment Summary Table</h3>
          </div>
          <span class="record-chip">Records: {{ filteredStudents().length }}</span>
        </div>

        <div class="loading-card" *ngIf="loading(); else tableState">
          <div class="spinner"></div>
          <p>Loading summary queue...</p>
        </div>

        <ng-template #tableState>
          <div class="table-wrap" *ngIf="filteredStudents().length; else emptyState">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Year Level</th>
                  <th>Status</th>
                  <th>Registrar</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let student of filteredStudents(); trackBy: trackStudent">
                  <td>{{ student.full_name }}</td>
                  <td>{{ student.student_number }}</td>
                  <td>{{ courseName(student) }}</td>
                  <td>{{ yearLevelLabel(student.year_level) }}</td>
                  <td><span class="pill">{{ enrollmentStatusLabel(student.id) }}</span></td>
                  <td><span class="pill muted">{{ registrarStatusLabel(student.id) }}</span></td>
                  <td><button type="button" class="primary-button" (click)="openSummary(student)">Open Summary</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-template>
      </section>

      <ng-template #emptyState>
        <section class="empty-card">
          <h3>No students matched the current filter.</h3>
          <p>Try another search term or switch the type filter.</p>
        </section>
      </ng-template>

      <app-enrollment-summary-modal
        *ngIf="summaryOpen()"
        [student]="selectedStudent()"
        [profile]="profile()"
        [subjectPlan]="subjectPlan()"
        [loading]="modalLoading()"
        [loadingMessage]="modalLoadingMessage()"
        [locked]="locked()"
        [error]="modalError()"
        [success]="modalSuccess()"
        [totalUnits]="totalUnits()"
        [selectedCount]="selectedCount()"
        [droppedCount]="droppedCount()"
        [creditedCount]="creditedCount()"
        [enrollmentStatus]="enrollmentStatusLabel(selectedStudent()?.id)"
        [registrarStatus]="registrarStatusLabel(selectedStudent()?.id)"
        [canSendRegistrar]="canSendToRegistrar()"
        (close)="closeSummary()"
      />
    </section>
  `,
  styles: `
    :host { display:block; }
    .records-page { display:grid; gap:1.35rem; }
    .hero-card, .registry-card, .empty-card, .loading-card {
      border:1px solid rgba(26,67,110,.12);
      border-radius:30px;
      background:linear-gradient(180deg, rgba(255,255,255,.98), rgba(247,250,255,.96));
      box-shadow:0 20px 40px rgba(31,69,109,.08);
      padding:1.5rem;
    }
    .hero-card h2, .registry-card h3 { margin:.45rem 0; color:#102f4d; }
    .hero-card p:not(.eyebrow) { margin:0; color:#5b7390; }
    .eyebrow { margin:0; color:#2c6eff; text-transform:uppercase; letter-spacing:.12em; font-size:.76rem; font-weight:800; }
    .filter-shell, .registry-head { display:flex; gap:1rem; align-items:center; flex-wrap:wrap; justify-content:space-between; }
    .search-field { flex:1 1 420px; }
    .search-field input { width:100%; padding:1rem 1.05rem; border-radius:18px; border:1px solid #d9e5f3; background:#fff; color:#173654; }
    .type-tabs { display:flex; gap:.4rem; padding:.4rem; border-radius:20px; background:#fff; border:1px solid #d7e4f1; }
    .type-tabs button, .primary-button { border:0; border-radius:16px; padding:.9rem 1.1rem; font-weight:800; cursor:pointer; font:inherit; }
    .type-tabs button { background:transparent; color:#8a97ab; min-width:82px; }
    .type-tabs button.active { background:linear-gradient(135deg, #2f6eff, #1f57df); color:#fff; }
    .record-chip, .pill { display:inline-flex; align-items:center; justify-content:center; padding:.48rem .85rem; border-radius:999px; font-weight:800; background:#edf3fa; color:#5c7490; }
    .pill.muted { background:#eef2f6; color:#50667c; }
    .table-wrap { overflow:auto; }
    .data-table { width:100%; border-collapse:collapse; }
    .data-table th, .data-table td { padding:.95rem .8rem; border-bottom:1px solid #e6edf6; text-align:left; vertical-align:top; }
    .data-table th { color:#8194ab; font-size:.78rem; text-transform:uppercase; letter-spacing:.08em; }
    .primary-button { background:linear-gradient(135deg, #2f6eff, #1f57df); color:#fff; }
    .feedback { margin:0; padding:1rem 1.1rem; border-radius:18px; font-weight:700; }
    .feedback.success { background:#ddf6e7; color:#146f4b; }
    .feedback.error { background:#ffe7ec; color:#b3344b; }
    .empty-card, .loading-card { text-align:center; color:#5c7490; }
    .loading-card { display:grid; place-items:center; gap:.75rem; min-height:220px; }
    .spinner { width:42px; height:42px; border-radius:50%; border:4px solid #dbe8f7; border-top-color:#2b6eff; animation:spin .8s linear infinite; }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
    @keyframes spin { to { transform:rotate(360deg); } }
    @media (max-width: 720px) { .filter-shell { flex-direction:column; align-items:stretch; } }
  `,
})
export class EvaluationSummaryPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly confirmationDialog = inject(ConfirmationDialogService);

  protected readonly courses = signal<Course[]>([]);
  protected readonly students = signal<Student[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly registrarRecords = signal<RegistrarRecord[]>([]);
  protected readonly loading = signal(true);
  protected readonly pageError = signal('');
  protected readonly pageSuccess = signal('');
  protected readonly searchTerm = signal('');
  protected readonly activeType = signal<'all' | 'new' | 'old' | 'transferee'>('all');
  protected readonly selectedStudent = signal<Student | null>(null);
  protected readonly summaryOpen = signal(false);
  protected readonly profile = signal<StudentProfile | null>(null);
  protected readonly subjectPlan = signal<SubjectPlanItem[]>([]);
  protected readonly modalLoading = signal(false);
  protected readonly modalLoadingMessage = signal('Loading enrollment summary...');
  protected readonly modalError = signal('');
  protected readonly modalSuccess = signal('');
  protected readonly locked = signal(false);

  protected readonly reviewForm = this.formBuilder.group({
    course_id: [null as number | null, Validators.required],
    year_level: [1, Validators.required],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer', Validators.required],
    school_year: ['2026-2027', Validators.required],
  });

  protected readonly filteredStudents = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    return this.students().filter((student) => {
      const matchesType = this.activeType() === 'all' || student.student_type === this.activeType();
      const matchesSearch = !search
        || student.full_name.toLowerCase().includes(search)
        || student.student_number.toLowerCase().includes(search)
        || String(student.id).includes(search);
      return matchesType && matchesSearch;
    });
  });

  protected readonly totalUnits = computed(() =>
    this.subjectPlan().reduce((sum, item) => item.status === 'selected' ? sum + Number(item.units) : sum, 0),
  );

  protected readonly selectedCount = computed(() => this.subjectPlan().filter((item) => item.status === 'selected').length);
  protected readonly droppedCount = computed(() => this.subjectPlan().filter((item) => item.status === 'dropped').length);
  protected readonly creditedCount = computed(() => this.subjectPlan().filter((item) => item.status === 'credited').length);

  constructor() {
    void this.loadPageData();
  }

  protected setType(type: 'all' | 'new' | 'old' | 'transferee'): void {
    this.activeType.set(type);
  }

  protected async openSummary(student: Student): Promise<void> {
    const latestEnrollment = this.latestEnrollmentForStudent(student.id);
    this.selectedStudent.set(student);
    this.summaryOpen.set(true);
    this.modalLoadingMessage.set('Opening enrollment summary...');
    this.reviewForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: this.normalizeSemester(latestEnrollment?.semester),
      school_year: latestEnrollment?.school_year ?? '2026-2027',
    });
    await this.reloadSummary();
  }

  protected closeSummary(): void {
    this.summaryOpen.set(false);
    this.modalError.set('');
    this.modalSuccess.set('');
  }

  protected async reloadSummary(): Promise<void> {
    const student = this.selectedStudent();
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    if (!student || !course_id || !year_level || !semester || !school_year) {
      return;
    }

    this.modalLoading.set(true);
    this.modalLoadingMessage.set('Loading enrollment summary...');
    try {
      const [profile, plan] = await Promise.all([
        firstValueFrom(this.api.getStudent(student.id)),
        firstValueFrom(this.api.getStudentSubjectPlan(student.id, semester, school_year, course_id, year_level)),
      ]);
      this.profile.set(profile);
      this.subjectPlan.set(plan.subjects.map((item: SubjectPlanItem) => ({ ...item })));
      this.locked.set(Boolean(plan.locked));
      this.modalError.set('');
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to load the enrollment summary right now.'));
    } finally {
      this.modalLoading.set(false);
    }
  }

  protected async saveDraft(): Promise<void> {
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
      this.modalSuccess.set('Enrollment data was saved successfully.');
      this.pageSuccess.set(`Enrollment draft saved for ${student.full_name}.`);
      await this.reloadSummary();
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to save the enrollment draft right now.'));
    }
  }

  protected async finalize(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    const approved = await this.confirmationDialog.confirm({
      title: 'Finalize Enrollment',
      message: `Finalize the enrollment for ${student.full_name}? This will lock the current checklist.`,
      confirmLabel: 'Finalize',
      cancelLabel: 'Cancel',
    });

    if (!approved) {
      return;
    }

    try {
      const enrollment = await firstValueFrom(this.api.finalizeStudentEnrollment(student.id, this.buildPayload(student.id)));
      this.mergeEnrollment(enrollment);
      this.modalSuccess.set('Enrollment finalized successfully.');
      this.pageSuccess.set(`Enrollment finalized for ${student.full_name}.`);
      await this.reloadSummary();
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to finalize the enrollment right now.'));
    }
  }

  protected async sendToRegistrar(): Promise<void> {
    const student = this.selectedStudent();
    const enrollment = this.currentEnrollmentForStudent(student?.id);
    if (!student || !enrollment) {
      return;
    }

    try {
      const record = await firstValueFrom(this.api.sendEnrollmentToRegistrar(enrollment.id));
      this.registrarRecords.set([...this.registrarRecords().filter((item) => item.id !== record.id), record]);
      this.modalSuccess.set('Finalized enrollment was sent to registrar successfully.');
      this.pageSuccess.set(`Enrollment sent to registrar for ${student.full_name}.`);
      await this.reloadSummary();
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to send this enrollment to registrar right now.'));
    }
  }

  protected canSendToRegistrar(): boolean {
    const enrollment = this.currentEnrollmentForStudent(this.selectedStudent()?.id);
    return enrollment?.status === 'FINALIZED';
  }

  protected enrollmentStatusLabel(studentId: number | null | undefined): string {
    return this.currentEnrollmentForStudent(studentId)?.status ?? 'Not Saved';
  }

  protected registrarStatusLabel(studentId: number | null | undefined): string {
    return this.registrarRecords().find((record) => record.student_id === studentId)?.review_status ?? 'not sent';
  }

  protected courseName(student: Student): string {
    return this.courses().find((course) => course.id === student.course_id)?.course_name ?? 'Unassigned';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected trackStudent = (_: number, student: Student): number => student.id;

  private async loadPageData(): Promise<void> {
    try {
      const [courses, students, enrollments, registrarRecords] = await Promise.all([
        firstValueFrom(this.api.getCourses()),
        firstValueFrom(this.api.getStudents()),
        firstValueFrom(this.api.getEnrollments()),
        firstValueFrom(this.api.getRegistrarStudents()),
      ]);
      this.courses.set(courses);
      this.students.set(students);
      this.enrollments.set(enrollments);
      this.registrarRecords.set(registrarRecords);
      this.pageError.set('');
    } catch (error) {
      this.pageError.set(apiErrorMessage(error, 'Unable to load the enrollment summary workspace right now.'));
    } finally {
      this.loading.set(false);
    }
  }

  private buildPayload(studentId: number) {
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    return {
      student_id: studentId,
      course_id,
      year_level,
      semester: semester ?? 'First Semester',
      school_year: school_year ?? '2026-2027',
      assignments: this.subjectPlan().map((item) => ({
        subject_id: item.id,
        checked: item.checked,
        status: item.status,
        section_id: item.status === 'selected' ? item.section_id ?? null : null,
        term: item.status === 'selected' ? item.term ?? null : null,
        room: item.room ?? null,
      })),
    };
  }

  private currentEnrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    const semester = this.reviewForm.controls.semester.value;
    const schoolYear = this.reviewForm.controls.school_year.value;

    return this.enrollments()
      .filter((enrollment) =>
        enrollment.student_id === studentId
        && (!semester || enrollment.semester === semester)
        && (!schoolYear || enrollment.school_year === schoolYear))
      .sort((a, b) => b.id - a.id)[0] ?? null;
  }

  private latestEnrollmentForStudent(studentId: number | null | undefined): Enrollment | null {
    return this.enrollments()
      .filter((enrollment) => enrollment.student_id === studentId)
      .sort((a, b) => b.id - a.id)[0] ?? null;
  }

  private mergeEnrollment(enrollment: Enrollment): void {
    this.enrollments.set([...this.enrollments().filter((item) => item.id !== enrollment.id), enrollment].sort((a, b) => b.id - a.id));
  }

  private normalizeSemester(value: string | null | undefined): 'First Semester' | 'Second Semester' | 'Summer' {
    return value === 'Second Semester' || value === 'Summer' ? value : 'First Semester';
  }
}
