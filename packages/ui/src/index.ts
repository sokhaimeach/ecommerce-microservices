export {
  DEFAULT_THEME_STORAGE_KEY,
  EC_THEME_CONFIG,
  provideEcTheme,
  ThemeService,
  type EcThemeConfig,
  type ResolvedTheme,
  type ThemePreference,
} from './theme/theme.service';
export { EcThemeToggleComponent } from './theme/theme-toggle.component';

export {
  EcButtonComponent,
  EcButtonLinkDirective,
  type EcButtonSize,
  type EcButtonVariant,
} from './components/button/button.component';

export {
  createUniqueControlId,
  EC_FORM_FIELD_CONTEXT,
  type EcFormFieldContext,
} from './components/form-field/form-field-context';
export { EcFormFieldComponent } from './components/form-field/form-field.component';

export {
  EcInputComponent,
  type EcInputSize,
  type EcInputType,
} from './components/input/input.component';
export { EcTextareaComponent } from './components/input/textarea.component';
export { EcSelectComponent, type EcSelectOption } from './components/input/select.component';
export { EcCheckboxComponent } from './components/input/checkbox.component';
export { EcSwitchComponent } from './components/input/switch.component';
