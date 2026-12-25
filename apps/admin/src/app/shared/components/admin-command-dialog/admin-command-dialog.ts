import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { EcDialogComponent } from '@ec/ui';
import { LucideCornerDownLeft, LucidePlus, LucideSearch } from '@lucide/angular';
import { ADMIN_NAV_GROUPS } from '../admin-sidebar/admin-nav.config';

interface CommandAction {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly group: string;
  readonly route: string;
  readonly queryParams?: Record<string, string>;
}

@Component({
  selector: 'app-admin-command-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EcDialogComponent, LucideSearch, LucideCornerDownLeft, LucidePlus],
  template: `
    <ec-dialog
      [open]="open()"
      title="Command search"
      size="md"
      (closed)="handleClose()"
    >
      <div class="space-y-4">
        <div class="relative">
          <label for="admin-command-input" class="ec-sr-only">
            Search modules, order numbers, SKUs, or customers
          </label>
          <svg
            lucideSearch
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
            aria-hidden="true"
          ></svg>
          <input
            #commandInput
            id="admin-command-input"
            type="search"
            autocomplete="off"
            spellcheck="false"
            [value]="query()"
            (input)="onQueryInput($event)"
            (keydown)="onInputKeydown($event)"
            placeholder="Jump to a module or search order numbers, SKUs, emails..."
            class="h-11 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-10 pr-16 text-sm text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)] focus:border-[var(--ec-accent-primary)] focus:outline-none"
          />
          <kbd
            class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ec-text-muted)]"
          >
            ESC
          </kbd>
        </div>

        <div
          role="listbox"
          aria-label="Command search results"
          class="max-h-80 space-y-1 overflow-y-auto pr-0.5"
        >
          @if (filteredActions().length === 0) {
            <p class="py-8 text-center text-sm text-[var(--ec-text-secondary)]">
              No matching modules or commands found.
            </p>
          } @else {
            @for (action of filteredActions(); track action.id; let idx = $index) {
              <button
                type="button"
                role="option"
                [attr.aria-selected]="activeIndex() === idx"
                (mouseenter)="activeIndex.set(idx)"
                (click)="execute(action)"
                [class]="
                  'flex w-full items-center justify-between gap-3 rounded-[var(--ec-radius-sm)] px-3 py-2.5 text-left text-sm transition ' +
                  (activeIndex() === idx
                    ? 'bg-[var(--ec-accent-soft)] text-[var(--ec-text-primary)]'
                    : 'text-[var(--ec-text-primary)] hover:bg-[var(--ec-bg-subtle)]')
                "
              >
                <span class="flex min-w-0 items-center gap-2.5">
                  @if (action.id === 'quick-new-product') {
                    <svg
                      lucidePlus
                      class="size-4 shrink-0 text-[var(--ec-accent-primary)]"
                      aria-hidden="true"
                    ></svg>
                  } @else {
                    <svg
                      lucideSearch
                      class="size-3.5 shrink-0 text-[var(--ec-text-muted)]"
                      aria-hidden="true"
                    ></svg>
                  }
                  <span class="truncate font-medium">{{ action.label }}</span>
                </span>
                <span class="flex shrink-0 items-center gap-2">
                  <span
                    class="rounded border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ec-text-secondary)]"
                  >
                    {{ action.group }}
                  </span>
                  @if (activeIndex() === idx) {
                    <svg
                      lucideCornerDownLeft
                      class="size-3.5 text-[var(--ec-accent-primary)]"
                      aria-hidden="true"
                    ></svg>
                  }
                </span>
              </button>
            }
          }
        </div>
      </div>

      <div
        ecDialogFooter
        class="flex w-full items-center justify-between text-[11px] text-[var(--ec-text-secondary)]"
      >
        <span>Use Up/Down arrows and Enter to jump</span>
        <span class="ec-tabular-nums">{{ filteredActions().length }} options</span>
      </div>
    </ec-dialog>
  `,
})
export class AdminCommandDialogComponent {
  private readonly router = inject(Router);
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('commandInput');

  readonly open = input<boolean>(false);
  readonly closed = output<void>();

  protected readonly query = signal('');
  protected readonly activeIndex = signal(0);

  private readonly staticActions: readonly CommandAction[] = [
    {
      id: 'quick-new-product',
      label: 'Create new product',
      hint: 'Add a product and variant matrix',
      group: 'Action',
      route: '/products/new',
    },
    ...ADMIN_NAV_GROUPS.flatMap((group) =>
      group.items.map((item) => ({
        id: `nav-${item.id}`,
        label: item.label,
        hint: item.keywords.join(' '),
        group: group.label,
        route: item.route,
      })),
    ),
  ];

  protected readonly filteredActions = computed<readonly CommandAction[]>(() => {
    const raw = this.query().trim();
    const term = raw.toLowerCase();

    if (!term) {
      return this.staticActions;
    }

    const directLookups: CommandAction[] = [
      {
        id: 'search-orders',
        label: `Search orders for "${raw}"`,
        hint: 'Filter orders queue by order number, phone, or email',
        group: 'Lookup',
        route: '/orders',
        queryParams: { search: raw },
      },
      {
        id: 'search-products',
        label: `Search products and SKUs for "${raw}"`,
        hint: 'Filter catalog products and variants',
        group: 'Lookup',
        route: '/products',
        queryParams: { search: raw },
      },
      {
        id: 'search-customers',
        label: `Search customers for "${raw}"`,
        hint: 'Filter customer directory by name or email',
        group: 'Lookup',
        route: '/customers',
        queryParams: { search: raw },
      },
    ];

    const matchingModules = this.staticActions.filter(
      (item) =>
        item.label.toLowerCase().includes(term) ||
        item.group.toLowerCase().includes(term) ||
        item.hint.toLowerCase().includes(term),
    );

    const isOrderLike = /^(?:ORD-|CEC-\d{4,}|\d{5,})/i.test(raw);
    return isOrderLike
      ? [...directLookups, ...matchingModules]
      : [...matchingModules, ...directLookups];
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.query.set('');
        this.activeIndex.set(0);
        queueMicrotask(() => {
          this.inputRef()?.nativeElement.focus();
        });
      }
    });
  }

  protected onQueryInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.query.set(target.value);
    this.activeIndex.set(0);
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    const list = this.filteredActions();
    if (list.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((i) => (i + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((i) => (i - 1 + list.length) % list.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const selected = list[this.activeIndex()] ?? list[0];
      if (selected) {
        this.execute(selected);
      }
    }
  }

  protected execute(action: CommandAction): void {
    void this.router.navigate([action.route], {
      queryParams: action.queryParams,
    });
    this.handleClose();
  }

  protected handleClose(): void {
    this.closed.emit();
  }
}
