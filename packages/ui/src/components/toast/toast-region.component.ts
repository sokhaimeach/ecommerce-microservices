import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { EcToastMessage, ToastService } from './toast.service';

@Component({
  selector: 'ec-toast-region',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ec-toast-region" aria-label="Notifications">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="ec-toast"
          [class]="'ec-toast--' + toast.tone"
          [attr.role]="toast.tone === 'danger' ? 'alert' : 'status'"
          [attr.aria-live]="toast.tone === 'danger' ? 'assertive' : 'polite'"
          (mouseenter)="pause(toast)"
          (mouseleave)="resume(toast)"
          (focusin)="pause(toast)"
          (focusout)="resume(toast)"
        >
          <div class="ec-toast-body">
            <p class="ec-toast-title">{{ toast.title }}</p>
            @if (toast.description) {
              <p class="ec-toast-desc">{{ toast.description }}</p>
            }
          </div>

          <button
            type="button"
            class="ec-toast-close"
            aria-label="Dismiss notification"
            (click)="toastService.dismiss(toast.id)"
          >
            <svg class="ec-toast-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .ec-toast-region {
        position: fixed;
        top: 1rem;
        right: 1rem;
        z-index: 90;
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
        width: min(24rem, calc(100vw - 2rem));
        pointer-events: none;
      }

      @media (max-width: 639px) {
        .ec-toast-region {
          top: auto;
          bottom: 1rem;
          left: 50%;
          right: auto;
          transform: translateX(-50%);
        }
      }

      .ec-toast {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.875rem 1rem;
        border-radius: var(--ec-radius-md, 10px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-elevated, #ffffff);
        color: var(--ec-text-primary, #161615);
        box-shadow: var(--ec-shadow-modal);
        font-family: var(--ec-font-sans);
      }

      .ec-toast--success {
        border-color: var(--ec-status-success-border, #b9dec8);
        background-color: var(--ec-status-success-bg, #ecf5f0);
        color: var(--ec-status-success-text, #1f5135);
      }

      .ec-toast--warning {
        border-color: var(--ec-status-warning-border, #f5d98e);
        background-color: var(--ec-status-warning-bg, #fef9e7);
        color: var(--ec-status-warning-text, #854d0e);
      }

      .ec-toast--danger {
        border-color: var(--ec-status-danger-border, #f2b8bf);
        background-color: var(--ec-status-danger-bg, #fdf0f1);
        color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-toast--info {
        border-color: var(--ec-status-info-border, #b8d4ee);
        background-color: var(--ec-status-info-bg, #eff6fc);
        color: var(--ec-status-info-text, #1e4e79);
      }

      .ec-toast-body {
        flex: 1 1 auto;
        min-width: 0;
      }

      .ec-toast-title {
        margin: 0;
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 600;
        line-height: 1.4;
      }

      .ec-toast-desc {
        margin: 0.125rem 0 0;
        font-size: var(--ec-text-caption, 0.75rem);
        line-height: 1.45;
      }

      .ec-toast-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.75rem;
        height: 1.75rem;
        border: 0;
        border-radius: var(--ec-radius-xs, 4px);
        background: transparent;
        color: inherit;
        flex-shrink: 0;
      }

      .ec-toast-close:hover {
        background-color: color-mix(in srgb, currentColor 12%, transparent);
      }

      .ec-toast-icon {
        width: 1rem;
        height: 1rem;
      }
    `,
  ],
})
export class EcToastRegionComponent {
  readonly toastService = inject(ToastService);

  protected pause(toast: EcToastMessage): void {
    this.toastService.pause(toast.id);
  }

  protected resume(toast: EcToastMessage): void {
    this.toastService.resume(toast.id);
  }
}
