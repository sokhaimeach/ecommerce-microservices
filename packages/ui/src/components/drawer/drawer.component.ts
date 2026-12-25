import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { createUniqueControlId } from '../form-field/form-field-context';

export type EcDrawerSide = 'right' | 'left' | 'bottom';

@Component({
  selector: 'ec-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="ec-drawer-root" (click)="handleBackdropClick($event)">
        <div
          #panelEl
          class="ec-drawer-panel"
          [class]="'ec-drawer-panel--' + side()"
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          [attr.aria-labelledby]="title() ? titleId : null"
          [attr.aria-label]="!title() ? ariaLabel() || 'Drawer' : null"
          (click)="$event.stopPropagation()"
        >
          @if (title() || !preventClose()) {
            <header class="ec-drawer-header">
              @if (title()) {
                <h2 [id]="titleId" class="ec-drawer-title">{{ title() }}</h2>
              }
              @if (!preventClose()) {
                <button
                  type="button"
                  class="ec-drawer-close"
                  aria-label="Close drawer"
                  (click)="requestClose()"
                >
                  <svg class="ec-drawer-close-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                    />
                  </svg>
                </button>
              }
            </header>
          }

          <div class="ec-drawer-body">
            <ng-content />
          </div>

          <footer class="ec-drawer-footer">
            <ng-content select="[ecDrawerFooter]" />
          </footer>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .ec-drawer-root {
        position: fixed;
        inset: 0;
        z-index: 80;
        display: flex;
        background-color: var(--ec-bg-overlay, rgba(22, 22, 21, 0.52));
        backdrop-filter: blur(2px);
        overscroll-behavior: contain;
      }

      .ec-drawer-panel {
        display: flex;
        flex-direction: column;
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        box-shadow: var(--ec-shadow-modal);
        outline: none;
        animation: ec-drawer-in var(--ec-duration-base, 220ms) var(--ec-ease-out, ease) both;
      }

      .ec-drawer-panel--right {
        margin-left: auto;
        width: min(28rem, 100vw);
        height: 100dvh;
        border-left: 1px solid var(--ec-border-subtle, #e5e0d8);
        --ec-drawer-from: translate3d(100%, 0, 0);
      }

      .ec-drawer-panel--left {
        margin-right: auto;
        width: min(22rem, 100vw);
        height: 100dvh;
        border-right: 1px solid var(--ec-border-subtle, #e5e0d8);
        --ec-drawer-from: translate3d(-100%, 0, 0);
      }

      .ec-drawer-panel--bottom {
        margin-top: auto;
        width: 100vw;
        max-height: 85dvh;
        border-top: 1px solid var(--ec-border-subtle, #e5e0d8);
        border-top-left-radius: var(--ec-radius-lg, 16px);
        border-top-right-radius: var(--ec-radius-lg, 16px);
        --ec-drawer-from: translate3d(0, 100%, 0);
      }

      @keyframes ec-drawer-in {
        from {
          transform: var(--ec-drawer-from, translate3d(100%, 0, 0));
        }
        to {
          transform: translate3d(0, 0, 0);
        }
      }

      .ec-drawer-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
      }

      .ec-drawer-title {
        margin: 0;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-h2, 1.125rem);
        font-weight: 600;
        color: var(--ec-text-primary, #161615);
      }

      .ec-drawer-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: 0;
        border-radius: var(--ec-radius-sm, 6px);
        background: transparent;
        color: var(--ec-text-secondary, #575551);
      }

      .ec-drawer-close:hover {
        background-color: var(--ec-bg-subtle, #f2efe9);
        color: var(--ec-text-primary, #161615);
      }

      .ec-drawer-close-icon {
        width: 1rem;
        height: 1rem;
      }

      .ec-drawer-body {
        flex: 1 1 auto;
        padding: 1.25rem;
        overflow-y: auto;
      }

      .ec-drawer-footer:empty {
        display: none;
      }

      .ec-drawer-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.625rem;
        padding: 0.875rem 1.25rem;
        border-top: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      @media (prefers-reduced-motion: reduce) {
        .ec-drawer-panel {
          animation: none;
        }
      }
    `,
  ],
})
export class EcDrawerComponent {
  private readonly document = inject(DOCUMENT);
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panelEl');
  private previousActiveElement: HTMLElement | null = null;

  protected readonly titleId = createUniqueControlId('ec-drawer-title');

  readonly open = input<boolean>(false);
  readonly side = input<EcDrawerSide>('right');
  readonly title = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly preventClose = input<boolean>(false);

  readonly closed = output<void>();

  constructor() {
    effect(() => {
      if (this.open()) {
        const active = this.document.activeElement;
        this.previousActiveElement = active instanceof HTMLElement ? active : null;
        queueMicrotask(() => {
          this.panelRef()?.nativeElement.focus();
        });
      } else if (
        this.previousActiveElement &&
        typeof this.previousActiveElement.focus === 'function'
      ) {
        this.previousActiveElement.focus();
        this.previousActiveElement = null;
      }
    });
  }

  @HostListener('document:keydown.escape', ['$event'])
  protected onEscape(event: Event): void {
    if (!this.open() || this.preventClose()) {
      return;
    }
    event.preventDefault();
    this.requestClose();
  }

  protected handleBackdropClick(event: MouseEvent): void {
    if (this.preventClose()) {
      return;
    }
    if (event.target === event.currentTarget) {
      this.requestClose();
    }
  }

  protected requestClose(): void {
    if (this.preventClose()) {
      return;
    }
    this.closed.emit();
  }
}
