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

export interface EcSelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

@Component({
  selector: 'ec-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => EcSelectComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="ec-select-shell"
      [class.ec-select-shell--sm]="size() === 'sm'"
      [class.ec-select-shell--md]="size() === 'md'"
      [class.ec-select-shell--lg]="size() === 'lg'"
      [class.ec-select-shell--invalid]="isInvalid()"
      [class.ec-select-shell--disabled]="isDisabled()"
    >
      <select
        class="ec-select-native"
        [id]="resolvedId()"
        [name]="name() || null"
        [disabled]="isDisabled()"
        [required]="isRequired()"
        [attr.aria-label]="ariaLabel() || null"
        [attr.aria-invalid]="isInvalid() ? 'true' : null"
        [attr.aria-describedby]="resolvedDescribedBy()"
        [value]="value()"
        (change)="handleChange($event)"
        (blur)="handleBlur()"
      >
        @if (placeholder()) {
          <option value="" disabled [selected]="value() === ''">{{ placeholder() }}</option>
        }
        @if (options().length > 0) {
          @for (opt of options(); track opt.value) {
            <option
              [value]="opt.value"
              [disabled]="!!opt.disabled"
              [selected]="opt.value === value()"
            >
              {{ opt.label }}
            </option>
          }
        } @else {
          <ng-content />
        }
      </select>

      <svg class="ec-select-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M4.25 6.25L8 10L11.75 6.25"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-select-shell {
        position: relative;
        display: flex;
        align-items: center;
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

      .ec-select-shell--sm {
        min-height: var(--ec-control-height-sm, 2rem);
      }

      .ec-select-shell--md {
        min-height: var(--ec-control-height-md, 2.5rem);
      }

      .ec-select-shell--lg {
        min-height: var(--ec-control-height-lg, 2.875rem);
      }

      .ec-select-shell:hover:not(.ec-select-shell--disabled):not(.ec-select-shell--invalid) {
        border-color: var(--ec-text-secondary, #575551);
      }

      .ec-select-shell:focus-within {
        border-color: var(--ec-focus-ring, #9e4f3b);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ec-focus-ring, #9e4f3b) 22%, transparent);
      }

      .ec-select-shell--invalid {
        border-color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-select-shell--disabled {
        background-color: var(--ec-bg-subtle, #f2efe9);
        opacity: 0.72;
        cursor: not-allowed;
      }

      .ec-select-native {
        appearance: none;
        width: 100%;
        min-height: inherit;
        padding: 0 2.25rem 0 0.75rem;
        border: 0;
        background: transparent;
        color: inherit;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-input-font-size, 0.875rem);
        line-height: 1.4;
        outline: none;
      }

      .ec-select-chevron {
        position: absolute;
        right: 0.625rem;
        width: 1rem;
        height: 1rem;
        color: var(--ec-text-secondary, #575551);
        pointer-events: none;
      }
    `,
  ],
})
export class EcSelectComponent implements ControlValueAccessor {
  private readonly formField = inject(EC_FORM_FIELD_CONTEXT, { optional: true });
  private readonly fallbackId = createUniqueControlId('ec-select');

  readonly options = input<readonly EcSelectOption[]>([]);
  readonly placeholder = input<string>('');
  readonly size = input<'sm' | 'md' | 'lg' | null>(null);
  readonly disabled = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly inputId = input<string | null>(null);
  readonly name = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);

  readonly valueChange = output<string>();
  readonly blurred = output<void>();

  protected readonly value = signal<string>('');
  protected readonly cvaDisabled = signal<boolean>(false);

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

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: string | null | undefined): void {
    this.value.set(val ?? '');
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

  protected handleChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value;
    this.value.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected handleBlur(): void {
    this.onTouched();
    this.blurred.emit();
  }
}
