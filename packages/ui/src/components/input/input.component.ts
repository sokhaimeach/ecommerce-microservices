import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  createUniqueControlId,
  EC_FORM_FIELD_CONTEXT,
} from '../form-field/form-field-context';

export type EcInputType = 'text' | 'email' | 'password' | 'search' | 'number' | 'tel' | 'url';
export type EcInputSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'ec-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => EcInputComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="ec-input-shell"
      [class.ec-input-shell--sm]="size() === 'sm'"
      [class.ec-input-shell--md]="size() === 'md'"
      [class.ec-input-shell--lg]="size() === 'lg'"
      [class.ec-input-shell--invalid]="isInvalid()"
      [class.ec-input-shell--disabled]="isDisabled()"
    >
      <input
        class="ec-input-native"
        [id]="resolvedId()"
        [name]="name() || null"
        [type]="resolvedInputType()"
        [value]="value()"
        [placeholder]="placeholder()"
        [disabled]="isDisabled()"
        [readOnly]="readonly()"
        [required]="isRequired()"
        [attr.autocomplete]="autocomplete() || null"
        [attr.inputmode]="inputmode() || null"
        [attr.min]="min() ?? null"
        [attr.max]="max() ?? null"
        [attr.step]="step() ?? null"
        [attr.maxlength]="maxlength() ?? null"
        [attr.aria-label]="ariaLabel() || null"
        [attr.aria-invalid]="isInvalid() ? 'true' : null"
        [attr.aria-describedby]="resolvedDescribedBy()"
        (input)="handleInput($event)"
        (blur)="handleBlur()"
      />

      @if (showClearButton()) {
        <button
          type="button"
          class="ec-input-action"
          aria-label="Clear input"
          (click)="clear()"
        >
          <svg class="ec-input-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      }

      @if (type() === 'password') {
        <button
          type="button"
          class="ec-input-action"
          [attr.aria-label]="passwordVisible() ? 'Hide password' : 'Show password'"
          [attr.aria-pressed]="passwordVisible()"
          [disabled]="isDisabled()"
          (click)="togglePasswordVisibility()"
        >
          @if (passwordVisible()) {
            <svg class="ec-input-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 2.5L13.5 13.5M6.6 6.7A2 2 0 0 0 9.3 9.4M4.3 4.8C2.9 5.7 2 7 1.7 8c.9 2.4 3.4 4.2 6.3 4.2 1.1 0 2.2-.3 3.1-.8M6.5 3.9c.5-.1 1-.2 1.5-.2 2.9 0 5.4 1.8 6.3 4.3-.4 1-.9 1.8-1.6 2.5"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          } @else {
            <svg class="ec-input-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M1.7 8C2.6 5.5 5.1 3.7 8 3.7s5.4 1.8 6.3 4.3c-.9 2.5-3.4 4.3-6.3 4.3S2.6 10.5 1.7 8Z"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
              <circle cx="8" cy="8" r="2" stroke="currentColor" stroke-width="1.4" />
            </svg>
          }
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-input-shell {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        width: 100%;
        min-height: var(--ec-control-height-default, 2.5rem);
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid var(--ec-border-strong, #c9c1b5);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        transition:
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          box-shadow var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-input-shell--sm {
        min-height: var(--ec-control-height-sm, 2rem);
      }

      .ec-input-shell--md {
        min-height: var(--ec-control-height-md, 2.5rem);
      }

      .ec-input-shell--lg {
        min-height: var(--ec-control-height-lg, 2.875rem);
      }

      .ec-input-shell:hover:not(.ec-input-shell--disabled):not(.ec-input-shell--invalid) {
        border-color: var(--ec-text-secondary, #575551);
      }

      .ec-input-shell:focus-within {
        border-color: var(--ec-focus-ring, #9e4f3b);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ec-focus-ring, #9e4f3b) 22%, transparent);
      }

      .ec-input-shell--invalid {
        border-color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-input-shell--invalid:focus-within {
        border-color: var(--ec-status-danger-text, #9f1d2c);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ec-status-danger-text, #9f1d2c) 22%, transparent);
      }

      .ec-input-shell--disabled {
        background-color: var(--ec-bg-subtle, #f2efe9);
        opacity: 0.72;
        cursor: not-allowed;
      }

      .ec-input-native {
        flex: 1 1 auto;
        min-width: 0;
        width: 100%;
        padding: 0 0.75rem;
        border: 0;
        background: transparent;
        color: inherit;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-input-font-size, 0.875rem);
        line-height: 1.4;
        outline: none;
      }

      .ec-input-native::placeholder {
        color: var(--ec-text-muted, #66635d);
      }

      .ec-input-action {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        margin-right: 0.25rem;
        border: 0;
        border-radius: var(--ec-radius-xs, 4px);
        background: transparent;
        color: var(--ec-text-secondary, #575551);
      }

      .ec-input-action:hover:not(:disabled) {
        background-color: var(--ec-bg-subtle, #f2efe9);
        color: var(--ec-text-primary, #161615);
      }

      .ec-input-icon {
        width: 1rem;
        height: 1rem;
      }
    `,
  ],
})
export class EcInputComponent implements ControlValueAccessor {
  private readonly formField = inject(EC_FORM_FIELD_CONTEXT, { optional: true });
  private readonly fallbackId = createUniqueControlId('ec-input');

  readonly type = input<EcInputType>('text');
  readonly size = input<EcInputSize | null>(null);
  readonly placeholder = input<string>('');
  readonly autocomplete = input<string | null>(null);
  readonly inputmode = input<string | null>(null);
  readonly disabled = input<boolean>(false);
  readonly readonly = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly clearable = input<boolean>(false);
  readonly inputId = input<string | null>(null);
  readonly name = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);
  readonly min = input<string | number | null>(null);
  readonly max = input<string | number | null>(null);
  readonly step = input<string | number | null>(null);
  readonly maxlength = input<number | null>(null);

  readonly valueChange = output<string>();
  readonly blurred = output<void>();

  protected readonly value = signal<string>('');
  protected readonly cvaDisabled = signal<boolean>(false);
  protected readonly passwordVisible = signal<boolean>(false);

  protected readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());
  protected readonly isInvalid = computed(
    () => this.invalid() || Boolean(this.formField?.invalid()),
  );
  protected readonly isRequired = computed(
    () => this.required() || Boolean(this.formField?.required()),
  );
  protected readonly resolvedId = computed(
    () => this.inputId() || this.formField?.controlId() || this.fallbackId,
  );
  protected readonly resolvedDescribedBy = computed(
    () => this.ariaDescribedBy() || this.formField?.describedBy() || null,
  );
  protected readonly resolvedInputType = computed<string>(() => {
    if (this.type() === 'password' && this.passwordVisible()) {
      return 'text';
    }
    return this.type();
  });
  protected readonly showClearButton = computed(
    () =>
      (this.clearable() || this.type() === 'search') &&
      this.value().length > 0 &&
      !this.isDisabled() &&
      !this.readonly(),
  );

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: string | number | null | undefined): void {
    this.value.set(val === null || val === undefined ? '' : String(val));
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  protected handleInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected handleBlur(): void {
    this.onTouched();
    this.blurred.emit();
  }

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected clear(): void {
    this.value.set('');
    this.onChange('');
    this.valueChange.emit('');
  }
}
