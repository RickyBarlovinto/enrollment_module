import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { EnrollmentApiService } from '../../core/enrollment-api.service';
import { apiErrorMessage } from '../../core/http-error.util';
import { Course } from '../../core/models';

@Component({
  selector: 'app-landing-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="landing-shell">
      <header class="hero-card">
        <div class="hero-brand">
          <img src="assets/icons/aces_logo.png" alt="ACES Tagum College Inc logo" />
          <div>
            <p>ACES Tagum College Inc</p>
            <h1>Student Enrollment Portal</h1>
          </div>
        </div>

        <div class="hero-copy">
          <div>
            <span class="eyebrow">Public Enrollment Form</span>
            <h2>Submit your enrollment request online.</h2>
            <p>
              Fill out your student details and preferred course. Our registrar team will review your submission,
              confirm your subject plan, and finalize your enrollment.
            </p>
          </div>

          <a class="login-link" routerLink="/login">Registrar Login</a>
        </div>
      </header>

      <section class="content-grid">
        <article class="info-card">
          <h3>What happens next?</h3>
          <ul>
            <li>Your enrollment request is saved instantly to the system.</li>
            <li>The Students page is used by staff to review, edit, and finalize your enrollment.</li>
            <li>Finalized records are transferred to the registrar module for approval and tracking.</li>
          </ul>
        </article>

        <form class="form-card" [formGroup]="form" (ngSubmit)="submit()">
          <div class="card-head">
            <div>
              <span class="eyebrow">Enrollment Form</span>
              <h3>Student Information</h3>
            </div>
          </div>

          <p class="feedback success" *ngIf="successMessage">{{ successMessage }}</p>
          <p class="feedback error" *ngIf="errorMessage">{{ errorMessage }}</p>

          <div class="form-grid">
            <label>
              <span>Full Name</span>
              <input formControlName="full_name" type="text" />
            </label>

            <label>
              <span>Email Address</span>
              <input formControlName="email" type="email" />
            </label>

            <label>
              <span>Contact Number</span>
              <input formControlName="contact_number" type="text" />
              <small class="field-error" *ngIf="form.controls.contact_number.touched && form.controls.contact_number.hasError('required')">
                Contact number is required.
              </small>
              <small class="field-error" *ngIf="form.controls.contact_number.touched && form.controls.contact_number.hasError('pattern')">
                Contact number must be exactly 11 digits.
              </small>
            </label>

            <label>
              <span>Gender</span>
              <select formControlName="gender">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              <span>Birthdate</span>
              <input formControlName="birthdate" type="date" />
            </label>

            <label>
              <span>Student Type</span>
              <select formControlName="student_type">
                <option value="new">New</option>
                <option value="old">Old</option>
                <option value="transferee">Transferee</option>
              </select>
            </label>

            <label>
              <span>Course</span>
              <select formControlName="course_id">
                <option [ngValue]="null">Select course</option>
                <option *ngFor="let course of courses" [ngValue]="course.id">{{ course.course_name }}</option>
              </select>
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

            <label class="full-width">
              <span>Address</span>
              <textarea formControlName="address" rows="4"></textarea>
            </label>
          </div>

          <div class="actions">
            <button class="primary-button" type="submit" [disabled]="form.invalid || submitting">
              {{ submitting ? 'Submitting...' : 'Submit Enrollment Form' }}
            </button>
          </div>
        </form>
      </section>
    </section>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .landing-shell {
      min-height: 100vh;
      padding: clamp(1.25rem, 2vw, 2rem);
      display: grid;
      gap: 1.5rem;
      background:
        radial-gradient(circle at top left, rgba(17, 92, 158, 0.22), transparent 24%),
        radial-gradient(circle at bottom right, rgba(28, 171, 133, 0.18), transparent 28%),
        linear-gradient(135deg, #eef7ff 0%, #f6fcff 48%, #edf7f4 100%);
    }
    .hero-card, .info-card, .form-card {
      border-radius: 30px;
      border: 1px solid rgba(16, 55, 87, 0.08);
      box-shadow: 0 24px 48px rgba(16, 55, 87, 0.1);
    }
    .hero-card {
      padding: 1.6rem;
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
      background: linear-gradient(135deg, #0f3958, #195b86 65%, #2a7a66);
      color: #f7fbff;
    }
    .hero-brand { display: flex; align-items: center; gap: 1rem; }
    .hero-brand img { width: 72px; height: 72px; object-fit: contain; border-radius: 20px; background: rgba(255,255,255,0.14); padding: 0.65rem; }
    .hero-brand p, .eyebrow { margin: 0; text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.78rem; }
    .hero-brand h1 { margin: 0.35rem 0 0; font-size: clamp(1.8rem, 3vw, 2.6rem); }
    .hero-copy { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
    .hero-copy h2 { margin: 0.4rem 0 0.75rem; font-size: 1.6rem; }
    .hero-copy p { margin: 0; color: rgba(240, 248, 255, 0.84); line-height: 1.65; }
    .login-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.9rem 1.1rem;
      border-radius: 16px;
      background: rgba(255,255,255,0.12);
      color: #fff;
      text-decoration: none;
      white-space: nowrap;
    }
    .content-grid { display: grid; gap: 1.5rem; grid-template-columns: minmax(260px, 0.5fr) minmax(0, 1fr); }
    .info-card, .form-card { background: rgba(255,255,255,0.88); backdrop-filter: blur(16px); padding: 1.5rem; }
    .info-card h3, .form-card h3 { margin: 0.35rem 0 1rem; color: #14395a; }
    .info-card ul { margin: 0; padding-left: 1.2rem; color: #48627e; line-height: 1.8; }
    .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
    label { display: grid; gap: 0.45rem; color: #35506d; }
    .field-error { color: #b63645; font-size: 0.78rem; font-weight: 600; }
    .full-width { grid-column: 1 / -1; }
    input, select, textarea {
      width: 100%;
      padding: 0.9rem 1rem;
      border-radius: 16px;
      border: 1px solid #ccdae9;
      background: #fff;
    }
    .actions { margin-top: 1.25rem; display: flex; justify-content: flex-end; }
    .primary-button {
      border: 0;
      border-radius: 16px;
      background: linear-gradient(135deg, #12466d, #1f7d69);
      color: #fff;
      padding: 0.95rem 1.2rem;
      font-weight: 700;
    }
    .feedback { margin: 0 0 1rem; padding: 0.95rem 1rem; border-radius: 16px; }
    .feedback.success { background: #dff3e8; color: #116149; }
    .feedback.error { background: #ffe8ec; color: #9f2436; }
    @media (max-width: 960px) {
      .hero-card, .content-grid, .hero-copy, .form-grid { grid-template-columns: 1fr; }
      .hero-copy { flex-direction: column; }
      .actions { justify-content: stretch; }
      .primary-button { width: 100%; }
    }
  `,
})
export class LandingPage {
  private readonly api = inject(EnrollmentApiService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = this.formBuilder.group({
    full_name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    contact_number: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    gender: ['Male', Validators.required],
    birthdate: ['', Validators.required],
    address: ['', Validators.required],
    course_id: [null as number | null, Validators.required],
    year_level: [1, Validators.required],
    student_type: ['new' as 'new' | 'old' | 'transferee', Validators.required],
    semester: ['First Semester' as 'First Semester' | 'Second Semester' | 'Summer', Validators.required],
    school_year: ['2026-2027', Validators.required],
  });

  protected courses: Course[] = [];
  protected successMessage = '';
  protected errorMessage = '';
  protected submitting = false;

  constructor() {
    this.api
      .getPublicCatalog()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalog) => {
          this.courses = catalog.courses;
        },
        error: () => {
          this.errorMessage = 'Unable to load the enrollment form catalog right now.';
        },
      });
  }

  protected async submit(): Promise<void> {
    this.successMessage = '';
    this.errorMessage = '';
    this.submitting = true;

    try {
      const result = await firstValueFrom(this.api.submitPublicEnrollment(this.form.getRawValue()));
      this.successMessage = `Enrollment submitted successfully. Your student number is ${result.student.student_number}.`;
      this.form.reset({
        full_name: '',
        email: '',
        contact_number: '',
        gender: 'Male',
        birthdate: '',
        address: '',
        course_id: null,
        year_level: 1,
        student_type: 'new',
        semester: 'First Semester',
        school_year: '2026-2027',
      });
    } catch (error) {
      this.errorMessage = apiErrorMessage(error, 'Unable to submit your enrollment form right now.');
    } finally {
      this.submitting = false;
    }
  }
}
