import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { Section, Student, Subject } from '../../core/models';
import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';

@Component({
  selector: 'app-sections-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page-section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">Sections</p>
          <h2>Section planning</h2>
        </div>
      </div>

      <p class="feedback success" *ngIf="successMessage">{{ successMessage }}</p>
      <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

      <div class="split-layout">
        <form class="panel form-panel" [formGroup]="form" (ngSubmit)="saveSection()">
          <h3>{{ editingId ? 'Edit Section' : 'Add Section' }}</h3>
          <div class="form-grid">
            <label>
              <span>Student ID</span>
              <select formControlName="student_id">
                <option [ngValue]="null">Select registered student</option>
                <option *ngFor="let student of students" [ngValue]="student.id">
                  {{ student.student_number }}
                </option>
              </select>
            </label>
            <label>
              <span>Subject</span>
              <select formControlName="subject_id">
                <option [ngValue]="null">Select subject</option>
                <option *ngFor="let subject of filteredSubjects" [ngValue]="subject.id">
                  {{ subject.subject_code }} - {{ subject.subject_name }}
                </option>
              </select>
            </label>
            <label>
              <span>Section code</span>
              <input formControlName="section_code" type="text" />
            </label>
            <label>
              <span>Capacity</span>
              <input formControlName="capacity" type="number" min="1" />
            </label>
            <label>
              <span>Semester</span>
              <select formControlName="semester" class="semester-select">
                <option value="First Semester">First Semester</option>
                <option value="Second Semester">Second Semester</option>
                <option value="Summer">Summer</option>
              </select>
            </label>
            <label>
              <span>School year</span>
              <input formControlName="school_year" type="text" />
            </label>
            <label>
              <span>Room</span>
              <select formControlName="room">
                <option [ngValue]="''">Select room</option>
                <option *ngFor="let room of roomOptions" [ngValue]="room">{{ room }}</option>
              </select>
            </label>
            <label>
              <span>Day</span>
              <select formControlName="day">
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday</option>
                <option value="Saturday">Saturday</option>
              </select>
            </label>
            <label>
              <span>Start Time</span>
              <input formControlName="start_time" type="time" />
            </label>
            <label>
              <span>End Time</span>
              <input formControlName="end_time" type="time" />
            </label>
            <label>
              <span>Duration</span>
              <input formControlName="duration_minutes" type="number" min="30" step="30" />
            </label>
            <label>
              <span>Session</span>
              <select formControlName="session">
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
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
            <h3>Sections</h3>
            <span>{{ sections.length }} records</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Section</th>
                  <th>Subject</th>
                  <th>Capacity</th>
                  <th>Room</th>
                  <th>Schedule</th>
                  <th>Term</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let section of sections">
                  <td>{{ section.student?.student_number || 'Not linked' }}</td>
                  <td>{{ section.section_code }}</td>
                  <td>{{ section.subject?.subject_code }} - {{ section.subject?.subject_name }}</td>
                  <td>{{ section.capacity }}</td>
                  <td>{{ section.room || 'Not set' }}</td>
                  <td>
                    {{ section.schedules?.[0]?.day || 'No day' }} |
                    {{ section.schedules?.[0]?.start_time || '--:--' }} - {{ section.schedules?.[0]?.end_time || '--:--' }}
                    <br />
                    {{ section.schedules?.[0]?.session || 'No session' }} / {{ section.schedules?.[0]?.duration_minutes || 0 }} mins
                  </td>
                  <td>{{ section.semester }} / {{ section.school_year }}</td>
                  <td class="actions">
                    <button class="ghost-button" type="button" (click)="editSection(section)">Edit</button>
                    <button class="danger-button" type="button" (click)="deleteSection(section.id)">Delete</button>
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
export class SectionsPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmDialog = inject(ConfirmationDialogService);

  protected readonly roomOptions = Array.from({ length: 20 }, (_, index) => `Room ${index + 1}`);
  protected readonly form = this.formBuilder.group({
    student_id: [null as number | null],
    subject_id: [null as number | null, Validators.required],
    section_code: ['', Validators.required],
    capacity: [40, [Validators.required, Validators.min(1)]],
    semester: ['First Semester', Validators.required],
    school_year: ['2026-2027', Validators.required],
    room: [''],
    day: ['Monday', Validators.required],
    start_time: ['08:00', Validators.required],
    end_time: ['09:00', Validators.required],
    duration_minutes: [60, [Validators.required, Validators.min(30)]],
    session: ['Morning', Validators.required],
  });

  protected sections: Section[] = [];
  protected subjects: Subject[] = [];
  protected students: Student[] = [];
  protected editingId: number | null = null;
  protected errorMessage = '';
  protected successMessage = '';

  constructor() {
    this.loadStudents();
    this.loadSubjects();
    this.loadSections();
  }

  protected get filteredSubjects(): Subject[] {
    const selectedStudentId = this.form.controls.student_id.value;

    if (!selectedStudentId) {
      return this.subjects;
    }

    return this.subjects.filter((subject) => !subject.student_id || subject.student_id === selectedStudentId);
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

  private loadSubjects(): void {
    this.api
      .getSubjects()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (subjects) => {
          this.subjects = subjects;
        },
      });
  }

  protected loadSections(): void {
    this.api
      .getSections()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sections) => {
          this.sections = sections;
        },
        error: () => {
          this.errorMessage = 'Unable to load sections.';
        },
      });
  }

  protected async saveSection(): Promise<void> {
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
      ? this.api.updateSection(this.editingId, payload)
      : this.api.createSection(payload);

    try {
      const savedSection = await firstValueFrom(request);
      await this.syncSchedule(savedSection.id);
      this.sections = this.mergeSection(savedSection);
      this.loadSections();
      this.successMessage = this.editingId ? 'Section updated successfully.' : 'Section saved successfully.';
      this.resetForm();
    } catch {
      this.errorMessage = 'Unable to save this section.';
    }
  }

  protected editSection(section: Section): void {
    this.editingId = section.id;
    this.form.patchValue({
      student_id: section.student_id ?? null,
      subject_id: section.subject_id,
      section_code: section.section_code,
      capacity: section.capacity,
      semester: section.semester,
      school_year: section.school_year,
      room: section.room ?? '',
      day: section.schedules?.[0]?.day ?? 'Monday',
      start_time: section.schedules?.[0]?.start_time ?? '08:00',
      end_time: section.schedules?.[0]?.end_time ?? '09:00',
      duration_minutes: section.schedules?.[0]?.duration_minutes ?? 60,
      session: section.schedules?.[0]?.session ?? 'Morning',
    });
  }

  protected async deleteSection(id: number): Promise<void> {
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
      .deleteSection(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.successMessage = 'Section deleted successfully.';
          this.sections = this.sections.filter((section) => section.id !== id);
        },
        error: () => {
          this.errorMessage = 'Unable to delete this section.';
        },
      });
  }

  protected resetForm(): void {
    this.editingId = null;
    this.form.reset({
      student_id: null,
      subject_id: null,
      section_code: '',
      capacity: 40,
      semester: 'First Semester',
      school_year: '2026-2027',
      room: '',
      day: 'Monday',
      start_time: '08:00',
      end_time: '09:00',
      duration_minutes: 60,
      session: 'Morning',
    });
  }

  private mergeSection(section: Section): Section[] {
    return [
      ...this.sections.filter((item) => item.id !== section.id),
      section,
    ].sort((left, right) => left.section_code.localeCompare(right.section_code));
  }

  private async syncSchedule(sectionId: number): Promise<void> {
    const currentSection = this.sections.find((section) => section.id === sectionId);
    const existingSchedule = currentSection?.schedules?.[0];
    const payload = {
      student_id: this.form.controls.student_id.value,
      section_id: sectionId,
      day: this.form.controls.day.value,
      start_time: this.form.controls.start_time.value,
      end_time: this.form.controls.end_time.value,
      duration_minutes: this.form.controls.duration_minutes.value,
      session: this.form.controls.session.value,
      room: this.form.controls.room.value,
    };

    if (existingSchedule?.id) {
      await firstValueFrom(this.api.updateSchedule(existingSchedule.id, payload));
      return;
    }

    await firstValueFrom(this.api.createSchedule(payload));
  }
}

function pageStyles(): string {
  return `
  .page-section { display: grid; gap: 1.5rem; }
  .section-heading h2 { margin: 0.35rem 0 0; font-size: 1.85rem; }
  .section-kicker { margin: 0; color: #4a6f95; text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.82rem; }
  .split-layout { display: grid; grid-template-columns: minmax(300px, 380px) 1fr; gap: 1.25rem; }
  .panel { padding: 1.4rem; border-radius: 24px; border: 1px solid rgba(18,49,79,0.08); background: linear-gradient(180deg, #ffffff, #f7fbff); }
  .form-grid { display: grid; gap: 1rem; }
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
  @media (max-width: 1100px) { .split-layout { grid-template-columns: 1fr; } }
  `;
}
