import { InjectionToken } from '@angular/core';

export interface DialogRefLike<T = unknown, TResult = unknown> {
  close(result?: TResult): void;
}

export const APP_DIALOG_DATA = new InjectionToken<unknown>('APP_DIALOG_DATA');
export const APP_DIALOG_REF = new InjectionToken<DialogRefLike>('APP_DIALOG_REF');

export function createNoopDialogRef<TResult = unknown>(): DialogRefLike<unknown, TResult> {
  return {
    close: () => undefined
  };
}
