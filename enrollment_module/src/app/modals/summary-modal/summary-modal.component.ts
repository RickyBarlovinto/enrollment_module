import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

import { EnrollmentWorkflowResult, SubjectEvaluationItem, SubjectEvaluationResponse } from '../../core/models';
import { ModalShellComponent } from '../shared/modal-shell.component';

@Component({
  selector: 'app-summary-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ModalShellComponent],
  template: `
    <app-modal-shell
      kicker="Enrollment Summary"
      title="Open Summary"
      subtitle="Validate selected subjects, assign sections, and confirm enrollment."
      size="xl"
      (close)="close.emit()"
    >
      <p class="feedback success" *ngIf="success">{{ success }}</p>
      <p class="feedback error" *ngIf="error">{{ error }}</p>

      <ng-container *ngIf="evaluation as current; else loadingState">
        <section class="hero-card">
          <div>
            <p class="eyebrow">Student</p>
            <h3>{{ current.student.name }}</h3>
            <p>{{ current.student.course || 'Unassigned course' }} • {{ yearLevelLabel(current.student.year_level) }}</p>
          </div>
          <div class="hero-pills">
            <span class="pill">{{ current.semester }}</span>
            <span class="pill muted">{{ current.school_year }}</span>
          </div>
        </section>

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

        <section class="metrics">
          <article>
            <span>Subjects Loaded</span>
            <strong>{{ current.subjects.length }}</strong>
          </article>
          <article>
            <span>Selected Subjects</span>
            <strong>{{ selectedCount }}</strong>
          </article>
          <article>
            <span>Selected Units</span>
            <strong>{{ selectedUnitTotal }}</strong>
          </article>
          <article>
            <span>Workflow Status</span>
            <strong>{{ confirmed ? 'Confirmed' : summary?.status || 'Draft' }}</strong>
          </article>
        </section>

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
              <tr *ngFor="let item of current.subjects; trackBy: trackSubject">
                <td>
                  <input
                    type="checkbox"
                    [checked]="isSelected(item.subject_id)"
                    [disabled]="!item.can_be_assigned || busy"
                    (change)="subjectToggled.emit({ item, checked: $any($event.target).checked })"
                  />
                </td>
                <td>{{ item.subject_code }}</td>
                <td>{{ item.subject_name }}</td>
                <td>{{ item.units }}</td>
                <td>
                  <select
                    [value]="selectionMap[item.subject_id]?.section_id ?? item.selected_section_id ?? ''"
                    [disabled]="!isSelected(item.subject_id) || busy"
                    (change)="sectionChanged.emit({ subjectId: item.subject_id, value: $any($event.target).value })"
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

        <section class="summary-card" *ngIf="summary as currentSummary">
          <div class="section-head">
            <div>
              <p class="eyebrow">Validation Result</p>
              <h4>Enrollment Summary</h4>
            </div>
            <span class="pill" [class.valid]="currentSummary.status === 'valid'" [class.warning]="currentSummary.status === 'warning'" [class.bad]="currentSummary.status === 'invalid'">
              {{ currentSummary.status }}
            </span>
          </div>

          <div class="summary-grid">
            <article>
              <span>Total Subjects</span>
              <strong>{{ currentSummary.subjects.length }}</strong>
            </article>
            <article>
              <span>Total Units</span>
              <strong>{{ currentSummary.total_units }}</strong>
            </article>
            <article>
              <span>Remaining Units</span>
              <strong>{{ 21 - currentSummary.total_units }}</strong>
            </article>
          </div>

          <div class="summary-lists" *ngIf="currentSummary.issues.length || currentSummary.warnings.length">
            <article *ngIf="currentSummary.issues.length">
              <h5>Issues</h5>
              <ul>
                <li *ngFor="let issue of currentSummary.issues">{{ issue }}</li>
              </ul>
            </article>
            <article *ngIf="currentSummary.warnings.length">
              <h5>Warnings</h5>
              <ul>
                <li *ngFor="let warning of currentSummary.warnings">{{ warning }}</li>
              </ul>
            </article>
          </div>
        </section>

        <section class="summary-card confirmation" *ngIf="confirmed as currentConfirmed">
          <div class="section-head">
            <div>
              <p class="eyebrow">Enrollment Confirmation</p>
              <h4>Record Locked</h4>
            </div>
            <span class="pill valid">Confirmed</span>
          </div>
          <p>Enrollment #{{ currentConfirmed.enrollment_id }} was saved successfully with {{ currentConfirmed.total_units }} total units.</p>
        </section>
      </ng-container>

      <ng-template #loadingState>
        <div class="loading-card" *ngIf="loading; else emptyState">
          <div class="spinner"></div>
          <p>Loading summary preparation...</p>
        </div>
      </ng-template>

      <ng-template #emptyState>
        <section class="empty-card">
          <h3>No summary loaded yet.</h3>
          <p>Select a student from the records page first.</p>
        </section>
      </ng-template>

      <div modal-actions>
        <button type="button" class="secondary-button" (click)="reload.emit()" [disabled]="busy || loading">Reload</button>
        <button type="button" class="secondary-button" (click)="generateSummary.emit()" [disabled]="busy || !selectedCount">Generate Summary</button>
        <button
          type="button"
          class="primary-button"
          (click)="confirmEnrollment.emit()"
          [disabled]="busy || !summary || summary.status === 'invalid'"
        >
          Confirm Enrollment
        </button>
        <button type="button" class="secondary-button" (click)="close.emit()">Close</button>
      </div>
    </app-modal-shell>
  `,
  styles: `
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

    .hero-card,
    .metrics article,
    .summary-card,
    .loading-card,
    .empty-card {
      border: 1px solid rgba(26, 67, 110, 0.1);
      border-radius: 24px;
      background: #f8fbff;
    }

    .hero-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.1rem;
      flex-wrap: wrap;
    }

    .eyebrow {
      margin: 0;
      color: #2c6eff;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 0.76rem;
      font-weight: 800;
    }

    .hero-card h3,
    .summary-card h4 {
      margin: 0.35rem 0;
      color: #12314f;
    }

    .hero-card p:not(.eyebrow),
    .summary-card p {
      margin: 0;
      color: #5f7895;
    }

    .hero-pills,
    .section-head {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
      justify-content: space-between;
    }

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

    .pill.bad {
      background: #ffe4e9;
      color: #b3344b;
    }

    .pill.muted {
      background: #eef3f8;
      color: #6e8299;
    }

    .term-grid,
    .metrics,
    .summary-grid,
    .summary-lists {
      display: grid;
      gap: 1rem;
    }

    .term-grid,
    .metrics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .summary-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin-top: 1rem;
    }

    .term-grid label {
      display: grid;
      gap: 0.45rem;
      color: #5c7490;
    }

    .term-grid input,
    .term-grid select,
    .data-table select {
      width: 100%;
      padding: 1rem 1.05rem;
      border-radius: 18px;
      border: 1px solid #d9e5f3;
      background: #fff;
      color: #173654;
    }

    .metrics article,
    .summary-grid article,
    .summary-lists article {
      display: grid;
      gap: 0.35rem;
      padding: 1rem;
    }

    .metrics span,
    .summary-grid span {
      color: #8194ab;
    }

    .metrics strong,
    .summary-grid strong {
      font-size: 1.45rem;
      color: #12314f;
    }

    .table-wrap {
      overflow: auto;
      border-radius: 24px;
      border: 1px solid #e6edf6;
      background: #fff;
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

    .summary-card {
      padding: 1rem;
    }

    .summary-lists {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      margin-top: 1rem;
    }

    .summary-lists h5 {
      margin: 0 0 0.4rem;
      color: #12314f;
    }

    .summary-lists ul {
      margin: 0;
      padding-left: 1.1rem;
      color: #5f7895;
    }

    .confirmation {
      background: linear-gradient(180deg, #f4fbf7, #eff9f3);
    }

    .loading-card,
    .empty-card {
      display: grid;
      place-items: center;
      gap: 0.75rem;
      min-height: 240px;
      color: #5f7895;
      text-align: center;
    }

    .spinner {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 4px solid #dbe8f7;
      border-top-color: #2b6eff;
      animation: spin 0.8s linear infinite;
    }

    .primary-button,
    .secondary-button {
      border-radius: 16px;
      padding: 0.9rem 1.05rem;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }

    .primary-button {
      border: 0;
      background: linear-gradient(135deg, #2f6eff, #1f57df);
      color: #fff;
    }

    .secondary-button {
      border: 1px solid #cfe0ff;
      background: #fff;
      color: #2454c5;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 900px) {
      .summary-grid,
      .summary-lists {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 720px) {
      .term-grid,
      .metrics {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class SummaryModalComponent {
  @Input() evaluation: SubjectEvaluationResponse | null = null;
  @Input({ required: true }) termForm!: FormGroup;
  @Input() selectionMap: Record<number, { selected: boolean; section_id: number | null }> = {};
  @Input() selectedUnitTotal = 0;
  @Input() summary: EnrollmentWorkflowResult | null = null;
  @Input() confirmed: EnrollmentWorkflowResult | null = null;
  @Input() loading = false;
  @Input() busy = false;
  @Input() error = '';
  @Input() success = '';

  @Output() readonly close = new EventEmitter<void>();
  @Output() readonly reload = new EventEmitter<void>();
  @Output() readonly generateSummary = new EventEmitter<void>();
  @Output() readonly confirmEnrollment = new EventEmitter<void>();
  @Output() readonly subjectToggled = new EventEmitter<{ item: SubjectEvaluationItem; checked: boolean }>();
  @Output() readonly sectionChanged = new EventEmitter<{ subjectId: number; value: string }>();

  protected get selectedCount(): number {
    return Object.values(this.selectionMap).filter((value) => value.selected).length;
  }

  protected isSelected(subjectId: number): boolean {
    return this.selectionMap[subjectId]?.selected ?? false;
  }

  protected subjectStatusLabel(item: SubjectEvaluationItem): string {
    if (item.evaluation_status === 'failed') return 'Failed';
    if (item.evaluation_status === 'inc') return 'INC';
    if (item.evaluation_status === 'credited') return 'Credited';
    if (item.prerequisite_status === 'not met') return 'Not Met';
    return item.evaluation_status === 'eligible' ? 'Eligible' : 'Not Credited';
  }

  protected yearLevelLabel(value: number | null | undefined): string {
    return ({ 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' } as Record<number, string>)[value ?? 0] ?? 'Not set';
  }

  protected trackSubject = (_: number, subject: SubjectEvaluationItem): number => subject.subject_id;
}
