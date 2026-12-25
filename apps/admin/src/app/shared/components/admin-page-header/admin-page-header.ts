import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { EcBreadcrumbItem, EcBreadcrumbsComponent } from '@ec/ui';
import { filter, startWith } from 'rxjs';

const CRUMB_ROUTES: Record<string, string> = {
  Admin: '/',
  Dashboard: '/',
  Overview: '/',
  Fulfillment: '/orders',
  Orders: '/orders',
  Payments: '/payments',
  Dispatch: '/dispatch',
  Merchandising: '/products',
  Products: '/products',
  Categories: '/categories',
  Inventory: '/inventory',
  Administration: '/customers',
  Customers: '/customers',
  'Users & Roles': '/users',
  Settings: '/settings',
  'Reports & Analytics': '/reports',
};

@Component({
  selector: 'app-admin-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EcBreadcrumbsComponent],
  template: `
    <div
      class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-4 py-2.5 sm:px-6"
    >
      <div class="mx-auto flex w-full max-w-[1680px] items-center justify-between gap-4">
        <ec-breadcrumbs
          [items]="breadcrumbItems()"
          [preventDefaultNavigation]="true"
          (itemClick)="onBreadcrumbClick($event)"
        />
      </div>
    </div>
  `,
})
export class AdminPageHeaderComponent {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly breadcrumbItems = signal<readonly EcBreadcrumbItem[]>([
    { label: 'Admin', href: '/' },
    { label: 'Dashboard' },
  ]);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updateBreadcrumbs());
  }

  protected onBreadcrumbClick(item: EcBreadcrumbItem): void {
    if (item.href) {
      void this.router.navigateByUrl(item.href);
    }
  }

  private updateBreadcrumbs(): void {
    let route = this.activatedRoute;
    while (route.firstChild) route = route.firstChild;
    const raw: readonly string[] = route.snapshot.data['breadcrumbs'] ?? ['Dashboard'];
    const items: EcBreadcrumbItem[] = [
      { label: 'Admin', href: '/' },
      ...raw.map((label, idx) => ({
        label,
        href: idx < raw.length - 1 ? CRUMB_ROUTES[label] : undefined,
      })),
    ];
    this.breadcrumbItems.set(items);
  }
}
