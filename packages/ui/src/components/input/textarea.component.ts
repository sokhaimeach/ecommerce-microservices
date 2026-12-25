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
  selector: 'ec-textarea',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => EcTextareaComponent),
      multi: true,
    },
  ],
  template: `
    <div class="ec-textarea-wrap">
      <textarea
        class="ec-textarea-native"
        [class.ec-textarea-native--invalid]="isInvalid()"
        [class.ec-textarea-native--disabled]="isDisabled()"
        [style.resize]="resize()"
        [id]="resolvedId()"
        [name]="name() || null"
        [rows]="rows()"
        [value]="value()"
        [placeholder]="placeholder()"
        [disabled]="isDisabled()"
        [readOnly]="readonly()"
        [required]="isRequired()"
        [attr.maxlength]="maxlength() ?? null"
        [attr.aria-label]="ariaLabel() || null"
        [attr.aria-invalid]="isInvalid() ? 'true' : null"
        [attr.aria-describedby]="resolvedDescribedBy()"
        (input)="handleInput($event)"
        (blur)="handleBlur()"
      ></textarea>

      @if (maxlength()) {
        <div class="ec-textarea-count ec-tabular-nums" aria-live="polite">
          {{ value().length }} / {{ maxlength() }}
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-textarea-wrap {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }

      .ec-textarea-native {
        width: 100%;
        padding: 0.625rem 0.75rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid var(--ec-border-strong, #c9c1b5);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        font-family: var(--ec-font-sans);
        font-size: var(--ec-input-font-size, 0.875rem);
        line-height: 1.5;
        transition:
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          box-shadow var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-textarea-native::placeholder {
        color: var(--ec-text-muted, #66635d);
      }

      .ec-textarea-native:hover:not(:disabled):not(.ec-textarea-native--invalid) {
        border-color: var(--ec-text-secondary, #575551);
      }

      .ec-textarea-native:focus-visible {
        outline: none;
        border-color: var(--ec-focus-ring, #9e4f3b);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ec-focus-ring, #9e4f3b) 22%, transparent);
      }

      .ec-textarea-native--invalid {
        border-color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-textarea-native--invalid:focus-visible {
        border-color: var(--ec-status-danger-text, #9f1d2c);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ec-status-danger-text, #9f1d2c) 22%, transparent);
      }

      .ec-textarea-native--disabled {
        background-color: var(--ec-bg-subtle, #f2efe9);
        opacity: 0.72;
        cursor: not-allowed;
      }

      .ec-textarea-count {
        align-self: flex-end;
        font-size: var(--ec-text-caption, 0.75rem);
        color: var(--ec-text-secondary, #575551);
      }
    `,
  ],
})
export class EcTextareaComponent implements ControlValueAccessor {
  private readonly formField = inject(EC_FORM_FIELD_CONTEXT, { optional: true });
  private readonly fallbackId = createUniqueControlId('ec-textarea');

  readonly placeholder = input<string>('');
  readonly rows = input<number>(4);
  readonly disabled = input<boolean>(false);
  readonly readonly = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly maxlength = input<number | null>(null);
  readonly resize = input<'none' | 'vertical' | 'both'>('vertical');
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

  protected handleInput(event: Event): void {
    const next = (event.target as HTMLTextAreaElement).value;
    this.value.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected handleBlur(): void {
    this.onTouched();
    this.blurred.emit();
  }
}
