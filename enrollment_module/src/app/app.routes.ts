import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth.guards';
import { Shell } from './layout/shell/shell';
import { CoursesPage } from './pages/courses-page/courses-page';
import { DashboardPage } from './pages/dashboard-page/dashboard-page';
import { LandingPage } from './pages/landing-page/landing-page';
import { LoginPage } from './pages/login-page/login-page';
import { ReportsPage } from './pages/reports-page/reports-page';
import { StudentsPage } from './pages/students-page/students-page';
import { SubjectsPage } from './pages/subjects-page/subjects-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingPage },
  { path: 'login', component: LoginPage, canActivate: [guestGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardPage },
      { path: 'students', component: StudentsPage },
      { path: 'courses', component: CoursesPage },
      { path: 'subjects', component: SubjectsPage },
      { path: 'reports', component: ReportsPage },
    ],
  },
  { path: '**', redirectTo: '' },
];
