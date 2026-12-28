import { Injectable, signal } from '@angular/core';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  confirmClass: string;
  resolve: (confirmed: boolean) => void;
}

export interface ToastMessage {
  id: number;
  message: string;
  variant: 'success' | 'info' | 'warning' | 'danger';
}

@Injectable({
  providedIn: 'root',
})
export class UiFeedbackService {
  readonly activeConfirm = signal<ConfirmRequest | null>(null);
  readonly toasts = signal<ToastMessage[]>([]);
  private nextToastId = 1;

  confirm(
    message: string,
    options?: {
      title?: string;
      confirmText?: string;
      cancelText?: string;
      confirmClass?: string;
    }
  ): Promise<boolean> {
    // If a confirm is already open, resolve it as cancelled first
    const existing = this.activeConfirm();
    if (existing) {
      existing.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      this.activeConfirm.set({
        title: options?.title ?? 'Confirm Action',
        message,
        confirmText: options?.confirmText ?? 'Confirm',
        cancelText: options?.cancelText ?? 'Cancel',
        confirmClass: options?.confirmClass ?? 'btn-danger',
        resolve,
      });
    });
  }

  respondConfirm(confirmed: boolean): void {
    const req = this.activeConfirm();
    this.activeConfirm.set(null);
    if (req) {
      req.resolve(confirmed);
    }
  }

  showToast(
    message: string,
    variant: 'success' | 'info' | 'warning' | 'danger' = 'success',
    durationMs: number = 3000
  ): void {
    const id = this.nextToastId++;
    this.toasts.update((list) => [...list, { id, message, variant }]);

    setTimeout(() => {
      this.dismissToast(id);
    }, durationMs);
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((toast) => toast.id !== id));
  }
}
