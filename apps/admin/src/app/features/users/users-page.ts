import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UserRole } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcBadgeTone,
  EcButtonComponent,
  EcDialogComponent,
  EcEmptyStateComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  ToastService,
} from '@ec/ui';
import {
  LucidePencil,
  LucideRefreshCw,
  LucideSearch,
  LucideShield,
  LucideUserPlus,
} from '@lucide/angular';
import {
  AdminApiService,
  AdminStaffCreatePayload,
  AdminStaffUserRecord,
} from '../../core/services/admin-api.service';
import { AdminSessionService } from '../../core/services/admin-session.service';
import { StaffAccountDialogComponent } from './staff-account-dialog';

function extractError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      for (const val of Object.values(rec)) {
        if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
        if (typeof val === 'string' && val) return val;
      }
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-users-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    StaffAccountDialogComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcEmptyStateComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucidePencil,
    LucideRefreshCw,
    LucideSearch,
    LucideShield,
    LucideUserPlus,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            User &amp; Role Management
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Manage staff operators, delivery riders, and superuser access control. Deactivating an
            account immediately revokes active sessions via Redis.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <ec-button variant="outline" size="sm" [loading]="loading()" (pressed)="load()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Refresh</span>
          </ec-button>

          @if (isSuperuser()) {
            <ec-button variant="primary" size="sm" (pressed)="openCreateDialog()">
              <svg lucideUserPlus class="size-3.5" aria-hidden="true"></svg>
              <span>Add staff / rider</span>
            </ec-button>
          }
        </div>
      </div>

      @if (!isSuperuser()) {
        <ec-alert tone="info" title="Read-only access">
          Only superuser administrators can create staff/rider accounts or modify user roles and
          active status.
        </ec-alert>
      }

      <section
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="users-search-input" class="ec-sr-only">
              Search staff or riders by name, email, or phone
            </label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="users-search-input"
              type="search"
              spellcheck="false"
              placeholder="Search name, email, username, or phone..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <label for="users-role-filter" class="ec-sr-only">Role filter</label>
            <select
              id="users-role-filter"
              [ngModel]="roleFilter()"
              (ngModelChange)="onRoleFilterChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              <option value="all">All roles</option>
              <option value="staff">Staff</option>
              <option value="rider">Riders</option>
            </select>

            <label for="users-status-filter" class="ec-sr-only">Active status filter</label>
            <select
              id="users-status-filter"
              [ngModel]="activeFilter()"
              (ngModelChange)="onActiveFilterChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              <option value="all">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
            </select>
          </div>
        </div>

        @if (error(); as err) {
          <ec-alert tone="danger" title="Could not load staff directory">
            <p>{{ err }}</p>
            <ec-button ecAlertAction variant="outline" size="sm" (pressed)="load()">
              Retry
            </ec-button>
          </ec-alert>
        } @else if (loading()) {
          <div class="space-y-2.5" aria-busy="true">
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
          </div>
        } @else if (users().length === 0) {
          <ec-empty-state
            title="No staff or rider accounts found"
            description="Adjust your role/status filters or create a new staff or rider account."
          >
            <svg ecEmptyIcon lucideShield class="size-7" aria-hidden="true"></svg>
          </ec-empty-state>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-label="Staff and rider directory"
            class="overflow-x-auto rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ec-border-focus)]"
          >
            <table class="w-full min-w-[760px] text-left text-xs">
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-4 py-3">Account</th>
                  <th scope="col" class="px-4 py-3">Email &amp; Phone</th>
                  <th scope="col" class="px-4 py-3">Role</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3">Joined</th>
                  <th scope="col" class="px-4 py-3 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (u of users(); track u.id) {
                  <tr class="hover:bg-[var(--ec-bg-subtle)]/70">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-[var(--ec-text-primary)]">
                          {{ u.fullName }}
                        </span>
                        @if (isSelf(u)) {
                          <ec-badge tone="info" size="sm">You</ec-badge>
                        }
                      </div>
                      @if (u.username) {
                        <div class="font-mono text-[11px] text-[var(--ec-text-muted)]">
                          &#64;{{ u.username }}
                        </div>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <div class="text-[var(--ec-text-primary)]">{{ u.email }}</div>
                      <div class="ec-tabular-nums mt-0.5 text-[11px] text-[var(--ec-text-secondary)]">
                        {{ u.phone || 'No phone' }}
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <ec-badge [tone]="roleTone(u)" size="sm">
                          {{ u.isSuperuser ? 'Superuser' : u.role }}
                        </ec-badge>
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="u.isActive ? 'success' : 'danger'" size="sm">
                        {{ u.isActive ? 'Active' : 'Disabled' }}
                      </ec-badge>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ u.dateJoined ? (u.dateJoined | date: 'mediumDate') : 'Unknown' }}
                    </td>
                    <td class="px-4 py-3 text-right">
                      @if (isSuperuser()) {
                        <ec-button variant="outline" size="sm" (pressed)="openRoleEditor(u)">
                          <svg lucidePencil class="size-3.5" aria-hidden="true"></svg>
                          <span>Edit role</span>
                        </ec-button>
                      } @else {
                        <span class="text-[11px] text-[var(--ec-text-muted)]">Superuser only</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <ec-pagination
            [page]="page()"
            [pageSize]="pageSize"
            [totalItems]="totalCount()"
            (pageChange)="onPageChange($event)"
          />
        }
      </section>

      <app-staff-account-dialog
        [open]="createDialogOpen()"
        [submitting]="createSubmitting()"
        [submitError]="createError()"
        (closed)="closeCreateDialog()"
        (submitted)="handleCreateAccount($event)"
      />

      <ec-dialog
        [open]="editingUser() !== null"
        size="sm"
        [title]="'Edit role: ' + (editingUser()?.fullName || '')"
        (closed)="closeRoleEditor()"
      >
        @if (editingUser(); as target) {
          <form (ngSubmit)="handleSaveRole()" class="space-y-4 text-xs">
            @if (roleError(); as err) {
              <ec-alert tone="danger" title="Role update blocked">{{ err }}</ec-alert>
            }

            @if (isSelf(target)) {
              <ec-alert tone="warning" title="Self-lockout protection active">
                You cannot demote your own superuser privileges or deactivate your own account.
              </ec-alert>
            }

            <div class="space-y-1.5">
              <label for="edit-user-role" class="block font-semibold text-[var(--ec-text-primary)]">
                Assigned Role
              </label>
              <select
                id="edit-user-role"
                [ngModel]="editRole()"
                (ngModelChange)="onEditRoleChange($event)"
                name="editRole"
                [disabled]="isSelf(target)"
                [attr.disabled]="isSelf(target) ? '' : null"
                class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)] disabled:opacity-60"
              >
                <option value="staff">Staff</option>
                <option value="rider">Rider</option>
                <option value="customer">Customer</option>
              </select>
            </div>

            <label class="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                [ngModel]="editIsSuperuser()"
                (ngModelChange)="editIsSuperuser.set($event)"
                name="editIsSuperuser"
                [disabled]="isSelf(target) || editRole() !== 'staff'"
                [attr.disabled]="isSelf(target) || editRole() !== 'staff' ? '' : null"
                class="size-4 accent-[var(--ec-accent-primary)]"
              />
              <span class="text-[var(--ec-text-primary)]">Superuser privileges</span>
            </label>

            <label class="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                [ngModel]="editIsActive()"
                (ngModelChange)="editIsActive.set($event)"
                name="editIsActive"
                [disabled]="isSelf(target)"
                [attr.disabled]="isSelf(target) ? '' : null"
                class="size-4 accent-[var(--ec-accent-primary)]"
              />
              <span class="text-[var(--ec-text-primary)]">
                Account active (unchecking revokes active sessions)
              </span>
            </label>

            <div class="flex justify-end gap-2 border-t border-[var(--ec-border-subtle)] pt-3">
              <ec-button
                variant="outline"
                size="sm"
                [disabled]="roleSaving()"
                (pressed)="closeRoleEditor()"
              >
                Cancel
              </ec-button>
              <ec-button
                variant="primary"
                size="sm"
                type="submit"
                [disabled]="isSelf(target)"
                [loading]="roleSaving()"
              >
                Save access
              </ec-button>
            </div>
          </form>
        }
      </ec-dialog>
    </div>
  `,
})
export class UsersPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly session = inject(AdminSessionService);
  private readonly toast = inject(ToastService);

  protected readonly pageSize = 20;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly users = signal<AdminStaffUserRecord[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly search = signal('');
  protected readonly roleFilter = signal('all');
  protected readonly activeFilter = signal('all');

  protected readonly createDialogOpen = signal(false);
  protected readonly createSubmitting = signal(false);
  protected readonly createError = signal<string | null>(null);

  protected readonly editingUser = signal<AdminStaffUserRecord | null>(null);
  protected readonly editRole = signal<UserRole>('staff');
  protected readonly editIsSuperuser = signal(false);
  protected readonly editIsActive = signal(true);
  protected readonly roleSaving = signal(false);
  protected readonly roleError = signal<string | null>(null);

  protected readonly isSuperuser = computed(() => Boolean(this.session.user()?.is_superuser));

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.load();
  }

  protected isSelf(target: AdminStaffUserRecord): boolean {
    const current = this.session.user();
    if (!current) return false;
    return String(current.id) === String(target.id);
  }

  protected onSearchChange(value: string): void {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      void this.load();
    }, 250);
  }

  protected onRoleFilterChange(value: string): void {
    this.roleFilter.set(value);
    this.page.set(1);
    void this.load();
  }

  protected onActiveFilterChange(value: string): void {
    this.activeFilter.set(value);
    this.page.set(1);
    void this.load();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const offset = (this.page() - 1) * this.pageSize;
      const res = await this.api.fetchAdminStaffUsers({
        role: this.roleFilter(),
        is_active: this.activeFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset,
      });
      this.users.set(res.results || []);
      this.totalCount.set(res.count ?? res.results.length);
    } catch (err) {
      this.error.set(extractError(err, 'Unable to load staff and rider accounts.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openCreateDialog(): void {
    if (!this.isSuperuser()) return;
    this.createError.set(null);
    this.createDialogOpen.set(true);
  }

  protected closeCreateDialog(): void {
    if (this.createSubmitting()) return;
    this.createDialogOpen.set(false);
    this.createError.set(null);
  }

  protected async handleCreateAccount(payload: AdminStaffCreatePayload): Promise<void> {
    this.createSubmitting.set(true);
    this.createError.set(null);
    try {
      const created = await this.api.createAdminStaffUser(payload);
      this.createDialogOpen.set(false);
      this.toast.success('Account created', `Provisioned ${created.email} (${created.role}).`);
      await this.load();
    } catch (err) {
      const msg = extractError(err, 'Unable to create account.');
      this.createError.set(msg);
      this.toast.error('Creation failed', msg);
    } finally {
      this.createSubmitting.set(false);
    }
  }

  protected openRoleEditor(user: AdminStaffUserRecord): void {
    if (!this.isSuperuser()) return;
    this.roleError.set(null);
    this.editingUser.set(user);
    this.editRole.set(user.role);
    this.editIsSuperuser.set(user.isSuperuser);
    this.editIsActive.set(user.isActive);
  }

  protected closeRoleEditor(): void {
    if (this.roleSaving()) return;
    this.editingUser.set(null);
    this.roleError.set(null);
  }

  protected onEditRoleChange(nextRole: UserRole): void {
    this.editRole.set(nextRole);
    if (nextRole !== 'staff') {
      this.editIsSuperuser.set(false);
    }
  }

  protected async handleSaveRole(): Promise<void> {
    const target = this.editingUser();
    if (!target || this.roleSaving() || this.isSelf(target)) return;

    this.roleSaving.set(true);
    this.roleError.set(null);
    try {
      const role = this.editRole();
      const updated = await this.api.updateAdminUserRole(target.id, {
        role,
        is_staff: role === 'staff',
        is_superuser: role === 'staff' ? this.editIsSuperuser() : false,
        is_active: this.editIsActive(),
      });
      this.users.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      this.editingUser.set(null);
      this.toast.success('Access updated', `Updated role and status for ${updated.email}.`);
    } catch (err) {
      const msg = extractError(err, 'Unable to update user role.');
      this.roleError.set(msg);
      this.toast.error('Update failed', msg);
    } finally {
      this.roleSaving.set(false);
    }
  }

  protected roleTone(u: AdminStaffUserRecord): EcBadgeTone {
    if (u.isSuperuser) return 'info';
    if (u.role === 'staff') return 'success';
    return 'neutral';
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
