import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';

export interface EcTabItem {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
  readonly disabled?: boolean;
}

@Component({
  selector: 'ec-tabs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ec-tabs-list"
      role="tablist"
      [attr.aria-label]="ariaLabel()"
      (keydown)="handleKeydown($event)"
    >
      @for (tab of tabs(); track tab.id) {
        <button
          #tabButton
          type="button"
          role="tab"
          class="ec-tab-btn"
          [class.ec-tab-btn--active]="activeId() === tab.id"
          [id]="'ec-tab-' + tab.id"
          [disabled]="!!tab.disabled"
          [attr.aria-selected]="activeId() === tab.id"
          [attr.aria-controls]="panelIdPrefix() ? panelIdPrefix() + '-' + tab.id : null"
          [attr.tabindex]="activeId() === tab.id ? 0 : -1"
          (click)="selectTab(tab)"
        >
          <span>{{ tab.label }}</span>
          @if (tab.count !== undefined && tab.count !== null) {
            <span class="ec-tab-count ec-tabular-nums">{{ tab.count }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-tabs-list {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
      }

      .ec-tabs-list::-webkit-scrollbar {
        display: none;
      }

      .ec-tab-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.5rem;
        padding: 0.5rem 0.875rem;
        border: 0;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: var(--ec-text-secondary, #575551);
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 600;
        white-space: nowrap;
        transition:
          color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-tab-btn:hover:not(:disabled) {
        color: var(--ec-text-primary, #161615);
      }

      .ec-tab-btn--active {
        color: var(--ec-text-primary, #161615);
        border-bottom-color: var(--ec-accent-primary, #9e4f3b);
      }

      .ec-tab-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .ec-tab-count {
        padding: 0.0625rem 0.375rem;
        border-radius: var(--ec-radius-xs, 4px);
        background-color: var(--ec-bg-subtle, #f2efe9);
        color: var(--ec-text-secondary, #575551);
        font-size: var(--ec-text-caption, 0.75rem);
      }
    `,
  ],
})
export class EcTabsComponent {
  readonly tabs = input.required<readonly EcTabItem[]>();
  readonly activeId = input.required<string>();
  readonly ariaLabel = input<string>('Sections');
  readonly panelIdPrefix = input<string>('');

  readonly activeIdChange = output<string>();

  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabButton');

  protected selectTab(tab: EcTabItem): void {
    if (tab.disabled) {
      return;
    }
    this.activeIdChange.emit(tab.id);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    const enabledTabs = this.tabs().filter((tab) => !tab.disabled);
    if (enabledTabs.length === 0) {
      return;
    }

    const currentIdx = enabledTabs.findIndex((tab) => tab.id === this.activeId());
    let nextIdx = -1;

    switch (event.key) {
      case 'ArrowRight':
        nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % enabledTabs.length;
        break;
      case 'ArrowLeft':
        nextIdx =
          currentIdx < 0 ? enabledTabs.length - 1 : (currentIdx - 1 + enabledTabs.length) % enabledTabs.length;
        break;
      case 'Home':
        nextIdx = 0;
        break;
      case 'End':
        nextIdx = enabledTabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const targetTab = enabledTabs[nextIdx];
    this.activeIdChange.emit(targetTab.id);

    const allTabs = this.tabs();
    const domIndex = allTabs.findIndex((tab) => tab.id === targetTab.id);
    const buttonRef = this.tabButtons()[domIndex];
    buttonRef?.nativeElement.focus();
  }
}
