import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Audience, Department, Subcategory } from '@ec/types';

const AUDIENCES: { id: Audience; label: string }[] = [
  { id: 'all', label: 'All Audiences' },
  { id: 'men', label: 'Men' },
  { id: 'women', label: 'Women' },
  { id: 'kids', label: 'Kids' },
];

const DEPARTMENTS: { id: Department; label: string }[] = [
  { id: 'all', label: 'All Departments' },
  { id: 'clothes', label: 'Clothes' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'accessories', label: 'Accessories' },
];

const SUBCATEGORIES_MAP: Record<Department, { id: Subcategory; label: string }[]> = {
  all: [
    { id: 'all', label: 'All Silhouettes' },
    { id: 'tshirt', label: 'T-Shirt' },
    { id: 'sweater', label: 'Sweater' },
    { id: 'hoodies', label: 'Hoodies' },
    { id: 'running', label: 'Running' },
    { id: 'basketball', label: 'Basketball' },
    { id: 'lifestyle', label: 'Lifestyle' },
    { id: 'hat', label: 'Hat' },
    { id: 'jewelry', label: 'Jewelry' },
    { id: 'socks', label: 'Socks' },
  ],
  clothes: [
    { id: 'all', label: 'All Clothes' },
    { id: 'tshirt', label: 'T-Shirt' },
    { id: 'sweater', label: 'Sweater' },
    { id: 'hoodies', label: 'Hoodies' },
  ],
  shoes: [
    { id: 'all', label: 'All Shoes' },
    { id: 'running', label: 'Running' },
    { id: 'basketball', label: 'Basketball' },
    { id: 'lifestyle', label: 'Lifestyle' },
  ],
  accessories: [
    { id: 'all', label: 'All Accessories' },
    { id: 'hat', label: 'Hat' },
    { id: 'jewelry', label: 'Jewelry' },
    { id: 'socks', label: 'Socks' },
  ],
};

