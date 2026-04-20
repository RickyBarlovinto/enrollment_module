import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';

import { LoadingService } from './loading.service';

export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  const loadingService = inject(LoadingService);
  const shouldTrack = !request.context.get(SKIP_GLOBAL_LOADING);

  if (shouldTrack) {
    loadingService.beginHttp();
  }

  return next(request).pipe(
    finalize(() => {
      if (shouldTrack) {
        loadingService.endHttp();
      }
    }),
  );
};
