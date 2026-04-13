import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  const response = error.error as { message?: string; errors?: Record<string, string[]> } | string | null;

  if (response && typeof response === 'object' && response.errors) {
    const details = Object.values(response.errors).flat().join(' ');
    return details || response.message || fallback;
  }

  if (response && typeof response === 'object' && response.message) {
    return response.message;
  }

  return fallback;
}
