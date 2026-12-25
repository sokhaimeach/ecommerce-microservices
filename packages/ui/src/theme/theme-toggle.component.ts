import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ThemePreference, ThemeService } from './theme.service';

interface ThemeOption {
  readonly value: ThemePreference;
  readonly label: string;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

@Component({
  selector: 'ec-theme-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (mode() === 'segmented') {
      <div
        class="ec-theme-segmented"
        [class.ec-theme-segmented--sm]="size() === 'sm'"
        role="radiogroup"
        [attr.aria-label]="ariaLabel()"
      >
        @for (option of options; track option.value) {
          <button
            type="button"
            role="radio"
            class="ec-theme-option"
            [class.ec-theme-option--active]="themeService.preference() === option.value"
            [attr.aria-checked]="themeService.preference() === option.value"
            (click)="select(option.value)"
          >
            @switch (option.value) {
              @case ('light') {
                <svg class="ec-theme-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.5" />
                  <path
                    d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              }
              @case ('dark') {
                <svg class="ec-theme-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M13.2 9.8A5.5 5.5 0 0 1 6.2 2.8a5.5 5.5 0 1 0 7 7Z"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linejoin="round"
                  />
                </svg>
              }
              @case ('system') {
                <svg class="ec-theme-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect
                    x="2"
                    y="2.75"
                    width="12"
                    height="8.5"
                    rx="1.5"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <path
                    d="M5.5 13.5H10.5M8 11.25V13.5"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              }
            }
            @if (showLabels()) {
              <span>{{ option.label }}</span>
            } @else {
              <span class="ec-sr-only">{{ option.label }} theme</span>
            }
          </button>
        }
      </div>
    } @else {
      <button
        type="button"
        class="ec-theme-icon-btn"
        [class.ec-theme-icon-btn--sm]="size() === 'sm'"
        [attr.aria-label]="toggleLabel()"
        [attr.title]="toggleLabel()"
        (click)="themeService.toggle()"
      >
        @if (themeService.isDark()) {
          <svg class="ec-theme-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        } @else {
          <svg class="ec-theme-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M13.2 9.8A5.5 5.5 0 0 1 6.2 2.8a5.5 5.5 0 1 0 7 7Z"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
          </svg>
        }
      </button>
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-theme-segmented {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border-radius: var(--ec-radius-sm, 6px);
        background-color: var(--ec-bg-subtle, #f2efe9);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
      }

      .ec-theme-option {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
        min-height: 2rem;
        padding: 0 0.625rem;
        border: 1px solid transparent;
        border-radius: calc(var(--ec-radius-sm, 6px) - 2px);
        background: transparent;
        color: var(--ec-text-secondary, #575551);
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 600;
        line-height: 1;
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-theme-segmented--sm .ec-theme-option {
        min-height: 1.75rem;
        padding: 0 0.5rem;
      }

      .ec-theme-option:hover {
        color: var(--ec-text-primary, #161615);
      }

      .ec-theme-option--active {
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        border-color: var(--ec-border-subtle, #e5e0d8);
      }

      .ec-theme-icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-theme-icon-btn--sm {
        width: 2rem;
        height: 2rem;
      }

      .ec-theme-icon-btn:hover {
        background-color: var(--ec-bg-subtle, #f2efe9);
        border-color: var(--ec-border-strong, #c9c1b5);
      }

      .ec-theme-icon {
        width: 1rem;
        height: 1rem;
        flex-shrink: 0;
      }

      @media (pointer: coarse) {
        .ec-theme-option,
        .ec-theme-icon-btn {
          min-height: 2.75rem;
          min-width: 2.75rem;
        }
      }
    `,
  ],
})
export class EcThemeToggleComponent {
  readonly themeService = inject(ThemeService);

  readonly mode = input<'segmented' | 'icon'>('segmented');
  readonly size = input<'sm' | 'md'>('sm');
  readonly showLabels = input<boolean>(true);
  readonly ariaLabel = input<string>('Color theme');

  protected readonly options = THEME_OPTIONS;

  protected readonly toggleLabel = computed(() =>
    this.themeService.isDark() ? 'Switch to light mode' : 'Switch to dark mode',
  );

  protected select(preference: ThemePreference): void {
    this.themeService.setPreference(preference);
  }
}
