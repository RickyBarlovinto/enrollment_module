import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { Course, Student, Subject } from '../../core/models';
import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';

@Component({
  selector: 'app-subjects-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page-section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">Subjects</p>
          <h2>Subject offerings</h2>
        </div>
        <button class="ghost-button" type="button" (click)="loadSubjects()">Refresh List</button>
      </div>

      <p class="feedback success" *ngIf="successMessage">{{ successMessage }}</p>
      <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

      <div class="split-layout">
        <form class="panel form-panel" [formGroup]="form" (ngSubmit)="saveSubject()">
          <h3>{{ editingId ? 'Edit Subject' : 'Add Subject' }}</h3>
          <div class="form-grid">
            <label>
              <span>Student ID</span>
              <select formControlName="student_id" (change)="handleStudentSelection()">
                <option [ngValue]="null">Select registered student</option>
                <option *ngFor="let student of students" [ngValue]="student.id">
                  {{ student.student_number }}
                </option>
              </select>
            </label>
            <label>
              <span>Subject code</span>
              <input formControlName="subject_code" type="text" />
            </label>
            <label>
              <span>Subject name</span>
              <input formControlName="subject_name" type="text" />
            </label>
            <label>
              <span>Units</span>
              <input formControlName="units" type="number" min="1" max="12" />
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
                <option value="First Semester">1st Sem</option>
                <option value="Second Semester">2nd Sem</option>
                <option value="Summer">Summer</option>
              </select>
            </label>
            <label>
              <span>Course</span>
              <select formControlName="course_id">
                <option [ngValue]="null">Select course</option>
                <option *ngFor="let course of filteredCourses" [ngValue]="course.id">
                  {{ course.course_name }}{{ course.student?.student_number ? ' - ' + course.student?.student_number : '' }}
                </option>
              </select>
            </label>
          </div>
          <div class="form-actions">
            <button class="primary-button" type="submit" [disabled]="form.invalid">{{ editingId ? 'Update' : 'Save' }}</button>
            <button class="ghost-button" type="button" (click)="resetForm()">Clear</button>
          </div>
        </form>

        <div class="panel">
          <div class="table-header">
            <h3>Subject List</h3>
            <span>{{ filteredSubjects.length }} records</span>
          </div>
          <div class="filter-grid">
            <label>
              <span>Course filter</span>
              <select [value]="subjectFilters.course_id" (change)="setFilter('course_id', toNullableNumber($any($event.target).value))">
                <option value="">All courses</option>
                <option *ngFor="let course of courses" [value]="course.id">{{ course.course_name }}</option>
              </select>
            </label>
            <label>
              <span>Year filter</span>
              <select [value]="subjectFilters.year_level" (change)="setFilter('year_level', toNullableNumber($any($event.target).value))">
                <option value="">All year levels</option>
                <option [value]="1">1st Year</option>
                <option [value]="2">2nd Year</option>
                <option [value]="3">3rd Year</option>
                <option [value]="4">4th Year</option>
              </select>
            </label>
            <label>
              <span>Semester filter</span>
              <select [value]="subjectFilters.semester" (change)="setFilter('semester', $any($event.target).value)">
                <option value="">All semesters</option>
                <option value="First Semester">1st Sem</option>
                <option value="Second Semester">2nd Sem</option>
                <option value="Summer">Summer</option>
              </select>
            </label>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Units</th>
                  <th>Year</th>
                  <th>Semester</th>
                  <th>Course</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let subject of filteredSubjects">
                  <td>{{ subject.student?.student_number || 'Not linked' }}</td>
                  <td>{{ subject.subject_code }}</td>
                  <td>{{ subject.subject_name }}</td>
                  <td>{{ subject.units }}</td>
                  <td>{{ subject.year_level }}</td>
                  <td>{{ subject.semester }}</td>
                  <td>{{ subject.course?.course_name || 'Unassigned' }}</td>
                  <td class="actions">
                    <button class="ghost-button" type="button" (click)="editSubject(subject)">Edit</button>
                    <button class="danger-button" type="button" (click)="deleteSubject(subject.id)">Delete</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [pageStyles()],
})
export class SubjectsPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmDialog = inject(ConfirmationDialogService);

  protected readonly form = this.formBuilder.group({
    student_id: [null as number | null],
    subject_code: ['', Validators.required],
    subject_name: ['', Validators.required],
    units: [3, [Validators.required, Validators.min(1), Validators.max(12)]],
    year_level: [1, Validators.required],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer', Validators.required],
    course_id: [null as number | null],
  });

  protected subjects: Subject[] = [];
  protected courses: Course[] = [];
  protected students: Student[] = [];
  protected editingId: number | null = null;
  protected errorMessage = '';
  protected successMessage = '';
  protected subjectFilters: {
    course_id: number | null;
    year_level: number | null;
    semester: '' | 'First Semester' | 'Second Semester' | 'Summer';
  } = {
    course_id: null,
    year_level: null,
    semester: '',
  };

  constructor() {
    this.loadStudents();
    this.loadCourses();
    this.loadSubjects();
  }

  protected get filteredCourses(): Course[] {
    const selectedStudentId = this.form.controls.student_id.value;

    if (!selectedStudentId) {
      return this.courses;
    }

    return this.courses.filter((course) => !course.student_id || course.student_id === selectedStudentId);
  }

  protected get filteredSubjects(): Subject[] {
    return this.subjects.filter((subject) => {
      const matchesCourse = !this.subjectFilters.course_id || subject.course_id === this.subjectFilters.course_id;
      const matchesYear = !this.subjectFilters.year_level || subject.year_level === this.subjectFilters.year_level;
      const matchesSemester = !this.subjectFilters.semester || subject.semester === this.subjectFilters.semester;
      return matchesCourse && matchesYear && matchesSemester;
    });
  }

  protected loadSubjects(): void {
    this.api
      .getSubjects()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (subjects) => {
          this.subjects = subjects;
        },
        error: () => {
          this.errorMessage = 'Unable to load subjects right now.';
        },
      });
  }

  private loadCourses(): void {
    this.api
      .getCourses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (courses) => {
          this.courses = courses;
        },
      });
  }

  private loadStudents(): void {
    this.api
      .getStudents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (students) => {
          this.students = students;
        },
      });
  }

  protected handleStudentSelection(): void {
    const studentId = this.form.controls.student_id.value;
    const student = this.students.find((item) => item.id === studentId);

    if (!student) {
      return;
    }

    this.form.patchValue({
      course_id: student.course_id ?? null,
      year_level: student.year_level ?? 1,
    });
  }

  protected setFilter(
    key: 'course_id' | 'year_level' | 'semester',
    value: number | '' | 'First Semester' | 'Second Semester' | 'Summer' | null,
  ): void {
    this.subjectFilters = {
      ...this.subjectFilters,
      [key]: value,
    };
  }

  protected async saveSubject(): Promise<void> {
    if (this.editingId) {
      const confirmed = await this.confirmDialog.confirm({
        title: 'Save Changes',
        message: 'Are you sure you want to save these changes?',
        confirmLabel: 'Save Changes',
      });

      if (!confirmed) {
        return;
      }
    }

    const payload = this.form.getRawValue();
    const request = this.editingId
      ? this.api.updateSubject(this.editingId, payload)
      : this.api.createSubject(payload);

    try {
      const savedSubject = await firstValueFrom(request);
      this.subjects = this.mergeSubject(savedSubject);
      this.successMessage = this.editingId ? 'Subject updated successfully.' : 'Subject saved successfully.';
      this.resetForm();
    } catch {
      this.errorMessage = 'Unable to save this subject.';
    }
  }

  protected editSubject(subject: Subject): void {
    this.editingId = subject.id;
    this.form.patchValue({
      student_id: subject.student_id ?? null,
      subject_code: subject.subject_code,
      subject_name: subject.subject_name,
      units: subject.units,
      year_level: subject.year_level ?? 1,
      semester: subject.semester ?? 'First Semester',
      course_id: subject.course_id ?? null,
    });
  }

  protected async deleteSubject(id: number): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Record',
      message: 'Are you sure you want to delete this?',
      confirmLabel: 'Delete',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.api
      .deleteSubject(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.successMessage = 'Subject deleted successfully.';
          this.subjects = this.subjects.filter((subject) => subject.id !== id);
        },
        error: () => {
          this.errorMessage = 'Unable to delete this subject.';
        },
      });
  }

  protected resetForm(): void {
    this.editingId = null;
    this.form.reset({
      student_id: null,
      subject_code: '',
      subject_name: '',
      units: 3,
      year_level: 1,
      semester: 'First Semester',
      course_id: null,
    });
  }

  protected toNullableNumber(value: string): number | null {
    return value ? Number(value) : null;
  }

  private mergeSubject(subject: Subject): Subject[] {
    return [
      ...this.subjects.filter((item) => item.id !== subject.id),
      subject,
    ].sort((left, right) => left.subject_code.localeCompare(right.subject_code));
  }
}

