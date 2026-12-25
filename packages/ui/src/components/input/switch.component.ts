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
  selector: 'ec-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => EcSwitchComponent),
      multi: true,
    },
  ],
  template: `
    <div class="ec-switch-row" [class.ec-switch-row--disabled]="isDisabled()">
      <button
        type="button"
        role="switch"
        class="ec-switch-track"
        [class.ec-switch-track--checked]="checked()"
        [id]="resolvedId()"
        [disabled]="isDisabled()"
        [attr.aria-checked]="checked()"
        [attr.aria-label]="!label() ? ariaLabel() || null : null"
        [attr.aria-labelledby]="label() ? labelId() : null"
        [attr.aria-invalid]="isInvalid() ? 'true' : null"
        [attr.aria-describedby]="resolvedDescribedBy()"
        (click)="toggle()"
        (blur)="handleBlur()"
      >
        <span class="ec-switch-thumb" aria-hidden="true"></span>
      </button>

      @if (label() || description()) {
        <div class="ec-switch-text">
          @if (label()) {
            <label class="ec-switch-label" [id]="labelId()" [attr.for]="resolvedId()">
              {{ label() }}
            </label>
          }
          @if (description()) {
            <span class="ec-switch-desc">{{ description() }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-switch-row {
        display: inline-flex;
        align-items: center;
        gap: 0.625rem;
      }

      .ec-switch-row--disabled {
        opacity: 0.6;
      }

      .ec-switch-track {
        position: relative;
        display: inline-flex;
        align-items: center;
        width: 2.5rem;
        height: 1.375rem;
        padding: 2px;
        border-radius: var(--ec-radius-full, 9999px);
        border: 1px solid var(--ec-border-strong, #c9c1b5);
        background-color: var(--ec-bg-subtle, #f2efe9);
        flex-shrink: 0;
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-switch-track--checked {
        border-color: var(--ec-accent-primary, #9e4f3b);
        background-color: var(--ec-accent-primary, #9e4f3b);
      }

      .ec-switch-thumb {
        width: 1rem;
        height: 1rem;
        border-radius: 50%;
        background-color: var(--ec-bg-surface, #ffffff);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
        transform: translateX(0);
        transition: transform var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-switch-track--checked .ec-switch-thumb {
        background-color: var(--ec-accent-ink, #ffffff);
        transform: translateX(1.125rem);
      }

      .ec-switch-text {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
      }

      .ec-switch-label {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 500;
        line-height: 1.4;
        color: var(--ec-text-primary, #161615);
      }

      .ec-switch-desc {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        line-height: 1.4;
        color: var(--ec-text-secondary, #575551);
      }

      @media (pointer: coarse) {
        .ec-switch-row {
          min-height: 2.75rem;
        }
      }
    `,
  ],
})
export class EcSwitchComponent implements ControlValueAccessor {
  private readonly formField = inject(EC_FORM_FIELD_CONTEXT, { optional: true });
  private readonly fallbackId = createUniqueControlId('ec-switch');

  readonly label = input<string>('');
  readonly description = input<string>('');
  readonly disabled = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly inputId = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);

  readonly checkedChange = output<boolean>();

  protected readonly checked = signal<boolean>(false);
  protected readonly cvaDisabled = signal<boolean>(false);

  protected readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());
  protected readonly isInvalid = computed(
    () => this.invalid() || Boolean(this.formField?.invalid()),
  );
  protected readonly resolvedId = computed(
    () => this.inputId() || this.formField?.controlId() || this.fallbackId,
  );
  protected readonly labelId = computed(() => `${this.resolvedId()}-label`);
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

  protected toggle(): void {
    if (this.isDisabled()) {
      return;
    }
    const next = !this.checked();
    this.checked.set(next);
    this.onChange(next);
    this.checkedChange.emit(next);
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
