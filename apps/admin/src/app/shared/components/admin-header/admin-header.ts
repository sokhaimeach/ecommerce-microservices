import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideExternalLink, LucideLogOut, LucidePlus, LucideSearch } from '@lucide/angular';
import { environment } from '../../../../environments/environment';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

@Component({
  selector: 'app-admin-header',
  standalone: true,
  imports: [RouterLink, FormsModule, LucideSearch, LucidePlus, LucideExternalLink, LucideLogOut],
  template: `
    <header
      class="admin-topbar sticky top-0 z-30 flex h-16 items-center border-b border-[var(--admin-border)] bg-white/95 px-4 backdrop-blur-md sm:px-6"
    >
      <div class="flex w-full items-center gap-3">
        <button
          type="button"
          (click)="navigationToggle.emit()"
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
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

        <div
          class="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 sm:inline-flex"
          [title]="gatewayOnline() ? 'API Gateway connected' : 'API Gateway unreachable'"
        >
          <span
            [class]="
              'size-2 rounded-full ' +
              (gatewayOnline() === null
                ? 'bg-slate-300'
                : gatewayOnline()
                  ? 'bg-emerald-500'
                  : 'bg-rose-500')
            "
          ></span>
          <span>
            {{
              gatewayOnline() === null
                ? 'Checking gateway'
                : gatewayOnline()
                  ? 'Gateway live'
                  : 'Offline mode'
            }}
          </span>
        </div>

        <form (ngSubmit)="onSearch()" class="relative hidden min-w-0 max-w-xl flex-1 md:flex">
          <label for="admin-global-search" class="visually-hidden">
            Search orders or products
          </label>
          <svg
            lucideSearch
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          ></svg>
          <input
            #searchInput
            id="admin-global-search"
            name="searchQuery"
            type="search"
            spellcheck="false"
            [(ngModel)]="searchQuery"
            placeholder="Search order number, SKU, or product"
            class="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--admin-primary)] focus:bg-white focus:outline-hidden"
          />
          <kbd
            class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
          >
            Ctrl K
          </kbd>
        </form>

        <div class="ml-auto flex shrink-0 items-center gap-2">
          <a
            [href]="storeUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="hidden h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 xl:inline-flex"
          >
            <span>View store</span>
            <svg lucideExternalLink class="size-3.5 text-slate-400" aria-hidden="true"></svg>
          </a>

          <a
            routerLink="/products/new"
            class="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--admin-primary)] px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--admin-primary-strong)]"
          >
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Add product</span>
            <span class="sm:hidden">New</span>
          </a>

          <div class="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
            <div
              class="flex size-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
              [title]="auth.user()?.email || 'Administrator'"
            >
              {{ initials() }}
            </div>

            <button
              type="button"
              (click)="auth.logout()"
              class="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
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

  protected readonly auth = inject(AdminAuthService);
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly storeUrl = environment.storeUrl;
  protected readonly gatewayOnline = signal<boolean | null>(null);
  protected searchQuery = '';

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly initials = computed(() => {
    const user = this.auth.user();
    const label = user?.first_name || user?.username || user?.email || 'A';
    return label.slice(0, 2).toUpperCase();
  });

  ngOnInit(): void {
    void this.checkHealth();
    this.pollTimer = setInterval(() => void this.checkHealth(), 30000);
  }

  @HostListener('window:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.searchInputRef()?.nativeElement.focus();
    }
  }

  protected onSearch(): void {
    const query = this.searchQuery.trim();
    if (!query) return;

    const route =
      /^(?:ORD-|CEC-\d{4,})/i.test(query) || /^\d{6,}/.test(query) ? '/orders' : '/products';

    void this.router.navigate([route], { queryParams: { search: query } });
    this.searchQuery = '';
  }

  private async checkHealth(): Promise<void> {
    this.gatewayOnline.set(await this.api.checkGatewayHealth());
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }
}