function pageStyles(): string {
  return `
  .page-section { display: grid; gap: 1.5rem; }
  .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
  .section-heading h2 { margin: 0.35rem 0 0; font-size: 1.85rem; }
  .section-kicker { margin: 0; color: #4a6f95; text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.82rem; }
  .split-layout { display: grid; grid-template-columns: minmax(300px, 380px) 1fr; gap: 1.25rem; }
  .panel { padding: 1.4rem; border-radius: 24px; border: 1px solid rgba(18,49,79,0.08); background: linear-gradient(180deg, #ffffff, #f7fbff); }
  .form-grid { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filter-grid { display: grid; gap: 1rem; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 1rem; }
  .filter-grid label { display: grid; gap: 0.45rem; color: #35506d; }
  .form-grid label { display: grid; gap: 0.45rem; color: #35506d; }
  input, select { width: 100%; padding: 0.8rem 0.9rem; border-radius: 14px; border: 1px solid #c9d8e8; background: #fff; }
  .form-actions, .actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }
  .form-actions { margin-top: 1.2rem; }
  .primary-button, .ghost-button, .danger-button { padding: 0.8rem 1rem; border-radius: 14px; border: 0; font-weight: 600; }
  .primary-button { background: #12314f; color: #fff; }
  .ghost-button { background: #e8f0f8; color: #12314f; }
  .danger-button { background: #ffe8ec; color: #9f2436; }
  .table-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 0.85rem 0.65rem; border-bottom: 1px solid #e3ecf5; text-align: left; }
  th { color: #55728f; font-size: 0.88rem; text-transform: uppercase; letter-spacing: 0.05em; }
  .feedback { padding: 0.9rem 1rem; border-radius: 14px; margin: 0; }
  .feedback.success { background: #dff3e8; color: #116149; }
  .feedback.error { background: #ffe8ec; color: #9f2436; }
  @media (max-width: 1100px) { .split-layout, .filter-grid { grid-template-columns: 1fr; } }
  `;
}
