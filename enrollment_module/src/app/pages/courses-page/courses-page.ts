import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { Student } from '../../core/models';
import { ConfirmationDialogService } from '../../shared/confirmation-dialog.service';

@Component({
  selector: 'app-courses-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page-section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">Billing</p>
          <h2>Balance tracking and requirements</h2>
        </div>
      </div>

      <p class="feedback success" *ngIf="successMessage">{{ successMessage }}</p>
      <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

      <div class="billing-summary">
        <article class="summary-card">
          <span>Students With Balance</span>
          <strong>{{ studentsWithBalance.length }}</strong>
        </article>
        <article class="summary-card">
          <span>Pending Requirements</span>
          <strong>{{ studentsWithRequirements.length }}</strong>
        </article>
        <article class="summary-card">
          <span>Cleared Students</span>
          <strong>{{ clearedStudents.length }}</strong>
        </article>
      </div>

      <div class="split-layout">
        <form class="panel form-panel" [formGroup]="form" (ngSubmit)="saveBilling()">
          <h3>{{ editingId ? 'Update Billing Record' : 'Manage Billing' }}</h3>
          <div class="form-grid">
            <label>
              <span>Student ID</span>
              <select formControlName="student_id" (change)="handleStudentSelection()">
                <option [ngValue]="null">Select student</option>
                <option *ngFor="let student of students" [ngValue]="student.id">
                  {{ student.student_number }}
                </option>
              </select>
            </label>

            <label>
              <span>Student name</span>
              <input [value]="selectedStudent?.full_name || ''" type="text" readonly />
            </label>

            <label>
              <span>Outstanding balance</span>
              <input formControlName="outstanding_balance" type="number" min="0" />
            </label>

            <label>
              <span>Pending requirements</span>
              <input formControlName="pending_requirements_count" type="number" min="0" />
            </label>

            <label>
              <span>Requirements checklist</span>
              <select formControlName="documents_complete">
                <option [ngValue]="true">Complete</option>
                <option [ngValue]="false">Incomplete</option>
              </select>
            </label>

            <label>
              <span>Status</span>
              <select formControlName="status">
                <option value="active">Active</option>
                <option value="enrolled">Enrolled</option>
                <option value="pending">Pending</option>
                <option value="inactive">Inactive</option>
                <option value="dropped">Dropped</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>

          <div class="form-actions">
            <button class="primary-button" type="submit" [disabled]="form.invalid || !editingId">Save Billing</button>
            <button class="ghost-button" type="button" (click)="resetForm()">Clear</button>
            <button class="ghost-button" type="button" (click)="printBilling()">Printable Report</button>
          </div>
        </form>

        <div class="panel">
          <div class="table-header">
            <h3>Billing list</h3>
            <span>{{ students.length }} students</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Balance</th>
                  <th>Requirements</th>
                  <th>Checklist</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let student of students">
                  <td>{{ student.student_number }}</td>
                  <td>{{ student.full_name }}</td>
                  <td>{{ student.outstanding_balance | number:'1.2-2' }}</td>
                  <td>{{ student.pending_requirements_count }}</td>
                  <td>{{ student.documents_complete ? 'Complete' : 'Incomplete' }}</td>
                  <td>{{ student.status }}</td>
                  <td class="actions">
                    <button class="ghost-button" type="button" (click)="editBilling(student)">Edit</button>
                    <button class="ghost-button" type="button" (click)="printStudentBilling(student)">Print</button>
                  </td>
                </tr>
                <tr *ngIf="!students.length">
                  <td colspan="7" class="empty-row">No billing records available yet.</td>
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
export class CoursesPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmDialog = inject(ConfirmationDialogService);

  protected readonly form = this.formBuilder.group({
    student_id: [null as number | null, Validators.required],
    outstanding_balance: [0, [Validators.required, Validators.min(0)]],
    pending_requirements_count: [0, [Validators.required, Validators.min(0)]],
    documents_complete: [true, Validators.required],
    status: ['active', Validators.required],
  });

  protected students: Student[] = [];
  protected editingId: number | null = null;
  protected errorMessage = '';
  protected successMessage = '';

  constructor() {
    this.loadStudents();
  }

  protected get selectedStudent(): Student | null {
    const studentId = this.form.controls.student_id.value;
    return this.students.find((student) => student.id === studentId) ?? null;
  }

  protected get studentsWithBalance(): Student[] {
    return this.students.filter((student) => Number(student.outstanding_balance ?? 0) > 0);
  }

  protected get studentsWithRequirements(): Student[] {
    return this.students.filter((student) => Number(student.pending_requirements_count ?? 0) > 0 || !student.documents_complete);
  }

  protected get clearedStudents(): Student[] {
    return this.students.filter((student) => Number(student.outstanding_balance ?? 0) === 0 && student.documents_complete);
  }

  protected loadStudents(): void {
    this.api
      .getStudents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (students) => {
          this.students = students;
        },
        error: () => {
          this.errorMessage = 'Unable to load billing records.';
        },
      });
  }

  protected handleStudentSelection(): void {
    const student = this.selectedStudent;

    if (!student) {
      this.editingId = null;
      return;
    }

    this.editingId = student.id;
    this.form.patchValue({
      outstanding_balance: Number(student.outstanding_balance ?? 0),
      pending_requirements_count: Number(student.pending_requirements_count ?? 0),
      documents_complete: student.documents_complete,
      status: student.status,
    });
  }

  protected editBilling(student: Student): void {
    this.editingId = student.id;
    this.form.patchValue({
      student_id: student.id,
      outstanding_balance: Number(student.outstanding_balance ?? 0),
      pending_requirements_count: Number(student.pending_requirements_count ?? 0),
      documents_complete: student.documents_complete,
      status: student.status,
    });
  }

  protected async saveBilling(): Promise<void> {
    if (!this.editingId) {
      this.errorMessage = 'Select a student first.';
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Save Billing Record',
      message: 'Are you sure you want to update this billing and requirements record?',
      confirmLabel: 'Save',
    });

    if (!confirmed) {
      return;
    }

    try {
      const currentStudent = this.selectedStudent;
      const payload = {
        ...currentStudent,
        ...this.form.getRawValue(),
      };
      const updatedStudent = await firstValueFrom(this.api.updateStudent(this.editingId, payload));
      this.students = this.mergeStudent(updatedStudent);
      this.successMessage = 'Billing record updated successfully.';
    } catch {
      this.errorMessage = 'Unable to save this billing record.';
    }
  }

  protected printBilling(): void {
    window.print();
  }

  protected printStudentBilling(student: Student): void {
    this.editBilling(student);
    window.print();
  }

  protected resetForm(): void {
    this.editingId = null;
    this.form.reset({
      student_id: null,
      outstanding_balance: 0,
      pending_requirements_count: 0,
      documents_complete: true,
      status: 'active',
    });
  }

  private mergeStudent(student: Student): Student[] {
    return [
      ...this.students.filter((item) => item.id !== student.id),
      student,
    ].sort((left, right) => left.full_name.localeCompare(right.full_name));
  }
}

