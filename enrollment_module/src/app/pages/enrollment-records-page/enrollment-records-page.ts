import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';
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
import { EvaluateSubjectsModalComponent } from '../../modals/evaluate-subjects-modal/evaluate-subjects-modal.component';
import { ReviewRecordModalComponent } from '../../modals/review-record-modal/review-record-modal.component';
import { SummaryModalComponent } from '../../modals/summary-modal/summary-modal.component';

@Component({
  selector: 'app-enrollment-records-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ReviewRecordModalComponent,
    EvaluateSubjectsModalComponent,
    SummaryModalComponent,
  ],
  template: `
    <section class="records-page">
      <header class="hero-card">
        <div>
          <p class="eyebrow">Enrollment Workflow</p>
          <h2>Enrollment Records</h2>
          <p>Review student records, evaluate subjects, and open the enrollment summary from one place.</p>
        </div>
      </header>

      <p class="feedback success" *ngIf="pageSuccess()">{{ pageSuccess() }}</p>
      <p class="feedback error" *ngIf="pageError()">{{ pageError() }}</p>

      <section class="filter-shell">
        <label class="search-field">
          <span class="sr-only">Search students</span>
          <input
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            type="text"
            placeholder="Search by student ID or name"
          />
        </label>

        <div class="type-tabs" role="tablist" aria-label="Student type filters">
          <button type="button" [class.active]="activeType() === 'all'" (click)="setType('all')">All</button>
          <button type="button" [class.active]="activeType() === 'new'" (click)="setType('new')">New</button>
          <button type="button" [class.active]="activeType() === 'old'" (click)="setType('old')">Old</button>
          <button type="button" [class.active]="activeType() === 'transferee'" (click)="setType('transferee')">Transferee</button>
        </div>
      </section>

      <section class="summary-grid">
        <article>
          <span>Total Students</span>
          <strong>{{ stats().totalStudents }}</strong>
        </article>
        <article>
          <span>Evaluated Records</span>
          <strong>{{ stats().evaluatedStudents }}</strong>
        </article>
        <article>
          <span>Active Enrollments</span>
          <strong>{{ stats().activeEnrollments }}</strong>
        </article>
      </section>

      <section class="registry-card">
        <div class="registry-head">
          <div>
            <p class="eyebrow">Student Registry</p>
            <h3>Review and Evaluation Table</h3>
          </div>
          <span class="record-chip">Records: {{ filteredStudents().length }}</span>
        </div>

        <div class="loading-card" *ngIf="loading(); else registryTable">
          <div class="spinner"></div>
          <p>Loading student records...</p>
        </div>

        <ng-template #registryTable>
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
                  <th>Units</th>
                  <th>Dropped</th>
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
                  <td>
                    <span class="pill" [class.valid]="recordStatus(student.id) === 'FINALIZED'" [class.warning]="recordStatus(student.id) === 'PENDING'">
                      {{ recordStatus(student.id) }}
                    </span>
                  </td>
                  <td>{{ studentUnits(student.id) }}</td>
                  <td>{{ droppedSubjectsCount(student.id) }}</td>
                  <td>
                    <div class="actions">
                      <button type="button" class="secondary-button" (click)="openReviewModal(student)" [disabled]="rowActionLoading() === student.id">
                        {{ rowActionLoading() === student.id && rowActionType() === 'review' ? 'Loading...' : 'Review Record' }}
                      </button>
                      <button type="button" class="secondary-button" (click)="openSubjectModal(student)" [disabled]="rowActionLoading() === student.id">
                        {{ rowActionLoading() === student.id && rowActionType() === 'subjects' ? 'Loading...' : 'Evaluate Subjects' }}
                      </button>
                      <button type="button" class="primary-button" (click)="openSummaryModal(student)" [disabled]="rowActionLoading() === student.id">
                        {{ rowActionLoading() === student.id && rowActionType() === 'summary' ? 'Loading...' : 'Open Summary' }}
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-template>
      </section>

      <ng-template #emptyState>
        <section class="empty-card">
          <h3>No students matched the current filter.</h3>
          <p>Try another search term or switch the student type filter.</p>
        </section>
      </ng-template>

      <app-review-record-modal
        *ngIf="activeModal() === 'review'"
        [profile]="profile()"
        [loading]="profileLoading()"
        [error]="modalError()"
        (close)="closeModal()"
      />

      <app-evaluate-subjects-modal
        *ngIf="activeModal() === 'subjects'"
        [evaluation]="evaluation()"
        [termForm]="termForm"
        [selectionMap]="selectionMap()"
        [selectedUnitTotal]="selectedUnitTotal()"
        [loading]="evaluationLoading()"
        [busy]="workflowBusy()"
        [error]="modalError()"
        [success]="modalSuccess()"
        (close)="closeModal()"
        (reload)="reloadEvaluation()"
        (saveSelection)="assignSelection()"
        (subjectToggled)="toggleSubject($event.item, $event.checked)"
      />

      <app-summary-modal
        *ngIf="activeModal() === 'summary'"
        [evaluation]="evaluation()"
        [termForm]="termForm"
        [selectionMap]="selectionMap()"
        [selectedUnitTotal]="selectedUnitTotal()"
        [summary]="summary()"
        [confirmed]="confirmed()"
        [loading]="evaluationLoading()"
        [busy]="workflowBusy()"
        [error]="modalError()"
        [success]="modalSuccess()"
        (close)="closeModal()"
        (reload)="reloadEvaluation()"
        (generateSummary)="generateSummary()"
        (confirmEnrollment)="confirmEnrollment()"
        (subjectToggled)="toggleSubject($event.item, $event.checked)"
        (sectionChanged)="setSection($event.subjectId, $event.value)"
      />
    </section>
  `,
  styles: `
    :host {
      display: block;
    }

    .records-page {
      display: grid;
      gap: 1.35rem;
    }

    .hero-card,
    .registry-card,
    .summary-grid article,
    .empty-card,
    .loading-card {
      border: 1px solid rgba(26, 67, 110, 0.12);
      border-radius: 30px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(247, 250, 255, 0.96));
      box-shadow: 0 20px 40px rgba(31, 69, 109, 0.08);
    }

    .hero-card,
    .registry-card,
    .empty-card,
    .loading-card {
      padding: 1.5rem;
    }

    .hero-card h2,
    .registry-card h3 {
      margin: 0.45rem 0;
      color: #102f4d;
    }

    .hero-card p:not(.eyebrow) {
      margin: 0;
      color: #5b7390;
    }

    .eyebrow {
      margin: 0;
      color: #2c6eff;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 0.76rem;
      font-weight: 800;
    }

    .feedback {
      margin: 0;
      padding: 1rem 1.1rem;
      border-radius: 18px;
      font-weight: 700;
    }

    .feedback.success {
      background: #ddf6e7;
      color: #146f4b;
    }

    .feedback.error {
      background: #ffe7ec;
      color: #b3344b;
    }

    .filter-shell,
    .registry-head,
    .actions {
      display: flex;
      gap: 1rem;
      align-items: center;
      flex-wrap: wrap;
    }

    .filter-shell,
    .registry-head {
      justify-content: space-between;
    }

    .search-field {
      flex: 1 1 420px;
    }

    .search-field input {
      width: 100%;
      padding: 1rem 1.05rem;
      border-radius: 18px;
      border: 1px solid #d9e5f3;
      background: #fff;
      color: #173654;
    }

    .type-tabs {
      display: flex;
      gap: 0.4rem;
      padding: 0.4rem;
      border-radius: 20px;
      background: #fff;
      border: 1px solid #d7e4f1;
    }

    .type-tabs button,
    .primary-button,
    .secondary-button {
      border: 0;
      border-radius: 16px;
      padding: 0.9rem 1.1rem;
      font-weight: 800;
      cursor: pointer;
      font: inherit;
    }

    .type-tabs button {
      background: transparent;
      color: #8a97ab;
      min-width: 82px;
    }

    .type-tabs button.active {
      background: linear-gradient(135deg, #2f6eff, #1f57df);
      color: #fff;
    }

    .summary-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .summary-grid article {
      display: grid;
      gap: 0.35rem;
      padding: 1rem;
    }

    .summary-grid span {
      color: #8194ab;
    }

    .summary-grid strong {
      font-size: 1.55rem;
      color: #102f4d;
    }

    .record-chip,
    .pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.48rem 0.85rem;
      border-radius: 999px;
      font-weight: 800;
      background: #edf3fa;
      color: #5c7490;
    }

    .pill.valid {
      background: #dcf4e6;
      color: #15734d;
    }

    .pill.warning {
      background: #fff3dd;
      color: #b77911;
    }

    .table-wrap {
      overflow: auto;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
    }

    .data-table th,
    .data-table td {
      padding: 0.95rem 0.8rem;
      border-bottom: 1px solid #e6edf6;
      text-align: left;
      vertical-align: top;
    }

    .data-table th {
      color: #8194ab;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .actions {
      justify-content: flex-start;
    }

    .primary-button {
      background: linear-gradient(135deg, #2f6eff, #1f57df);
      color: #fff;
    }

    .secondary-button {
      background: #fff;
      color: #2454c5;
      border: 1px solid #cfe0ff;
    }

    .empty-card,
    .loading-card {
      text-align: center;
      color: #5c7490;
    }

    .loading-card {
      display: grid;
      place-items: center;
      gap: 0.75rem;
      min-height: 240px;
    }

    .spinner {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 4px solid #dbe8f7;
      border-top-color: #2b6eff;
      animation: spin 0.8s linear infinite;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 960px) {
      .summary-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 720px) {
      .filter-shell {
        flex-direction: column;
        align-items: stretch;
      }

      .actions {
        width: 100%;
      }

      .actions button {
        flex: 1 1 100%;
      }
    }
  `,
})
export class EnrollmentRecordsPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly confirmationDialog = inject(ConfirmationDialogService);

  protected readonly searchTerm = signal('');
  protected readonly activeType = signal<'all' | 'new' | 'old' | 'transferee'>('all');
  protected readonly students = signal<Student[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly loading = signal(true);
  protected readonly pageError = signal('');
  protected readonly pageSuccess = signal('');

  protected readonly activeModal = signal<'review' | 'subjects' | 'summary' | null>(null);
  protected readonly selectedStudent = signal<Student | null>(null);
  protected readonly profile = signal<StudentProfile | null>(null);
  protected readonly evaluation = signal<SubjectEvaluationResponse | null>(null);
  protected readonly summary = signal<EnrollmentWorkflowResult | null>(null);
  protected readonly confirmed = signal<EnrollmentWorkflowResult | null>(null);
  protected readonly profileLoading = signal(false);
  protected readonly evaluationLoading = signal(false);
  protected readonly workflowBusy = signal(false);
  protected readonly rowActionLoading = signal<number | null>(null);
  protected readonly rowActionType = signal<'review' | 'subjects' | 'summary' | null>(null);
  protected readonly modalError = signal('');
  protected readonly modalSuccess = signal('');
  protected readonly selectionMap = signal<Record<number, { selected: boolean; section_id: number | null }>>({});

  protected readonly termForm = this.formBuilder.group({
    course_id: [null as number | null],
    year_level: [1],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer'],
    school_year: [this.currentSchoolYear()],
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

  protected readonly stats = computed(() => ({
    totalStudents: this.students().length,
    evaluatedStudents: this.students().filter((student) => Boolean(this.latestEnrollment(student.id))).length,
    activeEnrollments: this.enrollments().filter((enrollment) => ['enrolled', 'active'].includes(enrollment.status)).length,
  }));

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
    void this.loadRegistryData();
  }

  protected setType(type: 'all' | 'new' | 'old' | 'transferee'): void {
    this.activeType.set(type);
  }

  protected courseName(student: Student): string {
    return student.course?.course_name ?? 'Unassigned course';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected displayStudentType(type: Student['student_type']): string {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  protected studentUnits(studentId: number): number {
    return this.latestEnrollment(studentId)?.total_units ?? 0;
  }

  protected droppedSubjectsCount(studentId: number): number {
    return this.enrollments()
      .filter((enrollment) => enrollment.student_id === studentId)
      .flatMap((enrollment) => enrollment.enrollment_subjects ?? [])
      .filter((item) => item.status === 'dropped')
      .length;
  }

  protected recordStatus(studentId: number): 'FINALIZED' | 'PENDING' {
    return this.latestEnrollment(studentId)?.status === 'FINALIZED' ? 'FINALIZED' : 'PENDING';
  }

  protected async openReviewModal(student: Student): Promise<void> {
    this.rowActionLoading.set(student.id);
    this.rowActionType.set('review');
    this.selectedStudent.set(student);
    this.activeModal.set('review');
    this.profile.set(null);
    this.modalError.set('');
    this.modalSuccess.set('');
    this.profileLoading.set(true);

    try {
      const profile = await firstValueFrom(this.api.getStudent(student.id));
      this.profile.set(profile);
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to load the student profile right now.'));
    } finally {
      this.profileLoading.set(false);
      this.rowActionLoading.set(null);
      this.rowActionType.set(null);
    }
  }

  protected async openSubjectModal(student: Student): Promise<void> {
    this.rowActionLoading.set(student.id);
    this.rowActionType.set('subjects');
    this.activeModal.set('subjects');
    await this.prepareEvaluation(student);
    this.rowActionLoading.set(null);
    this.rowActionType.set(null);
  }

  protected async openSummaryModal(student: Student): Promise<void> {
    this.rowActionLoading.set(student.id);
    this.rowActionType.set('summary');
    this.activeModal.set('summary');
    await this.prepareEvaluation(student);
    this.rowActionLoading.set(null);
    this.rowActionType.set(null);
  }

  protected closeModal(): void {
    this.activeModal.set(null);
    this.modalError.set('');
    this.modalSuccess.set('');
    this.workflowBusy.set(false);
    this.rowActionLoading.set(null);
    this.rowActionType.set(null);
  }

  protected async reloadEvaluation(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    await this.prepareEvaluation(student, true);
  }

  protected toggleSubject(item: SubjectEvaluationItem, checked: boolean): void {
    const current = { ...this.selectionMap() };
    current[item.subject_id] = {
      selected: checked,
      section_id: checked ? current[item.subject_id]?.section_id ?? item.selected_section_id ?? null : null,
    };
    this.selectionMap.set(current);
    this.summary.set(null);
    this.confirmed.set(null);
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

    this.workflowBusy.set(true);
    this.modalError.set('');

    try {
      await firstValueFrom(this.api.assignSubjects({
        student_id: student.id,
        subject_ids: this.selectedSubjectIds(),
        ...this.termForm.getRawValue(),
      }));
      this.modalSuccess.set('Selected checklist subjects were saved successfully.');
      this.pageSuccess.set(`Subject evaluation updated for ${student.full_name}.`);
      await this.loadRegistryData(false);
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to save the subject checklist right now.'));
    } finally {
      this.workflowBusy.set(false);
    }
  }

  protected async generateSummary(): Promise<void> {
    const student = this.selectedStudent();
    if (!student) {
      return;
    }

    this.workflowBusy.set(true);
    this.modalError.set('');

    try {
      const summary = await firstValueFrom(this.api.summarizeEnrollment({
        student_id: student.id,
        selected_subjects: this.selectedSubjectsPayload(),
        ...this.termForm.getRawValue(),
      }));
      this.summary.set(summary);
      this.confirmed.set(null);
      this.modalSuccess.set('Enrollment summary generated successfully.');
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to generate the enrollment summary right now.'));
    } finally {
      this.workflowBusy.set(false);
    }
  }

  protected async confirmEnrollment(): Promise<void> {
    const student = this.selectedStudent();
    if (!student || !this.summary()) {
      return;
    }

    const approved = await this.confirmationDialog.confirm({
      title: 'Confirm Enrollment',
      message: `Finalize the enrollment for ${student.full_name}? This will lock the current selection.`,
      confirmLabel: 'Confirm Enrollment',
      cancelLabel: 'Cancel',
    });

    if (!approved) {
      return;
    }

    this.workflowBusy.set(true);
    this.modalError.set('');

    try {
      const confirmed = await firstValueFrom(this.api.confirmEnrollment({
        student_id: student.id,
        selected_subjects: this.selectedSubjectsPayload(),
        ...this.termForm.getRawValue(),
      }));
      this.summary.set(confirmed);
      this.confirmed.set(confirmed);
      this.modalSuccess.set(`Enrollment confirmed successfully. ID #${confirmed.enrollment_id}`);
      this.pageSuccess.set(`Enrollment confirmed for ${student.full_name}.`);
      await this.loadRegistryData(false);
      await this.prepareEvaluation(student, true);
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to confirm the enrollment right now.'));
    } finally {
      this.workflowBusy.set(false);
    }
  }

  protected trackStudent = (_: number, student: Student): number => student.id;

  private async loadRegistryData(showSpinner = true): Promise<void> {
    if (showSpinner) {
      this.loading.set(true);
    }

    try {
      const [students, enrollments] = await Promise.all([
        firstValueFrom(this.api.getStudents()),
        firstValueFrom(this.api.getEnrollments()),
      ]);

      this.students.set(students);
      this.enrollments.set(enrollments);
      this.pageError.set('');
    } catch (error) {
      this.pageError.set(apiErrorMessage(error, 'Unable to load the enrollment records right now.'));
    } finally {
      if (showSpinner) {
        this.loading.set(false);
      }
    }
  }

  private async prepareEvaluation(student: Student, preserveMode = false): Promise<void> {
    this.selectedStudent.set(student);
    this.termForm.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
      semester: 'First Semester',
      school_year: this.currentSchoolYear(),
    });

    this.evaluation.set(null);
    this.summary.set(null);
    this.confirmed.set(null);
    this.selectionMap.set({});
    this.modalError.set('');
    this.modalSuccess.set('');
    this.evaluationLoading.set(true);

    if (!preserveMode && this.activeModal() === null) {
      this.activeModal.set('subjects');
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
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to load evaluation data right now.'));
    } finally {
      this.evaluationLoading.set(false);
      this.rowActionLoading.set(null);
      this.rowActionType.set(null);
    }
  }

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

  private currentSchoolYear(): string {
    const year = new Date().getFullYear();
    return `${year}-${year + 1}`;
  }
}