@Component({
  selector: 'app-catalog-filter-drawer',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="pt-6">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-border">
        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            (click)="isOpen.set(true)"
            [class]="
              'type-label flex items-center gap-2.5 h-10 px-4 text-xs tracking-wider transition-all border cursor-pointer ' +
              (activeFilterCount() > 0
                ? 'border-ink bg-ink text-paper shadow-sm'
                : 'border-border-strong bg-paper text-ink hover:border-ink hover:bg-paper')
            "
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
              />
            </svg>
            <span>Filters</span>
            @if (activeFilterCount() > 0) {
              <span class="flex h-4 min-w-4 items-center justify-center rounded-full bg-ctrl-red px-1 text-[10px] font-bold tabular-nums text-paper">
                {{ activeFilterCount() }}
              </span>
            } @else {
              <span class="text-[10px] text-ink-soft" aria-hidden="true">▾</span>
            }
          </button>

          <div class="flex items-center gap-1 border border-border p-1 bg-paper shadow-xs">
            @for (aud of quickAudiences; track aud) {
              <button
                type="button"
                (click)="audienceChange.emit(aud)"
                [class]="
                  'px-2.5 py-1 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ' +
                  (selectedAudience() === aud ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')
                "
              >
                {{ aud === 'all' ? 'All' : aud === 'men' ? 'Men' : 'Women' }}
              </button>
            }
          </div>

          @if (hasFilters()) {
            <div class="flex items-center gap-2 text-xs bg-paper border border-border px-3 py-1.5">
              <span class="text-ink-soft uppercase text-[10px] font-medium">Active:</span>
              <span class="font-semibold text-ink uppercase">
                @if (selectedAudience() !== 'all') {
                  <span>{{ selectedAudience() }} • </span>
                }
                @if (selectedDepartment() !== 'all') {
                  <span>{{ selectedDepartment() }} • </span>
                }
                @if (selectedSubcategory() !== 'all') {
                  <span>{{ selectedSubcategory() }}</span>
                }
                @if (activeFilterCount() === 0) {
                  <span>"{{ searchQuery() }}"</span>
                }
              </span>
              <button
                type="button"
                (click)="resetFilters.emit()"
                title="Clear all filters"
                aria-label="Clear all filters"
                class="ml-1 text-ctrl-red hover:text-ink transition-colors font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
          }
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div class="relative flex-1 sm:w-56">
            <label for="catalog-search-input" class="visually-hidden">Filter pieces</label>
            <input
              id="catalog-search-input"
              type="search"
              placeholder="Filter pieces…"
              spellcheck="false"
              [ngModel]="searchQuery()"
              (ngModelChange)="searchChange.emit($event)"
              class="slip-field h-10 text-xs w-full pl-0"
            />
            @if (searchQuery()) {
              <button
                type="button"
                (click)="searchChange.emit('')"
                aria-label="Clear search"
                class="absolute right-0 top-3 text-xs text-ink-soft hover:text-ctrl-red cursor-pointer"
              >
                ×
              </button>
            }
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <label for="catalog-sort-select" class="text-xs font-semibold text-ink-soft uppercase hidden sm:inline">
              Sort:
            </label>
            <select
              id="catalog-sort-select"
              [ngModel]="sortBy()"
              (ngModelChange)="sortChange.emit($event)"
              class="h-10 px-2.5 text-xs font-medium border border-border-strong bg-paper text-ink outline-none cursor-pointer hover:border-ink transition-colors w-full sm:w-auto"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low → High</option>
              <option value="price-desc">Price: High → Low</option>
            </select>
          </div>
        </div>
      </div>

      <dialog
        #dialogEl
        aria-labelledby="filter-drawer-title"
        closedby="any"
        (close)="onNativeClose()"
        (pointerdown)="onPointerDown($event)"
        (pointerup)="onPointerUp($event)"
        class="m-auto w-full max-w-4xl bg-paper border-t-2 sm:border-2 border-ink shadow-2xl p-5 sm:p-8 text-ink rounded-t-xl sm:rounded-none max-h-[88vh] overflow-y-auto"
      >
        <div class="flex items-start justify-between border-b-2 border-ink pb-5">
          <div>
            <span class="type-label text-xs uppercase tracking-widest text-ink-soft block">
              Interactive Taxonomy Drawer
            </span>
            <h1 id="filter-drawer-title" class="type-display text-2xl sm:text-3xl text-ink mt-1">
              Filter Archive
            </h1>
            <p class="text-xs text-ink-soft mt-1">
              Select Audience, Department, and Garment Silhouette to drill down.
            </p>
          </div>

          <button
            type="button"
            autofocus
            (click)="close()"
            class="type-label px-3 py-1.5 border border-border-strong hover:border-ink hover:bg-ink hover:text-paper transition-all text-xs uppercase tracking-widest cursor-pointer"
          >
            ✕ Close
          </button>
        </div>

        <div class="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          <div class="space-y-3">
            <span class="type-label text-xs uppercase tracking-wider text-ink border-b border-border pb-2 block">
              1. Audience
            </span>
            <div class="space-y-1.5">
              @for (aud of audiences; track aud.id) {
                <button
                  type="button"
                  (click)="audienceChange.emit(aud.id)"
                  [class]="
                    'w-full flex items-center justify-between px-3 py-2 text-xs font-medium transition-all text-left border cursor-pointer ' +
                    (selectedAudience() === aud.id
                      ? 'border-ink bg-ink text-paper font-bold shadow-sm'
                      : 'border-transparent bg-backdrop text-ink hover:bg-paper hover:border-border-strong')
                  "
                >
                  <span class="uppercase">{{ aud.label }}</span>
                  @if (selectedAudience() === aud.id) {
                    <span aria-hidden="true">✓</span>
                  }
                </button>
              }
            </div>
          </div>

          <div class="space-y-3">
            <span class="type-label text-xs uppercase tracking-wider text-ink border-b border-border pb-2 block">
              2. Department
            </span>
            <div class="space-y-1.5">
              @for (dept of departments; track dept.id) {
                <button
                  type="button"
                  (click)="departmentChange.emit(dept.id); subcategoryChange.emit('all')"
                  [class]="
                    'w-full flex items-center justify-between px-3 py-2 text-xs font-medium transition-all text-left border cursor-pointer ' +
                    (selectedDepartment() === dept.id
                      ? 'border-ink bg-ink text-paper font-bold shadow-sm'
                      : 'border-transparent bg-backdrop text-ink hover:bg-paper hover:border-border-strong')
                  "
                >
                  <span class="uppercase">{{ dept.label }}</span>
                  @if (selectedDepartment() === dept.id) {
                    <span aria-hidden="true">✓</span>
                  }
                </button>
              }
            </div>
          </div>

          <div class="space-y-3">
            <span class="type-label text-xs uppercase tracking-wider text-ink border-b border-border pb-2 block">
              3. Silhouette ({{ selectedDepartment() }})
            </span>
            <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              @for (sub of currentSubcategories(); track sub.id) {
                <button
                  type="button"
                  (click)="subcategoryChange.emit(sub.id)"
                  [class]="
                    'w-full flex items-center justify-between px-3 py-2 text-xs font-medium transition-all text-left border cursor-pointer ' +
                    (selectedSubcategory() === sub.id
                      ? 'border-ctrl-red bg-ctrl-red text-paper font-bold shadow-sm'
                      : 'border-transparent bg-backdrop text-ink hover:bg-paper hover:border-border-strong')
                  "
                >
                  <span class="uppercase">{{ sub.label }}</span>
                  @if (selectedSubcategory() === sub.id) {
                    <span aria-hidden="true">✓</span>
                  }
                </button>
              }
            </div>
          </div>
        </div>

        <div class="mt-8 pt-5 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div class="flex items-center gap-3">
            <button
              type="button"
              (click)="resetFilters.emit()"
              class="text-xs font-medium text-ink-soft hover:text-ctrl-red underline underline-offset-4 cursor-pointer"
            >
              Reset all filters
            </button>
            <span class="text-xs text-ink-soft tabular-nums">
              • {{ filteredCount() }} of {{ totalCount() }}
              {{ totalCount() === 1 ? 'item' : 'items' }}
            </span>
          </div>

          <button
            type="button"
            (click)="close()"
            class="type-label h-12 px-7 bg-ink text-paper text-xs uppercase tracking-widest hover:bg-ink-soft transition-all shadow-md active:scale-[0.99] cursor-pointer"
          >
            Apply &amp; View ({{ filteredCount() }})
          </button>
        </div>
      </dialog>
    </div>
  `,
})
export class CatalogFilterDrawerComponent {
  readonly selectedAudience = input.required<Audience>();
  readonly selectedDepartment = input.required<Department>();
  readonly selectedSubcategory = input.required<Subcategory>();
  readonly searchQuery = input.required<string>();
  readonly sortBy = input.required<'featured' | 'price-asc' | 'price-desc'>();
  readonly filteredCount = input.required<number>();
  readonly totalCount = input.required<number>();

  readonly audienceChange = output<Audience>();
  readonly departmentChange = output<Department>();
  readonly subcategoryChange = output<Subcategory>();
  readonly searchChange = output<string>();
  readonly sortChange = output<'featured' | 'price-asc' | 'price-desc'>();
  readonly resetFilters = output<void>();

  protected readonly isOpen = signal(false);
  protected readonly audiences = AUDIENCES;
  protected readonly departments = DEPARTMENTS;
  protected readonly quickAudiences: Audience[] = ['all', 'men', 'women'];

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private pressedOutside = false;

  protected readonly activeFilterCount = computed(
    () =>
      (this.selectedAudience() !== 'all' ? 1 : 0) +
      (this.selectedDepartment() !== 'all' ? 1 : 0) +
      (this.selectedSubcategory() !== 'all' ? 1 : 0),
  );

  protected readonly hasFilters = computed(
    () => this.activeFilterCount() > 0 || Boolean(this.searchQuery().trim()),
  );

  protected readonly currentSubcategories = computed(
    () => SUBCATEGORIES_MAP[this.selectedDepartment()],
  );

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const open = this.isOpen();
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  protected close(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.isOpen.set(false);
    }
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    if (this.isOpen()) this.isOpen.set(false);
  }

  private isOutside(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    );
  }

  protected onPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) this.pressedOutside = this.isOutside(event, dialog);
  }

  protected onPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && this.pressedOutside && this.isOutside(event, dialog)) {
      this.close();
    }
    this.pressedOutside = false;
  }
}
