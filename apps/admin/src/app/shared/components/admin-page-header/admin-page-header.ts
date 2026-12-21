import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, startWith } from 'rxjs';

@Component({
  selector: 'app-admin-page-header',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="border-b border-[var(--admin-border)] bg-white px-4 py-3 sm:px-6">
      <nav aria-label="Breadcrumb" class="mx-auto w-full max-w-[1600px]">
        <ol class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <li><a routerLink="/" class="font-medium hover:text-[var(--admin-primary)]">Admin</a></li>
          @for (crumb of breadcrumbs(); track $index) {
            <li aria-hidden="true" class="text-slate-300">/</li>
            <li
              [attr.aria-current]="$last ? 'page' : null"
              [class.font-semibold]="$last"
              [class.text-slate-800]="$last"
            >
              {{ crumb }}
            </li>
          }
        </ol>
      </nav>
    </div>
  `,
})
export class AdminPageHeaderComponent {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly breadcrumbs = signal<readonly string[]>(['Dashboard']);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updateBreadcrumbs());
  }

  private updateBreadcrumbs(): void {
    let route = this.activatedRoute;
    while (route.firstChild) route = route.firstChild;
    this.breadcrumbs.set(route.snapshot.data['breadcrumbs'] ?? ['Dashboard']);
  }
}
