import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminFooterComponent } from '../admin-footer/admin-footer';
import { AdminHeaderComponent } from '../admin-header/admin-header';
import { AdminPageHeaderComponent } from '../admin-page-header/admin-page-header';
import { AdminSidebarComponent } from '../admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    AdminHeaderComponent,
    AdminSidebarComponent,
    AdminPageHeaderComponent,
    AdminFooterComponent,
  ],
  template: `
    <div class="min-h-screen bg-[var(--admin-canvas)] text-slate-900">
      <a
        href="#main-content"
        (click)="focusMain($event)"
        class="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-slate-950 focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <app-admin-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileSidebarOpen()"
        (navigate)="closeMobileSidebar()"
        (closeMobile)="closeMobileSidebar()"
        (collapseToggle)="toggleDesktopSidebar()"
      />

      @if (mobileSidebarOpen()) {
        <button
          type="button"
          class="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[1px] lg:hidden"
          aria-label="Close admin navigation"
          (click)="closeMobileSidebar()"
        ></button>
      }

      <div [class]="contentClasses()">
        <app-admin-header
          [sidebarCollapsed]="sidebarCollapsed()"
          (navigationToggle)="handleNavigationToggle()"
        />
        <app-admin-page-header />

        <main
          id="main-content"
          tabindex="-1"
          class="min-h-[calc(100vh-10.5rem)] focus:outline-none"
        >
          <div class="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:py-8">
            <router-outlet />
          </div>
        </main>

        <app-admin-footer />
      </div>
    </div>
  `,
})
export class AdminShellComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileSidebarOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.closeMobileSidebar());
  }

  protected contentClasses(): string {
    const desktopOffset = this.sidebarCollapsed() ? 'lg:pl-20' : 'lg:pl-64';
    return `flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${desktopOffset}`;
  }

  protected handleNavigationToggle(): void {
    if (window.matchMedia('(min-width: 1024px)').matches) {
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

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeMobileSidebar();
  }

  protected focusMain(event: Event): void {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }
}
