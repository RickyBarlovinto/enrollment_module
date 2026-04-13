import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login-page',
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="login-screen">
      <div class="login-overlay"></div>

      <div class="login-layout">
        <section class="login-card">
          <div class="card-glow"></div>
          <div class="card-body">
            <p class="card-kicker">Login Portal</p>
            <h2>Welcome back</h2>
            <p class="helper">Use your school account to access the enrollment module.</p>

            <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <label>
                <span>Email</span>
                <input formControlName="email" type="email" placeholder="admin@enrollment.test" />
                <small class="error-text" *ngIf="shouldShowError('email', 'required')">Email is required.</small>
                <small class="error-text" *ngIf="shouldShowError('email', 'email')">Enter a valid email address.</small>
              </label>

              <label>
                <span>Password</span>
                <div class="password-field">
                  <input
                    formControlName="password"
                    [type]="showPassword() ? 'text' : 'password'"
                    placeholder="Minimum 8 characters"
                  />
                  <button class="toggle-visibility" type="button" (click)="togglePasswordVisibility()">
                    {{ showPassword() ? 'Hide' : 'Show' }}
                  </button>
                </div>
                <small class="error-text" *ngIf="shouldShowError('password', 'required')">Password is required.</small>
                <small class="error-text" *ngIf="shouldShowError('password', 'minlength')">Password must be at least 8 characters.</small>
              </label>

              <label class="checkbox-row">
                <input formControlName="remember" type="checkbox" />
                <span>Keep me signed in</span>
              </label>

              <p class="feedback error" *ngIf="errorMessage()">{{ errorMessage() }}</p>

              <button class="primary-button" type="submit" [disabled]="isSubmitting()">
                {{ isSubmitting() ? 'Signing in...' : 'Sign In' }}
              </button>
            </form>

            <div class="demo-hint">
              <strong>Demo admin</strong>
              <span>Email: admin@enrollment.test</span>
              <span>Password: Admin@12345</span>
            </div>
          </div>
        </section>
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }

    .login-screen {
      position: relative;
      min-height: 100vh;
      overflow: hidden;
      background:
        linear-gradient(135deg, rgba(5, 21, 36, 0.68), rgba(6, 66, 109, 0.44)),
        url('/campus-photo.jpg') center/cover no-repeat;
      color: #f7fbff;
    }

    .login-overlay {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at top left, rgba(145, 229, 255, 0.36), transparent 25%),
        radial-gradient(circle at bottom right, rgba(90, 211, 255, 0.28), transparent 28%);
      animation: pulseGlow 7s ease-in-out infinite alternate;
    }

    .login-layout {
      position: relative;
      z-index: 1;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 2rem;
    }

    .eyebrow,
    .card-kicker {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 0.78rem;
      color: #c4ecff;
    }

    .feature-card,
    .login-card {
      position: relative;
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(18px);
      box-shadow: 0 28px 60px rgba(3, 18, 31, 0.24);
    }

    .demo-hint strong {
      display: block;
      margin-bottom: 0.3rem;
    }

    .helper {
      margin: 0;
      color: #567795;
      line-height: 1.6;
    }

    .login-card {
      width: min(100%, 440px);
      border-radius: 30px;
      overflow: hidden;
      animation: riseIn 760ms ease;
    }

    .card-glow {
      position: absolute;
      inset: -30% auto auto -30%;
      width: 220px;
      height: 220px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(129, 231, 255, 0.52), transparent 70%);
      filter: blur(12px);
      pointer-events: none;
    }

    .card-body {
      position: relative;
      z-index: 1;
      padding: 2rem;
      color: #103252;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.82), rgba(248, 252, 255, 0.72));
    }

    .card-body h2 {
      margin: 0.5rem 0 0.45rem;
      font-size: 2rem;
      color: #103252;
    }

    form {
      display: grid;
      gap: 1rem;
      margin-top: 1.5rem;
    }

    label {
      display: grid;
      gap: 0.45rem;
      color: #315370;
      font-weight: 600;
    }

    input[type='email'],
    input[type='password'],
    input[type='text'] {
      width: 100%;
      padding: 0.95rem 1rem;
      border-radius: 16px;
      border: 1px solid rgba(104, 189, 236, 0.42);
      background: rgba(255, 255, 255, 0.92);
      color: #12314f;
      outline: none;
      transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
    }

    input[type='email']:focus,
    input[type='password']:focus,
    input[type='text']:focus {
      border-color: #58cfff;
      box-shadow: 0 0 0 4px rgba(88, 207, 255, 0.16);
      transform: translateY(-1px);
    }

    .password-field {
      position: relative;
    }

    .password-field input {
      padding-right: 5rem;
    }

    .toggle-visibility {
      position: absolute;
      top: 50%;
      right: 0.7rem;
      transform: translateY(-50%);
      border: 0;
      background: transparent;
      color: #148dcf;
      font-weight: 700;
      padding: 0.3rem 0.45rem;
    }

    .checkbox-row {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      font-weight: 500;
    }

    .checkbox-row input {
      width: 18px;
      height: 18px;
      accent-color: #37c8ff;
    }

    .primary-button {
      padding: 1rem 1.1rem;
      border: 0;
      border-radius: 18px;
      background: linear-gradient(135deg, #78e6ff, #1dbdff 55%, #0b86d6);
      color: #06223c;
      font-weight: 800;
      letter-spacing: 0.02em;
      box-shadow: 0 18px 30px rgba(24, 165, 230, 0.3);
      transition: transform 180ms ease, box-shadow 180ms ease, filter 180ms ease;
    }

    .primary-button:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 22px 36px rgba(24, 165, 230, 0.36);
      filter: saturate(1.05);
    }

    .primary-button:disabled {
      cursor: wait;
      opacity: 0.75;
    }

    .feedback.error,
    .demo-hint {
      padding: 0.9rem 1rem;
      border-radius: 18px;
    }

    .feedback.error {
      margin: 0;
      background: rgba(255, 231, 235, 0.9);
      color: #9f2436;
      font-weight: 600;
    }

    .error-text {
      color: #b63645;
      font-size: 0.78rem;
      font-weight: 600;
    }

    .demo-hint {
      display: grid;
      gap: 0.3rem;
      margin-top: 1.25rem;
      background: rgba(127, 224, 255, 0.12);
      border: 1px solid rgba(80, 195, 236, 0.22);
      color: #204663;
    }

    @keyframes riseIn {
      from {
        opacity: 0;
        transform: translateY(18px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes pulseGlow {
      from {
        transform: scale(1);
      }
      to {
        transform: scale(1.08);
      }
    }

    @media (max-width: 1024px) {
      .login-layout {
        padding: 1.25rem;
      }
    }

    @media (max-width: 720px) {
      .card-body {
        padding-inline: 1rem;
      }
    }
  `,
})
export class LoginPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly showPassword = signal(false);

  protected readonly form = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    remember: [true],
  });

  protected async submit(): Promise<void> {
    this.errorMessage.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    try {
      await firstValueFrom(this.authService.login(this.form.getRawValue() as { email: string; password: string; remember: boolean }));
      await this.router.navigateByUrl('/dashboard');
    } catch {
      this.errorMessage.set('Unable to sign in. Please check your email and password.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  protected shouldShowError(fieldName: 'email' | 'password', errorKey: string): boolean {
    const control = this.form.controls[fieldName];
    return !!control && control.touched && control.hasError(errorKey);
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((value) => !value);
  }
}
