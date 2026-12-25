import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type EcAlertTone = 'info' | 'success' | 'warning' | 'danger';

@Component({
  selector: 'ec-alert',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ec-alert"
      [class]="alertClasses()"
      [attr.role]="role()"
      [attr.aria-live]="tone() === 'danger' ? 'assertive' : 'polite'"
    >
      <span class="ec-alert-icon-wrap" aria-hidden="true">
        @switch (tone()) {
          @case ('success') {
            <svg class="ec-alert-icon" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.5" />
              <path
                d="M5.25 8.2L7.1 10.05L10.9 6"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          }
          @case ('warning') {
            <svg class="ec-alert-icon" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 2.25L14.25 13.25H1.75L8 2.25Z"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linejoin="round"
              />
              <path d="M8 6.25V9.5M8 11.4V11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          }
          @case ('danger') {
            <svg class="ec-alert-icon" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.5" />
              <path
                d="M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          }
          @default {
            <svg class="ec-alert-icon" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.5" />
              <path d="M8 7.25V11.25M8 4.85V4.95" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          }
        }
      </span>

      <div class="ec-alert-body">
        @if (title()) {
          <p class="ec-alert-title">{{ title() }}</p>
        }
        <div class="ec-alert-content">
          <ng-content />
        </div>
      </div>

      <div class="ec-alert-actions">
        <ng-content select="[ecAlertAction]" />
        @if (dismissible()) {
          <button
            type="button"
            class="ec-alert-dismiss"
            aria-label="Dismiss alert"
            (click)="dismissed.emit()"
          >
            <svg class="ec-alert-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-alert {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.875rem 1rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid transparent;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        line-height: 1.5;
      }

      .ec-alert--info {
        background-color: var(--ec-status-info-bg, #eff6fc);
        border-color: var(--ec-status-info-border, #b8d4ee);
        color: var(--ec-status-info-text, #1e4e79);
      }

      .ec-alert--success {
        background-color: var(--ec-status-success-bg, #ecf5f0);
        border-color: var(--ec-status-success-border, #b9dec8);
        color: var(--ec-status-success-text, #1f5135);
      }

      .ec-alert--warning {
        background-color: var(--ec-status-warning-bg, #fef9e7);
        border-color: var(--ec-status-warning-border, #f5d98e);
        color: var(--ec-status-warning-text, #854d0e);
      }

      .ec-alert--danger {
        background-color: var(--ec-status-danger-bg, #fdf0f1);
        border-color: var(--ec-status-danger-border, #f2b8bf);
        color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-alert-icon-wrap {
        display: inline-flex;
        padding-top: 0.125rem;
        flex-shrink: 0;
      }

      .ec-alert-icon {
        width: 1rem;
        height: 1rem;
      }

      .ec-alert-body {
        flex: 1 1 auto;
        min-width: 0;
      }

      .ec-alert-title {
        margin: 0 0 0.125rem;
        font-weight: 600;
      }

      .ec-alert-content {
        font-weight: 400;
      }

      .ec-alert-actions {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        flex-shrink: 0;
      }

      .ec-alert-dismiss {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.75rem;
        height: 1.75rem;
        border: 0;
        border-radius: var(--ec-radius-xs, 4px);
        background: transparent;
        color: inherit;
      }

      .ec-alert-dismiss:hover {
        background-color: color-mix(in srgb, currentColor 12%, transparent);
      }
    `,
  ],
})
export class EcAlertComponent {
  readonly tone = input<EcAlertTone>('info');
  readonly title = input<string>('');
  readonly dismissible = input<boolean>(false);

  readonly dismissed = output<void>();

  protected readonly role = computed(() => (this.tone() === 'danger' ? 'alert' : 'status'));
  protected readonly alertClasses = computed(() => `ec-alert--${this.tone()}`);
}
