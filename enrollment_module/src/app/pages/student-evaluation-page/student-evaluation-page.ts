import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import { Enrollment, Student, StudentProfile } from '../../core/models';
import { ReviewRecordModalComponent } from '../../modals/review-record-modal/review-record-modal.component';

@Component({
  selector: 'app-student-evaluation-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReviewRecordModalComponent],
  template: `
    <section class="records-page">
      <header class="hero-card">
        <div>
          <p class="eyebrow">Student Evaluation</p>
          <h2>Student Records and Past Grades</h2>
          <p>Review the student record, past passed subjects, failed subjects, and INC records for old and transferee students.</p>
        </div>
      </header>

      <p class="feedback error" *ngIf="errorMessage()">{{ errorMessage() }}</p>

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

      <section class="summary-grid">
        <article>
          <span>Total Students</span>
          <strong>{{ students().length }}</strong>
        </article>
        <article>
          <span>Evaluated Students</span>
          <strong>{{ evaluatedCount() }}</strong>
        </article>
        <article>
          <span>Records Shown</span>
          <strong>{{ filteredStudents().length }}</strong>
        </article>
      </section>

      <section class="registry-card">
        <div class="registry-head">
          <div>
            <p class="eyebrow">Student Registry</p>
            <h3>Student Evaluation Table</h3>
          </div>
          <span class="record-chip">Records: {{ filteredStudents().length }}</span>
        </div>

        <div class="loading-card" *ngIf="loading(); else content">
          <div class="spinner"></div>
          <p>Loading student records...</p>
        </div>

        <ng-template #content>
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
                  <th>Evaluated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let student of filteredStudents(); trackBy: trackStudent">
                  <td>
                    <button type="button" class="link-button" (click)="openReview(student)">{{ student.full_name }}</button>
                  </td>
                  <td>{{ student.student_number }}</td>
                  <td>{{ courseName(student) }}</td>
                  <td>{{ yearLevelLabel(student.year_level) }}</td>
                  <td>{{ displayStudentType(student.student_type) }}</td>
                  <td><span class="pill" [class.valid]="student.status === 'enrolled' || student.status === 'active'" [class.warning]="student.status === 'pending'">{{ student.status }}</span></td>
                  <td>{{ studentUnits(student.id) }}</td>
                  <td><span class="pill" [class.valid]="isEvaluated(student.id)" [class.warning]="!isEvaluated(student.id)">{{ isEvaluated(student.id) ? 'Yes' : 'No' }}</span></td>
                  <td><button type="button" class="secondary-button" (click)="openReview(student)">Review Record</button></td>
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

      <app-review-record-modal
        *ngIf="reviewOpen()"
        [profile]="profile()"
        [loading]="profileLoading()"
        [error]="modalError()"
        (close)="closeReview()"
      />
    </section>
  `,
  styles: `
    :host { display:block; }
    .records-page { display:grid; gap:1.35rem; }
    .hero-card, .registry-card, .summary-grid article, .empty-card, .loading-card {
      border:1px solid rgba(26,67,110,.12);
      border-radius:30px;
      background:linear-gradient(180deg, rgba(255,255,255,.98), rgba(247,250,255,.96));
      box-shadow:0 20px 40px rgba(31,69,109,.08);
    }
    .hero-card, .registry-card, .empty-card, .loading-card { padding:1.5rem; }
    .hero-card h2, .registry-card h3 { margin:.45rem 0; color:#102f4d; }
    .hero-card p:not(.eyebrow) { margin:0; color:#5b7390; }
    .eyebrow { margin:0; color:#2c6eff; text-transform:uppercase; letter-spacing:.12em; font-size:.76rem; font-weight:800; }
    .filter-shell, .registry-head { display:flex; gap:1rem; align-items:center; flex-wrap:wrap; justify-content:space-between; }
    .search-field { flex:1 1 420px; }
    .search-field input { width:100%; padding:1rem 1.05rem; border-radius:18px; border:1px solid #d9e5f3; background:#fff; color:#173654; }
    .type-tabs { display:flex; gap:.4rem; padding:.4rem; border-radius:20px; background:#fff; border:1px solid #d7e4f1; }
    .type-tabs button, .secondary-button { border:0; border-radius:16px; padding:.9rem 1.1rem; font-weight:800; cursor:pointer; font:inherit; }
    .type-tabs button { background:transparent; color:#8a97ab; min-width:82px; }
    .type-tabs button.active { background:linear-gradient(135deg, #2f6eff, #1f57df); color:#fff; }
    .summary-grid { display:grid; gap:1rem; grid-template-columns:repeat(3, minmax(0,1fr)); }
    .summary-grid article { display:grid; gap:.35rem; padding:1rem; }
    .summary-grid span { color:#8194ab; }
    .summary-grid strong { font-size:1.55rem; color:#102f4d; }
    .record-chip, .pill { display:inline-flex; align-items:center; justify-content:center; padding:.48rem .85rem; border-radius:999px; font-weight:800; background:#edf3fa; color:#5c7490; }
    .pill.valid { background:#dcf4e6; color:#15734d; }
    .pill.warning { background:#fff3dd; color:#b77911; }
    .table-wrap { overflow:auto; }
    .data-table { width:100%; border-collapse:collapse; }
    .data-table th, .data-table td { padding:.95rem .8rem; border-bottom:1px solid #e6edf6; text-align:left; vertical-align:top; }
    .data-table th { color:#8194ab; font-size:.78rem; text-transform:uppercase; letter-spacing:.08em; }
    .secondary-button { background:#fff; color:#2454c5; border:1px solid #cfe0ff; }
    .link-button { border:0; background:transparent; color:#1f57df; cursor:pointer; font:inherit; font-weight:800; padding:0; text-align:left; }
    .feedback.error { margin:0; padding:1rem 1.1rem; border-radius:18px; font-weight:700; background:#ffe7ec; color:#b3344b; }
    .empty-card, .loading-card { text-align:center; color:#5c7490; }
    .loading-card { display:grid; place-items:center; gap:.75rem; min-height:220px; }
    .spinner { width:42px; height:42px; border-radius:50%; border:4px solid #dbe8f7; border-top-color:#2b6eff; animation:spin .8s linear infinite; }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
    @keyframes spin { to { transform:rotate(360deg); } }
    @media (max-width: 960px) { .summary-grid { grid-template-columns:1fr; } }
    @media (max-width: 720px) { .filter-shell { flex-direction:column; align-items:stretch; } }
  `,
})
export class StudentEvaluationPage {
  private readonly api = inject(EnrollmentApiService);

