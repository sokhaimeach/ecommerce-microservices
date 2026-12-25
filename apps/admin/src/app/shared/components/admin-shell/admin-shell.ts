import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { EcAlertComponent, EcToastRegionComponent } from '@ec/ui';
import { filter } from 'rxjs';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCommandDialogComponent } from '../admin-command-dialog/admin-command-dialog';
import { AdminFooterComponent } from '../admin-footer/admin-footer';
import { AdminHeaderComponent } from '../admin-header/admin-header';
import { AdminPageHeaderComponent } from '../admin-page-header/admin-page-header';
import { AdminSidebarComponent } from '../admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    EcAlertComponent,
    EcToastRegionComponent,
    AdminHeaderComponent,
    AdminSidebarComponent,
    AdminPageHeaderComponent,
    AdminFooterComponent,
    AdminCommandDialogComponent,
  ],
  template: `
    <div class="min-h-screen bg-[var(--ec-bg-canvas)] text-[var(--ec-text-primary)]">
      <a
        href="#main-content"
        (click)="focusMain($event)"
        class="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-[var(--ec-secondary-bg)] focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-[var(--ec-secondary-ink)] focus:shadow-lg"
      >
        Skip to main content
      </a>

      <app-admin-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileSidebarOpen()"
        [pendingOrderCount]="pendingOrderCount()"
        (navigate)="closeMobileSidebar()"
        (closeMobile)="closeMobileSidebar()"
        (collapseToggle)="toggleDesktopSidebar()"
      />

      <div [class]="contentClasses()">
        @if (api.usingDevelopmentData()) {
          <div class="border-b border-[var(--ec-status-warning-border)] bg-[var(--ec-status-warning-bg)] px-4 py-2 sm:px-6">
            <div class="mx-auto max-w-[1680px]">
              <ec-alert tone="warning" title="Development fixture mode active">
                Backend API containers are unreachable. Displaying opt-in local fixtures; mutations
                are not saved to PostgreSQL.
              </ec-alert>
            </div>
          </div>
        }

        <app-admin-header
          [sidebarCollapsed]="sidebarCollapsed()"
          (navigationToggle)="handleNavigationToggle()"
          (commandSearchOpen)="openCommandDialog()"
        />
        <app-admin-page-header />

        <main
          id="main-content"
          tabindex="-1"
          class="min-h-[calc(100vh-9.5rem)] focus:outline-none"
        >
          <div class="mx-auto w-full max-w-[1680px] px-4 py-6 sm:px-6 lg:py-7">
            <router-outlet />
          </div>
        </main>

        <app-admin-footer />
      </div>

      <app-admin-command-dialog
        [open]="commandDialogOpen()"
        (closed)="closeCommandDialog()"
      />
      <ec-toast-region />
    </div>
  `,
})
export class AdminShellComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly api = inject(AdminApiService);

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileSidebarOpen = signal(false);
  protected readonly commandDialogOpen = signal(false);
  protected readonly pendingOrderCount = signal(0);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.closeMobileSidebar());
  }

  ngOnInit(): void {
    void this.loadQueueCount();
  }

  protected contentClasses(): string {
    const desktopOffset = this.sidebarCollapsed() ? 'lg:pl-[68px]' : 'lg:pl-64';
    return `flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${desktopOffset}`;
  }

  protected handleNavigationToggle(): void {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      this.toggleDesktopSidebar();
    } else {
      this.mobileSidebarOpen.update((open) => !open);
    }
  }

  protected toggleDesktopSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  protected closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  protected openCommandDialog(): void {
    this.commandDialogOpen.set(true);
  }

  protected closeCommandDialog(): void {
    this.commandDialogOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.mobileSidebarOpen()) {
      this.closeMobileSidebar();
    }
  }

  protected focusMain(event: Event): void {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }

  private async loadQueueCount(): Promise<void> {
    try {
      const stats = await this.api.fetchAdminDashboardStats();
      this.pendingOrderCount.set(Math.max(0, Number(stats.pendingFulfillmentCount ?? 0)));
    } catch {
      this.pendingOrderCount.set(0);
    }
  }
}
