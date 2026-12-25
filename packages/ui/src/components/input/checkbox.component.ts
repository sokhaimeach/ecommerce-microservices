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

@Component({
  selector: 'ec-checkbox',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => EcCheckboxComponent),
      multi: true,
    },
  ],
  template: `
    <label
      class="ec-checkbox"
      [class.ec-checkbox--disabled]="isDisabled()"
      [attr.for]="resolvedId()"
    >
      <span class="ec-checkbox-box-wrap">
        <input
          type="checkbox"
          class="ec-checkbox-native"
          [id]="resolvedId()"
          [name]="name() || null"
          [checked]="checked()"
          [indeterminate]="indeterminate()"
          [disabled]="isDisabled()"
          [required]="isRequired()"
          [attr.aria-label]="ariaLabel() || null"
          [attr.aria-invalid]="isInvalid() ? 'true' : null"
          [attr.aria-describedby]="resolvedDescribedBy()"
          (change)="handleChange($event)"
          (blur)="handleBlur()"
        />
        <span
          class="ec-checkbox-box"
          [class.ec-checkbox-box--checked]="checked() || indeterminate()"
          [class.ec-checkbox-box--invalid]="isInvalid()"
          aria-hidden="true"
        >
          @if (indeterminate()) {
            <svg class="ec-checkbox-mark" viewBox="0 0 12 12" fill="none">
              <path d="M2.5 6H9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          } @else if (checked()) {
            <svg class="ec-checkbox-mark" viewBox="0 0 12 12" fill="none">
              <path
                d="M2.5 6.2L4.9 8.6L9.5 3.6"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          }
        </span>
      </span>

      @if (label() || description()) {
        <span class="ec-checkbox-text">
          @if (label()) {
            <span class="ec-checkbox-label">{{ label() }}</span>
          }
          @if (description()) {
            <span class="ec-checkbox-desc">{{ description() }}</span>
          }
        </span>
      } @else {
        <span class="ec-checkbox-text"><ng-content /></span>
      }
    </label>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-checkbox {
        display: inline-flex;
        align-items: flex-start;
        gap: 0.625rem;
        user-select: none;
        cursor: pointer;
      }

      .ec-checkbox--disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .ec-checkbox-box-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.25rem;
        height: 1.25rem;
        margin-top: 0.0625rem;
        flex-shrink: 0;
      }

      .ec-checkbox-native {
        position: absolute;
        inset: 0;
        margin: 0;
        opacity: 0;
        width: 100%;
        height: 100%;
      }

      .ec-checkbox-box {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.125rem;
        height: 1.125rem;
        border-radius: var(--ec-radius-xs, 4px);
        border: 1.5px solid var(--ec-border-strong, #c9c1b5);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-accent-ink, #ffffff);
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-checkbox-native:focus-visible + .ec-checkbox-box {
        outline: 2px solid var(--ec-focus-ring, #9e4f3b);
        outline-offset: 2px;
      }

      .ec-checkbox-box--checked {
        border-color: var(--ec-accent-primary, #9e4f3b);
        background-color: var(--ec-accent-primary, #9e4f3b);
      }

      .ec-checkbox-box--invalid {
        border-color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-checkbox-mark {
        width: 0.75rem;
        height: 0.75rem;
      }

      .ec-checkbox-text {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
      }

      .ec-checkbox-label {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 500;
        line-height: 1.4;
        color: var(--ec-text-primary, #161615);
      }

      .ec-checkbox-desc {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        line-height: 1.4;
        color: var(--ec-text-secondary, #575551);
      }

      @media (pointer: coarse) {
        .ec-checkbox {
          min-height: 2.75rem;
          align-items: center;
        }
      }
    `,
  ],
})
export class EcCheckboxComponent implements ControlValueAccessor {
  private readonly formField = inject(EC_FORM_FIELD_CONTEXT, { optional: true });
  private readonly fallbackId = createUniqueControlId('ec-checkbox');

  readonly label = input<string>('');
  readonly description = input<string>('');
  readonly indeterminate = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly inputId = input<string | null>(null);
  readonly name = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);

  readonly checkedChange = output<boolean>();

  protected readonly checked = signal<boolean>(false);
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

  private onChange: (val: boolean) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: boolean | null | undefined): void {
    this.checked.set(Boolean(val));
  }

  registerOnChange(fn: (val: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  protected handleChange(event: Event): void {
    const next = (event.target as HTMLInputElement).checked;
    this.checked.set(next);
    this.onChange(next);
    this.checkedChange.emit(next);
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