  protected readonly students = signal<Student[]>([]);
  protected readonly enrollments = signal<Enrollment[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly searchTerm = signal('');
  protected readonly activeType = signal<'all' | 'new' | 'old' | 'transferee'>('all');
  protected readonly reviewOpen = signal(false);
  protected readonly profile = signal<StudentProfile | null>(null);
  protected readonly profileLoading = signal(false);
  protected readonly modalError = signal('');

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

  protected readonly evaluatedCount = computed(() =>
    this.students().filter((student) => this.isEvaluated(student.id)).length,
  );

  constructor() {
    void this.loadData();
  }

  protected setType(type: 'all' | 'new' | 'old' | 'transferee'): void {
    this.activeType.set(type);
  }

  protected async openReview(student: Student): Promise<void> {
    this.reviewOpen.set(true);
    this.profile.set(null);
    this.modalError.set('');
    this.profileLoading.set(true);

    try {
      const profile = await firstValueFrom(this.api.getStudent(student.id));
      this.profile.set(profile);
    } catch (error) {
      this.modalError.set(apiErrorMessage(error, 'Unable to load the student profile right now.'));
    } finally {
      this.profileLoading.set(false);
    }
  }

  protected closeReview(): void {
    this.reviewOpen.set(false);
    this.modalError.set('');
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

  protected isEvaluated(studentId: number): boolean {
    return Boolean(this.latestEnrollment(studentId));
  }

  protected trackStudent = (_: number, student: Student): number => student.id;

  private async loadData(): Promise<void> {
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
    } finally {
      this.loading.set(false);
    }
  }

  private latestEnrollment(studentId: number): Enrollment | undefined {
    return this.enrollments()
      .filter((enrollment) => enrollment.student_id === studentId)
      .sort((a, b) => b.id - a.id)[0];
  }
}
