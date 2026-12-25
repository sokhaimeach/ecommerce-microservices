import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { createUniqueControlId } from '../form-field/form-field-context';

export type EcDialogSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'ec-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="ec-dialog"
      [class]="'ec-dialog--' + size()"
      [attr.aria-labelledby]="title() ? titleId : null"
      [attr.aria-label]="!title() ? ariaLabel() || 'Dialog' : null"
      (cancel)="handleCancel($event)"
      (click)="handleBackdropClick($event)"
      (keydown.escape)="handleEscapeKey($event)"
    >
      <div class="ec-dialog-surface" (click)="$event.stopPropagation()">
        @if (title() || !preventClose()) {
          <header class="ec-dialog-header">
            @if (title()) {
              <h2 [id]="titleId" class="ec-dialog-title">{{ title() }}</h2>
            }
            @if (!preventClose()) {
              <button
                type="button"
                class="ec-dialog-close"
                aria-label="Close dialog"
                (click)="requestClose()"
              >
                <svg class="ec-dialog-close-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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

        <div class="ec-dialog-body">
          <ng-content />
        </div>

        <footer class="ec-dialog-footer">
          <ng-content select="[ecDialogFooter]" />
        </footer>
      </div>
    </dialog>
  `,
  styles: [
    `
      .ec-dialog {
        margin: auto;
        padding: 0;
        border: 0;
        border-radius: var(--ec-radius-md, 10px);
        background: transparent;
        color: var(--ec-text-primary, #161615);
        max-width: calc(100vw - 2rem);
        max-height: calc(100dvh - 2rem);
        overflow: visible;
        overscroll-behavior: contain;
      }

      .ec-dialog::backdrop {
        background-color: var(--ec-bg-overlay, rgba(22, 22, 21, 0.52));
        backdrop-filter: blur(3px);
        overscroll-behavior: contain;
      }

      .ec-dialog--sm {
        width: min(26.25rem, calc(100vw - 2rem));
      }

      .ec-dialog--md {
        width: min(35rem, calc(100vw - 2rem));
      }

      .ec-dialog--lg {
        width: min(47.5rem, calc(100vw - 2rem));
      }

      .ec-dialog-surface {
        display: flex;
        flex-direction: column;
        max-height: calc(100dvh - 2rem);
        border-radius: var(--ec-radius-md, 10px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-surface, #ffffff);
        box-shadow: var(--ec-shadow-modal);
        overflow: hidden;
      }

      .ec-dialog-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
      }

      .ec-dialog-title {
        margin: 0;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-h2, 1.125rem);
        font-weight: 600;
        line-height: 1.35;
        color: var(--ec-text-primary, #161615);
      }

      .ec-dialog-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: 0;
        border-radius: var(--ec-radius-sm, 6px);
        background: transparent;
        color: var(--ec-text-secondary, #575551);
        flex-shrink: 0;
      }

      .ec-dialog-close:hover {
        background-color: var(--ec-bg-subtle, #f2efe9);
        color: var(--ec-text-primary, #161615);
      }

      .ec-dialog-close-icon {
        width: 1rem;
        height: 1rem;
      }

      .ec-dialog-body {
        padding: 1.25rem;
        overflow-y: auto;
      }

      .ec-dialog-footer:empty {
        display: none;
      }

      .ec-dialog-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.625rem;
        padding: 0.875rem 1.25rem;
        border-top: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-subtle, #f2efe9);
      }
    `,
  ],
})
export class EcDialogComponent {
  private readonly document = inject(DOCUMENT);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private previousActiveElement: HTMLElement | null = null;

  protected readonly titleId = createUniqueControlId('ec-dialog-title');

  readonly open = input<boolean>(false);
  readonly title = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly size = input<EcDialogSize>('md');
  readonly preventClose = input<boolean>(false);

  readonly closed = output<void>();

  private readonly isOpen = computed(() => this.open());

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      if (!dialog) {
        return;
      }

      if (this.isOpen()) {
        this.openDialog(dialog);
      } else {
        this.closeDialog(dialog);
      }
    });
  }

  protected handleCancel(event: Event): void {
    event.preventDefault();
    if (!this.preventClose()) {
      this.requestClose();
    }
  }

  protected handleEscapeKey(event: Event): void {
    if (!this.open()) {
      return;
    }
    event.preventDefault();
    if (!this.preventClose()) {
      this.requestClose();
    }
  }

  protected handleBackdropClick(event: MouseEvent): void {
    if (this.preventClose()) {
      return;
    }
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && event.target === dialog) {
      this.requestClose();
    }
  }

  protected requestClose(): void {
    if (this.preventClose()) {
      return;
    }
    this.closed.emit();
  }

  private openDialog(dialog: HTMLDialogElement): void {
    if (dialog.open) {
      return;
    }
    const active = this.document.activeElement;
    this.previousActiveElement = active instanceof HTMLElement ? active : null;

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  private closeDialog(dialog: HTMLDialogElement): void {
    if (dialog.open || dialog.hasAttribute('open')) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
    if (this.previousActiveElement && typeof this.previousActiveElement.focus === 'function') {
      this.previousActiveElement.focus();
      this.previousActiveElement = null;
    }
  }
}
