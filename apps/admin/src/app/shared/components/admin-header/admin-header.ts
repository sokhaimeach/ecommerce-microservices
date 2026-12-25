import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcThemeToggleComponent } from '@ec/ui';
import { LucideExternalLink, LucideLogOut, LucidePlus, LucideSearch } from '@lucide/angular';
import { environment } from '../../../../environments/environment';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

@Component({
  selector: 'app-admin-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EcThemeToggleComponent,
    LucideSearch,
    LucidePlus,
    LucideExternalLink,
    LucideLogOut,
  ],
  template: `
    <header
      class="admin-topbar sticky top-0 z-30 flex h-14 items-center border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-4 sm:px-6"
    >
      <div class="flex w-full items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          (click)="navigationToggle.emit()"
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--ec-radius-sm)] text-[var(--ec-text-secondary)] transition hover:bg-[var(--ec-bg-subtle)] hover:text-[var(--ec-text-primary)]"
          [attr.aria-label]="
            sidebarCollapsed() ? 'Expand admin navigation' : 'Toggle admin navigation'
          "
          [attr.aria-expanded]="!sidebarCollapsed()"
          aria-controls="admin-sidebar"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="size-5"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <button
          type="button"
          (click)="commandSearchOpen.emit()"
          aria-label="Open command search (Ctrl+K)"
          class="flex h-9 min-w-0 flex-1 max-w-md items-center justify-between gap-2 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-canvas)] px-3 text-left text-xs text-[var(--ec-text-secondary)] transition hover:border-[var(--ec-border-strong)] hover:text-[var(--ec-text-primary)]"
        >
          <span class="flex min-w-0 items-center gap-2">
            <svg lucideSearch class="size-3.5 shrink-0 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
            <span class="truncate">Search orders, SKUs, customers, or modules...</span>
          </span>
          <kbd
            class="hidden shrink-0 rounded border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ec-text-muted)] sm:inline"
          >
            Ctrl K
          </kbd>
        </button>

        <div
          class="hidden items-center gap-2 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ec-text-secondary)] md:inline-flex"
          [title]="
            gatewayOnline() === null
              ? 'Checking API Gateway readiness'
              : gatewayOnline()
                ? 'API Gateway reachable'
                : 'API Gateway unreachable'
          "
          role="status"
        >
          <span
            [class]="
              'size-2 rounded-full ' +
              (gatewayOnline() === null
                ? 'bg-[var(--ec-text-muted)]'
                : gatewayOnline()
                  ? 'bg-emerald-500'
                  : 'bg-rose-500')
            "
            aria-hidden="true"
          ></span>
          <span>
            {{
              gatewayOnline() === null
                ? 'Checking gateway'
                : gatewayOnline()
                  ? 'Gateway live'
                  : 'Gateway offline'
            }}
          </span>
        </div>

        <div class="ml-auto flex shrink-0 items-center gap-2">
          <ec-theme-toggle mode="icon" size="sm" ariaLabel="Toggle light or dark workspace" />

          <a
            [href]="storeUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="hidden h-9 items-center gap-1.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-3 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)] xl:inline-flex"
          >
            <span>Open storefront</span>
            <svg lucideExternalLink class="size-3.5 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
          </a>

          <a
            routerLink="/products/new"
            class="inline-flex h-9 items-center gap-1.5 rounded-[var(--ec-radius-sm)] bg-[var(--ec-accent-primary)] px-3 text-xs font-semibold text-[var(--ec-accent-ink)] transition hover:bg-[var(--ec-accent-hover)]"
          >
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span class="hidden sm:inline">New product</span>
            <span class="sm:hidden">New</span>
          </a>

          <div
            class="flex items-center gap-2 border-l border-[var(--ec-border-subtle)] pl-2 sm:pl-3"
          >
            <div
              class="flex size-8 items-center justify-center rounded-full bg-[var(--ec-secondary-bg)] text-[11px] font-bold text-[var(--ec-secondary-ink)]"
              [title]="staffLabel()"
              [attr.aria-label]="staffLabel()"
            >
              {{ initials() }}
            </div>

            <button
              type="button"
              (click)="auth.logout()"
              class="inline-flex size-9 items-center justify-center rounded-[var(--ec-radius-sm)] text-[var(--ec-text-secondary)] transition hover:bg-[var(--ec-status-danger-bg)] hover:text-[var(--ec-status-danger-text)]"
              aria-label="Sign out of the admin console"
              title="Sign out"
            >
              <svg lucideLogOut class="size-4" aria-hidden="true"></svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  `,
})
export class AdminHeaderComponent implements OnInit, OnDestroy {
  readonly sidebarCollapsed = input(false);
  readonly navigationToggle = output<void>();
  readonly commandSearchOpen = output<void>();

  protected readonly auth = inject(AdminAuthService);
  private readonly api = inject(AdminApiService);

  protected readonly storeUrl = environment.storeUrl;
  protected readonly gatewayOnline = signal<boolean | null>(null);

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly initials = computed(() => {
    const user = this.auth.user();
    const label = user?.first_name || user?.username || user?.email || 'AD';
    return label.slice(0, 2).toUpperCase();
  });

  protected readonly staffLabel = computed(() => {
    const user = this.auth.user();
    if (!user) return 'Staff administrator';
    const role = user.is_superuser ? 'Superuser' : 'Staff';
    return `${user.email} (${role})`;
  });

  ngOnInit(): void {
    void this.checkHealth();
    this.pollTimer = setInterval(() => void this.checkHealth(), 30000);
  }

  @HostListener('window:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.commandSearchOpen.emit();
    }
  }

  private async checkHealth(): Promise<void> {
    this.gatewayOnline.set(await this.api.checkGatewayHealth());
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }
}
