import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth.guards';
import { Shell } from './layout/shell/shell';
import { DashboardPage } from './pages/dashboard-page/dashboard-page';
import { EvaluationSummaryPage } from './pages/evaluation-summary-page/evaluation-summary-page';
import { LandingPage } from './pages/landing-page/landing-page';
import { LoginPage } from './pages/login-page/login-page';
import { ReportsPage } from './pages/reports-page/reports-page';
import { StudentEvaluationPage } from './pages/student-evaluation-page/student-evaluation-page';
import { SubjectEvaluationPage } from './pages/subject-evaluation-page/subject-evaluation-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'apply', component: LandingPage },
  { path: 'login', component: LoginPage, canActivate: [guestGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardPage },
      { path: 'students', component: StudentEvaluationPage },
      { path: 'subjects', component: SubjectEvaluationPage },
      { path: 'summary', component: EvaluationSummaryPage },
      { path: 'enrollment', redirectTo: 'students', pathMatch: 'full' },
      { path: 'courses', redirectTo: 'students', pathMatch: 'full' },
      { path: 'reports', component: ReportsPage },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
