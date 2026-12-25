import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  computed,
  input,
  output,
} from '@angular/core';

export type EcButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type EcButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'ec-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [type]="type()"
      class="ec-btn"
      [class]="buttonClasses()"
      [disabled]="isDisabled()"
      [attr.aria-busy]="loading() ? 'true' : null"
      [attr.aria-label]="ariaLabel() || null"
      (click)="handleClick($event)"
    >
      @if (loading()) {
        <span class="ec-btn-spinner" aria-hidden="true"></span>
      }
      <span class="ec-btn-content" [class.ec-btn-content--hidden]="loading()">
        <ng-content />
      </span>
    </button>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      :host([data-full-width='true']) {
        display: flex;
        width: 100%;
      }

      .ec-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid transparent;
        font-family: var(--ec-font-sans);
        font-weight: 600;
        line-height: 1;
        text-decoration: none;
        white-space: nowrap;
        user-select: none;
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          opacity var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-btn--full {
        width: 100%;
      }

      /* Sizes */
      .ec-btn--sm {
        min-height: var(--ec-control-height-sm, 2rem);
        padding: 0 0.75rem;
        font-size: var(--ec-text-caption, 0.75rem);
      }

      .ec-btn--md {
        min-height: var(--ec-control-height-md, 2.5rem);
        padding: 0 1rem;
        font-size: var(--ec-text-body, 0.875rem);
      }

      .ec-btn--lg {
        min-height: var(--ec-control-height-lg, 2.875rem);
        padding: 0 1.25rem;
        font-size: var(--ec-text-body, 0.875rem);
      }

      @media (pointer: coarse) {
        .ec-btn--sm {
          min-height: 2.75rem;
        }
      }

      /* Variants */
      .ec-btn--primary {
        background-color: var(--ec-accent-primary, #9e4f3b);
        color: var(--ec-accent-ink, #ffffff);
      }

      .ec-btn--primary:hover:not(:disabled) {
        background-color: var(--ec-accent-hover, #813d2c);
      }

      .ec-btn--secondary {
        background-color: var(--ec-secondary-bg, #161615);
        color: var(--ec-secondary-ink, #faf8f5);
      }

      .ec-btn--secondary:hover:not(:disabled) {
        background-color: var(--ec-secondary-hover, #2d2c2a);
      }

      .ec-btn--outline {
        background-color: var(--ec-bg-surface, #ffffff);
        border-color: var(--ec-border-strong, #c9c1b5);
        color: var(--ec-text-primary, #161615);
      }

      .ec-btn--outline:hover:not(:disabled) {
        background-color: var(--ec-bg-subtle, #f2efe9);
        border-color: var(--ec-text-primary, #161615);
      }

      .ec-btn--ghost {
        background-color: transparent;
        color: var(--ec-text-primary, #161615);
      }

      .ec-btn--ghost:hover:not(:disabled) {
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-btn--danger {
        background-color: var(--ec-status-danger-solid, #9f1d2c);
        color: var(--ec-status-danger-solid-ink, #ffffff);
      }

      .ec-btn--danger:hover:not(:disabled) {
        background-color: var(--ec-status-danger-solid-hover, #821623);
      }

      .ec-btn:active:not(:disabled) {
        transform: translateY(0.5px);
      }

      .ec-btn:disabled {
        opacity: 0.56;
        cursor: not-allowed;
      }

      .ec-btn-content {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
      }

      .ec-btn-content--hidden {
        visibility: hidden;
      }

      .ec-btn-spinner {
        position: absolute;
        width: 1em;
        height: 1em;
        border: 2px solid currentColor;
        border-right-color: transparent;
        border-radius: 50%;
        animation: ec-spin 0.65s linear infinite;
      }

      @keyframes ec-spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
  host: {
    '[attr.data-full-width]': 'fullWidth() ? "true" : null',
  },
})
export class EcButtonComponent {
  readonly variant = input<EcButtonVariant>('primary');
  readonly size = input<EcButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input<boolean>(false);
  readonly loading = input<boolean>(false);
  readonly fullWidth = input<boolean>(false);
  readonly ariaLabel = input<string | null>(null);

  readonly pressed = output<MouseEvent>();

  protected readonly isDisabled = computed(() => this.disabled() || this.loading());

  protected readonly buttonClasses = computed(() => {
    const classes = [`ec-btn--${this.variant()}`, `ec-btn--${this.size()}`];
    if (this.fullWidth()) {
      classes.push('ec-btn--full');
    }
    return classes.join(' ');
  });

  protected handleClick(event: MouseEvent): void {
    if (this.isDisabled()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    this.pressed.emit(event);
  }
}

@Directive({
  selector: 'a[ecButton]',
  standalone: true,
  host: {
    '[attr.data-ec-button-variant]': 'variant()',
    '[attr.data-ec-button-size]': 'size()',
    '[style.display]': 'fullWidth() ? "flex" : "inline-flex"',
    '[style.width]': 'fullWidth() ? "100%" : null',
    '[style.alignItems]': '"center"',
    '[style.justifyContent]': '"center"',
    '[style.gap]': '"0.5rem"',
    '[style.borderRadius]': '"var(--ec-radius-sm, 6px)"',
    '[style.fontFamily]': '"var(--ec-font-sans)"',
    '[style.fontWeight]': '"600"',
    '[style.textDecoration]': '"none"',
    '[style.lineHeight]': '"1"',
    '[style.minHeight]': 'minHeightStyle()',
    '[style.padding]': 'paddingStyle()',
    '[style.fontSize]': 'fontSizeStyle()',
    '[style.backgroundColor]': 'backgroundStyle()',
    '[style.color]': 'colorStyle()',
    '[style.border]': 'borderStyle()',
  },
})
export class EcButtonLinkDirective {
  readonly variant = input<EcButtonVariant>('primary', { alias: 'ecButtonVariant' });
  readonly size = input<EcButtonSize>('md', { alias: 'ecButtonSize' });
  readonly fullWidth = input<boolean>(false, { alias: 'ecButtonFullWidth' });

  protected readonly minHeightStyle = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'var(--ec-control-height-sm, 2rem)';
      case 'lg':
        return 'var(--ec-control-height-lg, 2.875rem)';
      default:
        return 'var(--ec-control-height-md, 2.5rem)';
    }
  });

  protected readonly paddingStyle = computed(() => {
    switch (this.size()) {
      case 'sm':
        return '0 0.75rem';
      case 'lg':
        return '0 1.25rem';
      default:
        return '0 1rem';
    }
  });

  protected readonly fontSizeStyle = computed(() =>
    this.size() === 'sm' ? 'var(--ec-text-caption, 0.75rem)' : 'var(--ec-text-body, 0.875rem)',
  );

  protected readonly backgroundStyle = computed(() => {
    switch (this.variant()) {
      case 'secondary':
        return 'var(--ec-secondary-bg, #161615)';
      case 'outline':
        return 'var(--ec-bg-surface, #ffffff)';
      case 'ghost':
        return 'transparent';
      case 'danger':
        return 'var(--ec-status-danger-solid, #9f1d2c)';
      default:
        return 'var(--ec-accent-primary, #9e4f3b)';
    }
  });

  protected readonly colorStyle = computed(() => {
    switch (this.variant()) {
      case 'secondary':
        return 'var(--ec-secondary-ink, #faf8f5)';
      case 'outline':
      case 'ghost':
        return 'var(--ec-text-primary, #161615)';
      case 'danger':
        return 'var(--ec-status-danger-solid-ink, #ffffff)';
      default:
        return 'var(--ec-accent-ink, #ffffff)';
    }
  });

  protected readonly borderStyle = computed(() =>
    this.variant() === 'outline'
      ? '1px solid var(--ec-border-strong, #c9c1b5)'
      : '1px solid transparent',
  );
}
