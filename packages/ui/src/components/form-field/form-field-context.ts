import { InjectionToken, Signal } from '@angular/core';

export interface EcFormFieldContext {
  readonly controlId: Signal<string>;
  readonly describedBy: Signal<string | null>;
  readonly invalid: Signal<boolean>;
  readonly required: Signal<boolean>;
}

export const EC_FORM_FIELD_CONTEXT = new InjectionToken<EcFormFieldContext>(
  'EC_FORM_FIELD_CONTEXT',
);

let nextFieldId = 0;

export function createUniqueControlId(prefix: string): string {
  nextFieldId += 1;
  return `${prefix}-${nextFieldId}`;
}
