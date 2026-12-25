import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ec-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ec-empty" [class.ec-empty--compact]="compact()">
      <div class="ec-empty-icon" aria-hidden="true">
        <ng-content select="[ecEmptyIcon]" />
        @if (!hasCustomIcon()) {
          <svg viewBox="0 0 24 24" fill="none" class="ec-empty-svg">
            <rect
              x="3.5"
              y="5.5"
              width="17"
              height="13"
              rx="2"
              stroke="currentColor"
              stroke-width="1.5"
            />
            <path
              d="M3.5 10.5H8.5L10 12.5H14L15.5 10.5H20.5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
          </svg>
        }
      </div>

      <h3 class="ec-empty-title">{{ title() }}</h3>

      @if (description()) {
        <p class="ec-empty-desc">{{ description() }}</p>
      }

      <div class="ec-empty-actions">
        <ng-content select="[ecEmptyAction]" />
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 3rem 1.5rem;
        border-radius: var(--ec-radius-md, 10px);
        border: 1px dashed var(--ec-border-strong, #c9c1b5);
        background-color: var(--ec-bg-surface, #ffffff);
      }

      .ec-empty--compact {
        padding: 1.75rem 1rem;
      }

      .ec-empty-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 3rem;
        height: 3rem;
        margin-bottom: 0.875rem;
        border-radius: var(--ec-radius-md, 10px);
        background-color: var(--ec-bg-subtle, #f2efe9);
        color: var(--ec-text-secondary, #575551);
      }

      .ec-empty-svg {
        width: 1.5rem;
        height: 1.5rem;
      }

      .ec-empty-title {
        margin: 0;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-h2, 1.125rem);
        font-weight: 600;
        color: var(--ec-text-primary, #161615);
      }

      .ec-empty-desc {
        margin: 0.375rem 0 0;
        max-width: 28rem;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        line-height: 1.5;
        color: var(--ec-text-secondary, #575551);
      }

      .ec-empty-actions:empty {
        display: none;
      }

      .ec-empty-actions {
        margin-top: 1.25rem;
        display: inline-flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.5rem;
      }
    `,
  ],
})
export class EcEmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly compact = input<boolean>(false);
  readonly hasCustomIcon = input<boolean>(false);
}
