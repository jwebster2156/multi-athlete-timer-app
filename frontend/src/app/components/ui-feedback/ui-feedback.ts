import { Component } from '@angular/core';
import { UiFeedbackService } from '../../services/ui-feedback-service';

@Component({
  selector: 'app-ui-feedback',
  template: `
    @if (feedback.activeConfirm(); as req) {
      <div class="ui-confirm-backdrop p-3" (click)="feedback.respondConfirm(false)">
        <div class="card bg-dark text-white border-secondary shadow-lg ui-confirm-card"
             (click)="$event.stopPropagation()">
          <div class="card-header border-secondary py-2 px-3">
            <h6 class="mb-0 fw-bold">{{ req.title }}</h6>
          </div>
          <div class="card-body py-3 px-3">
            <p class="mb-0 text-light">{{ req.message }}</p>
          </div>
          <div class="card-footer border-secondary d-flex justify-content-end gap-2 py-2 px-3">
            <button type="button"
                    (click)="feedback.respondConfirm(false)"
                    class="btn btn-sm btn-outline-secondary text-light px-3">
              {{ req.cancelText }}
            </button>
            <button type="button"
                    (click)="feedback.respondConfirm(true)"
                    class="btn btn-sm fw-semibold px-3"
                    [class]="req.confirmClass">
              {{ req.confirmText }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (feedback.toasts().length > 0) {
      <div class="ui-toast-stack p-3">
        @for (toast of feedback.toasts(); track toast.id) {
          <div class="ui-toast shadow-lg rounded-pill px-4 py-2 d-flex align-items-center gap-2"
               [class.bg-success]="toast.variant === 'success'"
               [class.text-white]="toast.variant === 'success' || toast.variant === 'danger'"
               [class.bg-danger]="toast.variant === 'danger'"
               [class.bg-info]="toast.variant === 'info'"
               [class.text-dark]="toast.variant === 'info' || toast.variant === 'warning'"
               [class.bg-warning]="toast.variant === 'warning'">
            <span class="small fw-semibold">{{ toast.message }}</span>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .ui-confirm-backdrop {
      position: fixed;
      inset: 0;
      background-color: rgba(0, 0, 0, 0.72);
      z-index: 1090;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .ui-confirm-card {
      width: 100%;
      max-width: 400px;
    }

    .ui-toast-stack {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0.75rem;
      z-index: 1085;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      pointer-events: none;
    }

    .ui-toast {
      max-width: 92vw;
      animation: toast-pop 160ms ease-out;
    }

    @keyframes toast-pop {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `],
})
export class UiFeedback {
  constructor(public feedback: UiFeedbackService) {}
}
