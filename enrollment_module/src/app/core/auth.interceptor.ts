import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from './auth.service';
import { API_BASE_URL } from './api.config';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const accessToken = authService.getAccessToken();
  const isApiRequest = request.url.startsWith(API_BASE_URL);

  const authenticatedRequest = request.clone({
    ...(isApiRequest ? { withCredentials: true } : {}),
    ...(accessToken && isApiRequest
      ? {
          setHeaders: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : {}),
  });

  return next(authenticatedRequest).pipe(
    catchError((error) => {
      if (error.status === 401 && isApiRequest && !request.url.includes('/auth/login')) {
        authService.clearStoredSession();
        void router.navigateByUrl('/login');
      }

      return throwError(() => error);
    }),
  );
};
