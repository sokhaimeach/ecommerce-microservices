import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { CAMBODIA_PROVINCES } from '../utils/cambodia-locations';

export const FREE_PP_SHIPPING_THRESHOLD_USD = 100;

export interface FreeShippingProgress {
  readonly remainingUsd: number;
  readonly progressPercent: number;
  readonly unlocked: boolean;
}

export function computeFreeShippingProgress(subtotalUsd: number): FreeShippingProgress {
  const safeSubtotal = Number.isFinite(subtotalUsd) && subtotalUsd > 0 ? subtotalUsd : 0;
  const remainingUsd = Number(Math.max(0, FREE_PP_SHIPPING_THRESHOLD_USD - safeSubtotal).toFixed(2));
  const progressPercent = Math.min(
    100,
    Math.round((safeSubtotal / FREE_PP_SHIPPING_THRESHOLD_USD) * 100),
  );
  return {
    remainingUsd,
    progressPercent,
    unlocked: safeSubtotal >= FREE_PP_SHIPPING_THRESHOLD_USD,
  };
}

export function normalizeCambodiaPhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').trim();
}

const CAMBODIA_PHONE_REGEX = /^(\+855|0)[1-9]\d{7,8}$/;

export function cambodiaPhoneValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    const cleaned = normalizeCambodiaPhone(raw);
    if (!cleaned) {
      return null;
    }
    return CAMBODIA_PHONE_REGEX.test(cleaned)
      ? null
      : { cambodiaPhone: 'Enter a valid Cambodia phone number (e.g. 012 345 678 or +85512345678).' };
  };
}

export function cambodiaProvinceValidator(): ValidatorFn {
  const allowed = new Set<string>(CAMBODIA_PROVINCES);
  return (control: AbstractControl): ValidationErrors | null => {
    const val = typeof control.value === 'string' ? control.value.trim() : '';
    if (!val) {
      return null;
    }
    return allowed.has(val)
      ? null
      : { cambodiaProvince: 'Select a valid Cambodia city or province.' };
  };
}
