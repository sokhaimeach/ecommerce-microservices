import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcDialogComponent,
  EcEmptyStateComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcSkeletonComponent,
  ToastService,
} from '@ec/ui';
import {
  LucideEdit,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideTrash2,
} from '@lucide/angular';
import {
  AdminApiService,
  AdminCategory,
  AdminCategoryPayload,
} from '../../core/services/admin-api.service';

function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      const nested = rec['error'];
      if (nested && typeof nested === 'object') {
        const msg = (nested as Record<string, unknown>)['message'];
        if (typeof msg === 'string' && msg) return msg;
      }
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      if (typeof rec['message'] === 'string' && rec['message']) return rec['message'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcEmptyStateComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSkeletonComponent,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideEdit,
    LucideTrash2,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Category Management
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Create, edit, reorder, toggle visibility, and safely remove storefront taxonomy groups.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <ec-button variant="outline" size="sm" [loading]="loading()" (pressed)="load()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Refresh</span>
          </ec-button>
          <ec-button variant="primary" size="sm" (pressed)="openCreateDialog()">
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span>New category</span>
          </ec-button>
        </div>
      </header>

      <section
        aria-label="Category metrics"
        class="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Total Categories
          </p>
          <p class="ec-tabular-nums mt-1.5 text-2xl font-bold text-[var(--ec-text-primary)]">
            {{ categories().length }}
          </p>
        </article>
        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Active on Storefront
          </p>
          <p class="ec-tabular-nums mt-1.5 text-2xl font-bold text-[var(--ec-text-primary)]">
            {{ activeCount() }}
          </p>
        </article>
        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Linked Products
          </p>
          <p class="ec-tabular-nums mt-1.5 text-2xl font-bold text-[var(--ec-text-primary)]">
            {{ totalLinkedProducts() }}
          </p>
        </article>
      </section>

      <section
        class="overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]"
      >
        <div
          class="flex flex-col gap-3 border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="relative w-full sm:max-w-sm">
            <label for="category-search" class="ec-sr-only">Search categories</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="category-search"
              type="search"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
              placeholder="Search name, slug, or department..."
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] pl-9 pr-3 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)] focus:border-[var(--ec-accent-primary)] focus:outline-none"
            />
          </div>

          <span class="ec-tabular-nums text-xs text-[var(--ec-text-secondary)]">
            Showing {{ filteredCategories().length }} of {{ categories().length }}
          </span>
        </div>

        @if (error(); as err) {
          <div class="p-4">
            <ec-alert tone="danger" title="Unable to load categories">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="load()">
                Retry
              </ec-button>
            </ec-alert>
          </div>
        } @else if (loading()) {
          <div class="space-y-3 p-5" aria-busy="true">
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
          </div>
        } @else if (filteredCategories().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No categories found"
              description="Create a storefront category or adjust your search filter."
            >
              <ec-button variant="primary" size="sm" (pressed)="openCreateDialog()">
                Create category
              </ec-button>
            </ec-empty-state>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-[760px] w-full text-left text-xs">
              <caption class="ec-sr-only">Storefront catalog categories</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">Order</th>
                  <th scope="col" class="px-4 py-3">Category</th>
                  <th scope="col" class="px-4 py-3">Department</th>
                  <th scope="col" class="px-4 py-3">Audience</th>
                  <th scope="col" class="px-4 py-3">Products</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (cat of filteredCategories(); track cat.id) {
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="ec-tabular-nums px-5 py-3 font-semibold text-[var(--ec-text-secondary)]">
                      {{ cat.sort_order ?? 0 }}
                    </td>
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[var(--ec-text-primary)]">{{ cat.name }}</p>
                      <p class="ec-tabular-nums text-[11px] text-[var(--ec-text-muted)]">
                        /{{ cat.slug }}
                      </p>
                    </td>
                    <td class="px-4 py-3 capitalize text-[var(--ec-text-secondary)]">
                      {{ cat.department || 'clothes' }}
                    </td>
                    <td class="px-4 py-3 capitalize text-[var(--ec-text-secondary)]">
                      {{ cat.audience || 'unisex' }}
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 font-semibold text-[var(--ec-text-primary)]">
                      <a
                        routerLink="/products"
                        [queryParams]="{ search: cat.name }"
                        class="hover:underline"
                      >
                        {{ cat.product_count ?? 0 }}
                      </a>
                    </td>
                    <td class="px-4 py-3">
                      <button
                        type="button"
                        (click)="toggleActive(cat)"
                        [disabled]="togglingId() === cat.id"
                        class="inline-flex items-center"
                        [attr.aria-label]="
                          (cat.is_active !== false ? 'Deactivate ' : 'Activate ') + cat.name
                        "
                      >
                        <ec-badge [tone]="cat.is_active !== false ? 'success' : 'neutral'" size="sm">
                          {{ cat.is_active !== false ? 'Active' : 'Hidden' }}
                        </ec-badge>
                      </button>
                    </td>
                    <td class="px-5 py-3 text-right">
                      <div class="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          (click)="openEditDialog(cat)"
                          class="inline-flex items-center gap-1 rounded border border-[var(--ec-border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
                        >
                          <svg lucideEdit class="size-3.5" aria-hidden="true"></svg>
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          (click)="requestDelete(cat)"
                          class="inline-flex items-center gap-1 rounded border border-[var(--ec-status-danger-border)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-status-danger-text)] transition hover:bg-[var(--ec-status-danger-bg)]"
                        >
                          <svg lucideTrash2 class="size-3.5" aria-hidden="true"></svg>
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <!-- Create / Edit Category Dialog -->
    <ec-dialog
      [open]="dialogOpen()"
      [title]="editingCategory() ? 'Edit category' : 'Create category'"
      size="md"
      (closed)="closeDialog()"
    >
      <form [formGroup]="form" (ngSubmit)="saveCategory()" novalidate class="space-y-4">
        @if (formError(); as ferr) {
          <ec-alert tone="danger">{{ ferr }}</ec-alert>
        }

        <ec-form-field label="Category name" [required]="true" [error]="nameError()">
          <ec-input
            formControlName="name"
            placeholder="e.g. Heavyweight Knitwear"
            [invalid]="!!nameError()"
          />
        </ec-form-field>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field label="Slug (optional)" hint="Auto-generated from name if blank">
            <ec-input formControlName="slug" placeholder="heavyweight-knitwear" />
          </ec-form-field>

          <ec-form-field label="Sort order" [error]="sortOrderError()">
            <ec-input
              formControlName="sort_order"
              type="number"
              placeholder="0"
              [invalid]="!!sortOrderError()"
            />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              for="cat-department"
              class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]"
            >
              Department
            </label>
            <select
              id="cat-department"
              formControlName="department"
              class="h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            >
              <option value="clothes">Clothes</option>
              <option value="shoes">Shoes</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>

          <div>
            <label
              for="cat-audience"
              class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]"
            >
              Audience
            </label>
            <select
              id="cat-audience"
              formControlName="audience"
              class="h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            >
              <option value="unisex">Unisex</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="kids">Kids</option>
            </select>
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs font-semibold text-[var(--ec-text-primary)]">
          <input type="checkbox" formControlName="is_active" class="size-4 accent-[var(--ec-accent-primary)]" />
          <span>Active and visible in storefront navigation</span>
        </label>

        <div class="flex items-center justify-end gap-2 pt-2">
          <ec-button type="button" variant="outline" size="sm" (pressed)="closeDialog()">
            Cancel
          </ec-button>
          <ec-button type="submit" variant="primary" size="sm" [loading]="saving()">
            {{ editingCategory() ? 'Save changes' : 'Create category' }}
          </ec-button>
        </div>
      </form>
    </ec-dialog>

    <!-- Safe Delete Confirmation Dialog -->
    <ec-dialog
      [open]="deletingCategory() !== null"
      title="Delete category"
      size="sm"
      (closed)="deletingCategory.set(null)"
    >
      @if (deletingCategory(); as target) {
        <div class="space-y-4 text-sm text-[var(--ec-text-secondary)]">
          @if (deleteError(); as derr) {
            <ec-alert tone="danger">{{ derr }}</ec-alert>
          }
          <p>
            Are you sure you want to delete
            <strong class="text-[var(--ec-text-primary)]">{{ target.name }}</strong>?
          </p>
          @if ((target.product_count ?? 0) > 0) {
            <ec-alert tone="warning" title="Products attached">
              This category currently has {{ target.product_count }} linked product(s). Deletion
              will be blocked by the catalog service until those products are reassigned.
            </ec-alert>
          }
          <div class="flex items-center justify-end gap-2 pt-2">
            <ec-button
              type="button"
              variant="outline"
              size="sm"
              (pressed)="deletingCategory.set(null)"
            >
              Cancel
            </ec-button>
            <ec-button
              type="button"
              variant="danger"
              size="sm"
              [loading]="deleting()"
              (pressed)="confirmDelete()"
            >
              Delete category
            </ec-button>
          </div>
        </div>
      }
    </ec-dialog>
  `,
})
export class CategoriesPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly query = signal('');
  protected readonly categories = signal<AdminCategory[]>([]);

  protected readonly dialogOpen = signal(false);
  protected readonly editingCategory = signal<AdminCategory | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly togglingId = signal<number | null>(null);

  protected readonly deletingCategory = signal<AdminCategory | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    slug: [''],
    department: ['clothes'],
    audience: ['unisex'],
    sort_order: [0, [Validators.min(0)]],
    is_active: [true],
  });

  protected readonly filteredCategories = computed(() => {
    const term = this.query().trim().toLowerCase();
    return this.categories().filter(
      (cat) =>
        !term ||
        cat.name.toLowerCase().includes(term) ||
        cat.slug.toLowerCase().includes(term) ||
        (cat.department ?? '').toLowerCase().includes(term),
    );
  });

  protected readonly activeCount = computed(
    () => this.categories().filter((c) => c.is_active !== false).length,
  );

  protected readonly totalLinkedProducts = computed(() =>
    this.categories().reduce((sum, c) => sum + Number(c.product_count ?? 0), 0),
  );

  ngOnInit(): void {
    void this.load();
  }

  protected nameError(): string | null {
    const ctrl = this.form.controls.name;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('required')) return 'Category name is required.';
    if (ctrl.hasError('minlength')) return 'Enter at least 2 characters.';
    return null;
  }

  protected sortOrderError(): string | null {
    const ctrl = this.form.controls.sort_order;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('min')) return 'Sort order must be 0 or greater.';
    return null;
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.api.fetchAdminCategories();
      this.categories.set(list);
    } catch (err) {
      this.error.set(extractApiError(err, 'Unable to load catalog categories.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openCreateDialog(): void {
    this.editingCategory.set(null);
    this.submitted.set(false);
    this.formError.set(null);
    this.form.reset({
      name: '',
      slug: '',
      department: 'clothes',
      audience: 'unisex',
      sort_order: this.categories().length,
      is_active: true,
    });
    this.dialogOpen.set(true);
  }

  protected openEditDialog(cat: AdminCategory): void {
    this.editingCategory.set(cat);
    this.submitted.set(false);
    this.formError.set(null);
    this.form.reset({
      name: cat.name,
      slug: cat.slug,
      department: cat.department || 'clothes',
      audience: cat.audience || 'unisex',
      sort_order: Number(cat.sort_order ?? 0),
      is_active: cat.is_active !== false,
    });
    this.dialogOpen.set(true);
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
  }

  protected async saveCategory(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const val = this.form.getRawValue();
    const payload: AdminCategoryPayload = {
      name: val.name.trim(),
      slug: val.slug.trim() || undefined,
      department: val.department,
      audience: val.audience,
      sort_order: Number(val.sort_order) || 0,
      is_active: val.is_active,
    };

    this.saving.set(true);
    this.formError.set(null);
    try {
      const existing = this.editingCategory();
      if (existing) {
        await this.api.updateAdminCategory(existing.id, payload);
        this.toast.show({ tone: 'success', title: 'Category updated', description: payload.name });
      } else {
        await this.api.createAdminCategory(payload);
        this.toast.show({ tone: 'success', title: 'Category created', description: payload.name });
      }
      this.closeDialog();
      await this.load();
    } catch (err) {
      this.formError.set(extractApiError(err, 'Failed to save category.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggleActive(cat: AdminCategory): Promise<void> {
    this.togglingId.set(cat.id);
    try {
      const nextState = cat.is_active === false;
      await this.api.updateAdminCategory(cat.id, { is_active: nextState });
      await this.load();
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Update failed',
        description: extractApiError(err, 'Could not update category status.'),
      });
    } finally {
      this.togglingId.set(null);
    }
  }

  protected requestDelete(cat: AdminCategory): void {
    this.deleteError.set(null);
    this.deletingCategory.set(cat);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deletingCategory();
    if (!target) return;

    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.api.deleteAdminCategory(target.id);
      this.deletingCategory.set(null);
      this.toast.show({ tone: 'success', title: 'Category deleted', description: target.name });
      await this.load();
    } catch (err) {
      this.deleteError.set(
        extractApiError(err, 'Unable to delete category. Reassign linked products first.'),
      );
    } finally {
      this.deleting.set(false);
    }
  }
}
