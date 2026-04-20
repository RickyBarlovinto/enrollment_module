import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import {
  Course,
  Enrollment,
  EnrollmentUnitsResponse,
  EnrollmentValidationResponse,
  Student,
  SubjectPlanItem,
} from '../../core/models';
import { SubjectChecklistModalComponent } from '../../modals/subject-checklist-modal/subject-checklist-modal.component';

@Component({
  selector: 'app-subject-evaluation-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, SubjectChecklistModalComponent],
  template: `
    <section class="records-page">
      <header class="hero-card">
        <div>
          <p class="eyebrow">Subject Evaluation</p>
          <h2>Checklist by Year Level and School Year</h2>
          <p>Select a student to load the proper checklist, add available subjects, drop subjects, and save the evaluation with validations.</p>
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
            <p class="eyebrow">Checklist Queue</p>
            <h3>Subject Evaluation Table</h3>
          </div>
          <span class="record-chip">Records: {{ filteredStudents().length }}</span>
        </div>

        <div class="loading-card" *ngIf="loading(); else tableState">
          <div class="spinner"></div>
          <p>Loading student list...</p>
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
                  <td>{{ displayStudentType(student.student_type) }}</td>
                  <td><span class="pill" [class.valid]="student.status === 'enrolled' || student.status === 'active'" [class.warning]="student.status === 'pending'">{{ student.status }}</span></td>
                  <td><button type="button" class="primary-button" (click)="openChecklist(student)">Evaluate Subjects</button></td>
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

      <app-subject-checklist-modal
        *ngIf="checklistOpen()"
        [student]="selectedStudent()"
        [courses]="courses()"
        [reviewForm]="reviewForm"
        [subjectPlan]="subjectPlan()"
        [locked]="locked()"
        [loading]="modalLoading()"
        [loadingMessage]="modalLoadingMessage()"
        [error]="modalError()"
        [success]="modalSuccess()"
        [totalUnits]="totalUnits()"
        [validationSummary]="validationSummary()"
        [unitSummary]="unitSummary()"
        (close)="closeChecklist()"
        (reload)="reloadChecklist()"
        (selectAll)="selectAllAvailable()"
        (dropAll)="dropAll()"
        (save)="saveChanges()"
        (toggleSubject)="toggleSubject($event.item, $event.checked)"
        (setStatus)="setStatus($event.item, $event.status)"
        (setSection)="setSection($event.item, $event.value)"
        (setTerm)="setTerm($event.item, $event.value)"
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
    .pill.valid { background:#dcf4e6; color:#15734d; }
    .pill.warning { background:#fff3dd; color:#b77911; }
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
export class SubjectEvaluationPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly courses = signal<Course[]>([]);
  protected readonly students = signal<Student[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly loading = signal(true);
  protected readonly pageError = signal('');
  protected readonly pageSuccess = signal('');
  protected readonly searchTerm = signal('');
  protected readonly activeType = signal<'all' | 'new' | 'old' | 'transferee'>('all');
  protected readonly selectedStudent = signal<Student | null>(null);
  protected readonly checklistOpen = signal(false);
  protected readonly subjectPlan = signal<SubjectPlanItem[]>([]);
  protected readonly locked = signal(false);
  protected readonly modalLoading = signal(false);
  protected readonly modalLoadingMessage = signal('Loading subject checklist...');
  protected readonly modalError = signal('');
  protected readonly modalSuccess = signal('');
  protected readonly validationSummary = signal<EnrollmentValidationResponse | null>(null);
  protected readonly unitSummary = signal<EnrollmentUnitsResponse | null>(null);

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

  constructor() {
    void this.loadPageData();
  }

  protected setType(type: 'all' | 'new' | 'old' | 'transferee'): void {
    this.activeType.set(type);
  }

  protected async openChecklist(student: Student): Promise<void> {
    const latestEnrollment = this.latestEnrollmentForStudent(student.id);
    this.selectedStudent.set(student);
    this.checklistOpen.set(true);
    this.modalLoadingMessage.set('Loading subject checklist...');
    this.reviewForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: this.normalizeSemester(latestEnrollment?.semester),
      school_year: latestEnrollment?.school_year ?? '2026-2027',
    });
    await this.reloadChecklist();
  }

  protected closeChecklist(): void {
    this.checklistOpen.set(false);
    this.modalError.set('');
    this.modalSuccess.set('');
  }

  protected async reloadChecklist(): Promise<void> {
    const student = this.selectedStudent();
    const { course_id, year_level, semester, school_year } = this.reviewForm.getRawValue();
    if (!student || !course_id || !year_level || !semester || !school_year) {
      this.subjectPlan.set([]);
      return;
    }

    this.modalLoading.set(true);
    this.modalLoadingMessage.set('Loading subject checklist...');
    try {
      const response = await firstValueFrom(
        this.api.getStudentSubjectPlan(student.id, semester, school_year, course_id, year_level),
      );
      this.subjectPlan.set(response.subjects.map((item: SubjectPlanItem) => ({ ...item })));
      this.locked.set(Boolean(response.locked));
      this.validationSummary.set(this.localValidationSummary());
      this.unitSummary.set(this.localUnitSummary());
      this.modalError.set('');
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to load the filtered subjects for this student.'));
      this.modalSuccess.set('');
    } finally {
      this.modalLoading.set(false);
    }
  }

  protected toggleSubject(item: SubjectPlanItem, checked: boolean): void {
    if (this.locked() || item.status === 'credited') {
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
    this.subjectPlan.set([...this.subjectPlan()]);
  }

  protected setStatus(item: SubjectPlanItem, status: SubjectPlanItem['status']): void {
    if (this.locked()) {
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
    this.subjectPlan.set([...this.subjectPlan()]);
  }

  protected setSection(item: SubjectPlanItem, value: string): void {
    item.section_id = value ? Number(value) : null;
    this.subjectPlan.set([...this.subjectPlan()]);
    this.refreshLocalValidationState();
  }

  protected setTerm(item: SubjectPlanItem, value: string): void {
    item.term = (value || null) as SubjectPlanItem['term'];
    this.subjectPlan.set([...this.subjectPlan()]);
    this.refreshLocalValidationState();
  }

  protected async selectAllAvailable(): Promise<void> {
    if (this.locked()) {
      return;
    }

    this.modalLoadingMessage.set('Adding available subjects...');
    this.modalLoading.set(true);
    await this.pauseForEffect();

    this.subjectPlan().forEach((item) => {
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

    this.subjectPlan.set([...this.subjectPlan()]);
    this.refreshLocalValidationState();
    this.modalSuccess.set('Available subjects were added to the checklist.');
    this.modalError.set('');
    this.modalLoading.set(false);
  }

  protected async dropAll(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    this.modalLoadingMessage.set('Dropping selected subjects...');
    this.modalLoading.set(true);
    this.subjectPlan().forEach((item) => {
      if (item.status !== 'credited') {
        item.status = 'dropped';
        item.checked = false;
        item.section_id = null;
      }
    });
    this.subjectPlan.set([...this.subjectPlan()]);

    try {
      const enrollment = await firstValueFrom(this.api.dropAllEnrollmentSubjects(this.buildPayload(student.id)));
      this.mergeEnrollment(enrollment);
      this.modalSuccess.set('All non-credited subjects were marked as dropped.');
      this.modalError.set('');
      await this.reloadChecklist();
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to drop all non-credited subjects right now.'));
    } finally {
      this.modalLoading.set(false);
    }
  }

  protected async saveChanges(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    this.modalLoadingMessage.set('Saving checklist changes...');
    this.modalLoading.set(true);
    try {
      const matchingCurrent = this.currentEnrollmentForStudent(student.id);
      const request = matchingCurrent?.status === 'DRAFT'
        ? this.api.updateEnrollmentChecklist({ enrollment_id: matchingCurrent.id, ...this.buildPayload(student.id) })
        : this.api.saveEnrollmentDraft(this.buildPayload(student.id));
      const enrollment = await firstValueFrom(request);
      this.mergeEnrollment(enrollment);
      this.modalSuccess.set('Dropped and selected subjects were saved successfully.');
      this.pageSuccess.set(`Subject checklist saved for ${student.full_name}.`);
      this.modalError.set('');
      await this.reloadChecklist();
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to save the checklist changes right now.'));
      this.modalSuccess.set('');
    } finally {
      this.modalLoading.set(false);
    }
  }

  protected async validatePrerequisites(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    const localValidation = this.localValidationSummary();
    this.validationSummary.set(localValidation);

    try {
      const serverValidation = await firstValueFrom(this.api.validateEnrollmentSelection(student.id, this.currentFilterPayload()));
      if (!serverValidation.valid && localValidation.valid) {
        this.validationSummary.set(serverValidation);
      }
    } catch {
      // Keep the local validation visible when the draft is not yet saved.
    }

    if (this.validationSummary()?.valid) {
      this.modalSuccess.set('Prerequisite validation passed for the current checklist.');
      this.modalError.set('');
    } else {
      this.modalError.set(this.validationSummary()?.issues[0] ?? 'Some selected subjects still need adjustment.');
      this.modalSuccess.set('');
    }
  }

  protected async computeUnits(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    const localUnits = this.localUnitSummary();
    this.unitSummary.set(localUnits);

    try {
      const serverUnits = await firstValueFrom(this.api.computeEnrollmentUnits(student.id, this.currentFilterPayload()));
      if (this.currentEnrollmentForStudent(student.id)) {
        this.unitSummary.set(serverUnits);
      }
    } catch {
      // Fall back to local computation when the draft is not yet saved.
    }

    if (this.unitSummary()?.valid) {
      this.modalSuccess.set(`Total units computed successfully: ${this.unitSummary()?.total_units}.`);
      this.modalError.set('');
    } else {
      this.modalError.set(this.unitSummary()?.message ?? 'Unable to compute units.');
      this.modalSuccess.set('');
    }
  }

  protected courseName(student: Student): string {
    return this.courses().find((course) => course.id === student.course_id)?.course_name ?? 'Unassigned';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected displayStudentType(type: Student['student_type']): string {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  protected trackStudent = (_: number, student: Student): number => student.id;

  private async loadPageData(): Promise<void> {
    try {
      const [courses, students, enrollments] = await Promise.all([
        firstValueFrom(this.api.getCourses()),
        firstValueFrom(this.api.getStudents()),
        firstValueFrom(this.api.getEnrollments()),
      ]);
      this.courses.set(courses);
      this.students.set(students);
      this.enrollments.set(enrollments);
      this.pageError.set('');
    } catch (error) {
      this.pageError.set(apiErrorMessage(error, 'Unable to load the subject evaluation workspace right now.'));
    } finally {
      this.loading.set(false);
    }
  }

  private pauseForEffect(duration = 240): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, duration));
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

  private refreshLocalValidationState(): void {
    this.validationSummary.set(this.localValidationSummary());
    this.unitSummary.set(this.localUnitSummary());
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
    const selectedSubjects = this.subjectPlan().filter((item) => item.status === 'selected' || item.status === 'credited');
    const issues: string[] = [];

    if (!selectedSubjects.length) {
      issues.push('Select at least one subject before validating enrollment.');
    }

    selectedSubjects.forEach((item) => {
      const prerequisites = item.missing_prerequisites?.map((prerequisite) => prerequisite.subject_code).join(', ') ?? '';

      if (item.status === 'selected' && item.missing_prerequisites?.length) {
        issues.push(`${item.subject_code} is missing prerequisite(s): ${prerequisites}.`);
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
      blocked_subjects: this.subjectPlan()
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
