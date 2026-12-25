import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'ec-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="ec-pagination" [attr.aria-label]="ariaLabel()">
      <p class="ec-pagination-summary ec-tabular-nums">
        @if (totalItems() === 0) {
          Showing 0 results
        } @else {
          Showing {{ rangeStart() }}-{{ rangeEnd() }} of {{ totalItems() }}
        }
      </p>

      @if (totalPages() > 1) {
        <div class="ec-pagination-controls">
          <button
            type="button"
            class="ec-page-btn"
            [disabled]="page() <= 1"
            aria-label="Previous page"
            (click)="goToPage(page() - 1)"
          >
            Prev
          </button>

          @for (item of visiblePages(); track item) {
            @if (item === -1 || item === -2) {
              <span class="ec-page-ellipsis" aria-hidden="true">...</span>
            } @else {
              <button
                type="button"
                class="ec-page-btn ec-tabular-nums"
                [class.ec-page-btn--active]="item === page()"
                [attr.aria-current]="item === page() ? 'page' : null"
                (click)="goToPage(item)"
              >
                {{ item }}
              </button>
            }
          }

          <button
            type="button"
            class="ec-page-btn"
            [disabled]="page() >= totalPages()"
            aria-label="Next page"
            (click)="goToPage(page() + 1)"
          >
            Next
          </button>
        </div>
      }
    </nav>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-pagination {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.75rem 0;
        font-family: var(--ec-font-sans);
      }

      .ec-pagination-summary {
        margin: 0;
        font-size: var(--ec-text-caption, 0.75rem);
        color: var(--ec-text-secondary, #575551);
      }

      .ec-pagination-controls {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }

      .ec-page-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 2rem;
        min-height: 2rem;
        padding: 0 0.5rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 600;
        transition:
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-page-btn:hover:not(:disabled) {
        background-color: var(--ec-bg-subtle, #f2efe9);
        border-color: var(--ec-border-strong, #c9c1b5);
      }

      .ec-page-btn--active {
        border-color: var(--ec-accent-primary, #9e4f3b);
        background-color: var(--ec-accent-primary, #9e4f3b);
        color: var(--ec-accent-ink, #ffffff);
      }

      .ec-page-btn--active:hover:not(:disabled) {
        background-color: var(--ec-accent-hover, #813d2c);
        border-color: var(--ec-accent-hover, #813d2c);
      }

      .ec-page-btn:disabled {
        opacity: 0.48;
        cursor: not-allowed;
      }

      .ec-page-ellipsis {
        padding: 0 0.25rem;
        color: var(--ec-text-muted, #66635d);
        font-size: var(--ec-text-caption, 0.75rem);
      }
    `,
  ],
})
export class EcPaginationComponent {
  readonly page = input<number>(1);
  readonly pageSize = input<number>(20);
  readonly totalItems = input<number>(0);
  readonly ariaLabel = input<string>('Pagination');

  readonly pageChange = output<number>();

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))),
  );

  protected readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) {
      return 0;
    }
    return (this.page() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() =>
    Math.min(this.totalItems(), this.page() * this.pageSize()),
  );

  protected readonly visiblePages = computed<readonly number[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }

    const pages: number[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) {
      pages.push(-1);
    }
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    if (end < total - 1) {
      pages.push(-2);
    }
    pages.push(total);
    return pages;
  });

  protected goToPage(target: number): void {
    const clamped = Math.min(this.totalPages(), Math.max(1, target));
    if (clamped !== this.page()) {
      this.pageChange.emit(clamped);
    }
  }
}
