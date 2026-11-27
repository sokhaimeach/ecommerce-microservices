import { Customer } from '@ec/types';

export type ValidationErrors = Partial<
  Record<keyof Customer | 'cardNumber' | 'cardExpiry' | 'cardCvc', string>
>;

export interface CheckoutFormState extends Customer {
  cardNumber?: string;
  cardExpiry?: string;
  cardCvc?: string;
}

export function validateCustomer(data: CheckoutFormState): {
  isValid: boolean;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};

  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Please enter the recipient full name.';
  }

  const cleanPhone = (data.phone || '').replace(/[\s\-()]/g, '');
  const isCambodianPhone = /^(0\d{8,9}|\+855\d{8,9}|\d{8,10})$/.test(cleanPhone);
  if (!cleanPhone) {
    errors.phone = 'Phone number is required for courier delivery.';
  } else if (!isCambodianPhone) {
    errors.phone = 'Enter a valid phone number (e.g., 012 345 678 or +855 12 345 678).';
  }

  if (data.email && data.email.trim().length > 0) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(data.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
  }

  if (!data.cityProvince || data.cityProvince.trim().length < 2) {
    errors.cityProvince = 'Please select or enter your City / Province.';
  }

  if (!data.streetAddress || data.streetAddress.trim().length < 3) {
    errors.streetAddress = 'Please enter your street number and house address.';
  }

  if (
    data.cityProvince === 'Phnom Penh' &&
    (!data.khanDistrict || data.khanDistrict.trim().length < 2)
  ) {
    errors.khanDistrict = 'Please select your Khan / District in Phnom Penh.';
  }

  if (data.paymentMethod === 'card') {
    const rawCard = (data.cardNumber || '').replace(/\s/g, '');
    if (!rawCard || rawCard.length < 13 || rawCard.length > 19) {
      errors.cardNumber = 'Enter a valid card number (16 digits).';
    }

    if (!data.cardExpiry || !/^\d{2}\/\d{2}$/.test(data.cardExpiry.trim())) {
      errors.cardExpiry = 'Expiry format must be MM/YY.';
    }

    if (!data.cardCvc || data.cardCvc.trim().length < 3) {
      errors.cardCvc = 'CVC must be 3 or 4 digits.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
