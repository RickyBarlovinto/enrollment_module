import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, tap } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { ApiResponse } from './models';

type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

type LoginResponse = {
  user: AuthUser;
  access_token: string;
  token_type: string;
  access_token_expires_at: string;
  refresh_token: string;
  refresh_token_expires_at: string;
};

type StoredSession = {
  user: AuthUser;
  accessToken: string;
};

const SESSION_STORAGE_KEY = 'enrollment.auth.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly sessionState = signal<StoredSession | null>(this.readStoredSession());

  readonly session = this.sessionState.asReadonly();

  login(payload: { email: string; password: string; remember: boolean }): Observable<StoredSession> {
    return this.http
      .post<ApiResponse<LoginResponse>>(`${API_BASE_URL}/auth/login`, payload, { withCredentials: true })
      .pipe(
        map((response) => ({
          user: response.data.user,
          accessToken: response.data.access_token,
        })),
        tap((session) => this.setSession(session)),
      );
  }

  restoreSession(): Observable<StoredSession | null> {
    const session = this.sessionState();

    if (!session?.accessToken) {
      return of(null);
    }

    return this.http
      .get<ApiResponse<{ user: AuthUser }>>(`${API_BASE_URL}/auth/user`, { withCredentials: true })
      .pipe(
        map((response) => ({
          user: response.data.user,
          accessToken: session.accessToken,
        })),
        tap((restoredSession) => this.setSession(restoredSession)),
        catchError(() => {
          this.clearSession();
          return of(null);
        }),
      );
  }

  logout(): Observable<void> {
    return this.http.post(`${API_BASE_URL}/auth/logout`, {}, { withCredentials: true }).pipe(
      map(() => void 0),
      catchError(() => of(void 0)),
      tap(() => this.clearSession()),
    );
  }

  getAccessToken(): string | null {
    return this.sessionState()?.accessToken ?? null;
  }

  updateUser(user: AuthUser): void {
    const session = this.sessionState();

    if (!session) {
      return;
    }

    this.setSession({
      ...session,
      user,
    });
  }

  isAuthenticated(): boolean {
    return this.sessionState() !== null;
  }

  clearStoredSession(): void {
    this.clearSession();
  }

  private setSession(session: StoredSession): void {
    this.sessionState.set(session);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }

  private clearSession(): void {
    this.sessionState.set(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  private readStoredSession(): StoredSession | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);

    if (!rawSession) {
      return null;
    }

    try {
      return JSON.parse(rawSession) as StoredSession;
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
  }
}
