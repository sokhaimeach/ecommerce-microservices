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

export {
  EcCardComponent,
  type EcCardPadding,
  type EcCardVariant,
} from './components/card/card.component';
export {
  EcBadgeComponent,
  resolveStatusBadge,
  type EcBadgeTone,
} from './components/badge/badge.component';
export { EcAlertComponent, type EcAlertTone } from './components/alert/alert.component';
export {
  ToastService,
  type EcToastMessage,
  type EcToastOptions,
  type EcToastTone,
} from './components/toast/toast.service';
export { EcToastRegionComponent } from './components/toast/toast-region.component';
export {
  EcSkeletonComponent,
  EcSpinnerComponent,
  type EcSkeletonVariant,
} from './components/skeleton/skeleton.component';
export { EcEmptyStateComponent } from './components/empty-state/empty-state.component';
export {
  DEFAULT_KHR_EXCHANGE_RATE,
  EcMoneyComponent,
  formatKhr,
  formatUsd,
} from './components/money/money.component';

export {
  EcBreadcrumbsComponent,
  type EcBreadcrumbItem,
} from './components/breadcrumbs/breadcrumbs.component';
export { EcTabsComponent, type EcTabItem } from './components/tabs/tabs.component';
export { EcDialogComponent, type EcDialogSize } from './components/dialog/dialog.component';
export { EcDrawerComponent, type EcDrawerSide } from './components/drawer/drawer.component';

export {
  EcDataTableComponent,
  type EcSortState,
  type EcTableCellContext,
  type EcTableColumn,
} from './components/data-table/data-table.component';
export { EcTableToolbarComponent } from './components/data-table/table-toolbar.component';
export { EcPaginationComponent } from './components/data-table/pagination.component';