function pageStyles(): string {
  return `
    .page-section { display: grid; gap: 1.5rem; }
    .section-heading h2 { margin: 0.35rem 0 0; font-size: 1.85rem; }
    .section-kicker { margin: 0; color: #4a6f95; text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.82rem; }
    .billing-summary { display: grid; gap: 1rem; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .summary-card, .panel { padding: 1.4rem; border-radius: 24px; border: 1px solid rgba(18,49,79,0.08); background: linear-gradient(180deg, #ffffff, #f7fbff); }
    .summary-card { display: grid; gap: 0.5rem; }
    .summary-card span { color: #5a7692; }
    .summary-card strong { color: #173553; font-size: 2rem; }
    .split-layout { display: grid; grid-template-columns: minmax(320px, 420px) 1fr; gap: 1.25rem; }
    .form-grid { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .form-grid label { display: grid; gap: 0.45rem; color: #35506d; }
    input, select, textarea { width: 100%; padding: 0.8rem 0.9rem; border-radius: 14px; border: 1px solid #c9d8e8; background: #fff; }
    .form-actions, .actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }
    .form-actions { margin-top: 1.2rem; }
    .primary-button, .ghost-button { padding: 0.8rem 1rem; border-radius: 14px; border: 0; font-weight: 600; }
    .primary-button { background: #12314f; color: #fff; }
    .ghost-button { background: #e8f0f8; color: #12314f; }
    .table-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.85rem 0.65rem; border-bottom: 1px solid #e3ecf5; text-align: left; vertical-align: top; }
    th { color: #55728f; font-size: 0.88rem; text-transform: uppercase; letter-spacing: 0.05em; }
    .feedback { padding: 0.9rem 1rem; border-radius: 14px; margin: 0; }
    .feedback.success { background: #dff3e8; color: #116149; }
    .feedback.error { background: #ffe8ec; color: #9f2436; }
    .empty-row { color: #67839d; text-align: center; }
    @media (max-width: 1100px) { .split-layout, .billing-summary { grid-template-columns: 1fr; } }
    @media print { .section-heading, .form-panel, .feedback { display: none !important; } .panel { box-shadow: none; border: 0; } }
  `;
}
