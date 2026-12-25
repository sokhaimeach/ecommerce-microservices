import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
} from '@angular/core';
import {
  createUniqueControlId,
  EC_FORM_FIELD_CONTEXT,
  EcFormFieldContext,
} from './form-field-context';

@Component({
  selector: 'ec-form-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: EC_FORM_FIELD_CONTEXT,
      useExisting: forwardRef(() => EcFormFieldComponent),
    },
  ],
  template: `
    <div class="ec-field" [class.ec-field--invalid]="invalid()">
      @if (label()) {
        <div class="ec-field-label-row">
          <label class="ec-field-label" [attr.for]="controlId()">
            {{ label() }}
            @if (required()) {
              <span class="ec-field-required" aria-hidden="true">*</span>
            }
          </label>
          @if (!required() && optionalText()) {
            <span class="ec-field-optional">{{ optionalText() }}</span>
          }
        </div>
      }

      <div class="ec-field-control">
        <ng-content />
      </div>

      @if (error()) {
        <p [id]="errorId()" class="ec-field-error" role="alert">
          {{ error() }}
        </p>
      }

      @if (hint()) {
        <p [id]="hintId()" class="ec-field-hint">
          {{ hint() }}
        </p>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-field {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
      }

      .ec-field-label-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .ec-field-label {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 600;
        line-height: 1.4;
        color: var(--ec-text-primary, #161615);
      }

      .ec-field-required {
        color: var(--ec-status-danger-text, #9f1d2c);
        margin-left: 0.125rem;
      }

      .ec-field-optional {
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 500;
        color: var(--ec-text-secondary, #575551);
      }

      .ec-field-control {
        display: block;
      }

      .ec-field-error {
        margin: 0;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 500;
        line-height: 1.4;
        color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-field-hint {
        margin: 0;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 400;
        line-height: 1.4;
        color: var(--ec-text-secondary, #575551);
      }
    `,
  ],
})
export class EcFormFieldComponent implements EcFormFieldContext {
  private readonly fallbackId = createUniqueControlId('ec-field');

  readonly label = input<string>('');
  readonly hint = input<string>('');
  readonly error = input<string | null | undefined>(null);
  readonly required = input<boolean>(false);
  readonly optionalText = input<string>('');
  readonly forId = input<string | null>(null);
  readonly invalidState = input<boolean>(false);

  readonly controlId = computed(() => this.forId() || this.fallbackId);
  readonly errorId = computed(() => `${this.controlId()}-error`);
  readonly hintId = computed(() => `${this.controlId()}-hint`);
  readonly invalid = computed(() => Boolean(this.error()) || this.invalidState());

  readonly describedBy = computed<string | null>(() => {
    const ids: string[] = [];
    if (this.error()) {
      ids.push(this.errorId());
    }
    if (this.hint()) {
      ids.push(this.hintId());
    }
    return ids.length > 0 ? ids.join(' ') : null;
  });
}
