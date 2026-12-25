import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { EcBadgeComponent, EcBadgeTone, EcSkeletonComponent } from '@ec/ui';
import {
  LucideAlertTriangle,
  LucideArrowUpRight,
  LucideCreditCard,
  LucideDollarSign,
  LucideShoppingBag,
  LucideTruck,
} from '@lucide/angular';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EcBadgeComponent,
    EcSkeletonComponent,
    LucideDollarSign,
    LucideShoppingBag,
    LucideTruck,
    LucideAlertTriangle,
    LucideCreditCard,
    LucideArrowUpRight,
  ],
  template: `
    <a
      [routerLink]="route()"
      [queryParams]="queryParams()"
      class="group flex min-h-[144px] flex-col justify-between rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-5 transition hover:border-[var(--ec-border-strong)]"
    >
      @if (loading()) {
        <div class="space-y-3" aria-busy="true">
          <div class="flex items-center justify-between">
            <ec-skeleton variant="text" width="7rem" height="0.75rem" />
            <ec-skeleton variant="circle" width="2rem" height="2rem" />
          </div>
          <ec-skeleton variant="text" width="8.5rem" height="1.75rem" />
          <ec-skeleton variant="text" width="10rem" height="0.75rem" />
        </div>
      } @else {
        <div class="flex items-start justify-between gap-2">
          <p
            class="truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]"
          >
            {{ title() }}
          </p>
          <span
            [class]="
              'inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--ec-radius-sm)] border ' +
              iconContainerClass()
            "
            aria-hidden="true"
          >
            @switch (icon()) {
              @case ('currency') {
                <svg lucideDollarSign class="size-4"></svg>
              }
              @case ('orders') {
                <svg lucideShoppingBag class="size-4"></svg>
              }
              @case ('truck') {
                <svg lucideTruck class="size-4"></svg>
              }
              @case ('payment') {
                <svg lucideCreditCard class="size-4"></svg>
              }
              @case ('alert') {
                <svg lucideAlertTriangle class="size-4"></svg>
              }
            }
          </span>
        </div>

        <div class="mt-2.5 flex flex-wrap items-baseline gap-2">
          <span
            class="ec-tabular-nums text-2xl font-bold tracking-tight text-[var(--ec-text-primary)]"
          >
            {{ value() }}
          </span>
          @if (badgeText()) {
            <ec-badge [tone]="badgeTone()" size="sm">{{ badgeText() }}</ec-badge>
          }
        </div>

        <div
          class="mt-3 flex items-center justify-between gap-2 border-t border-[var(--ec-border-subtle)] pt-2.5 text-xs text-[var(--ec-text-secondary)]"
        >
          <span class="truncate">{{ subtext() }}</span>
          <svg
            lucideArrowUpRight
            class="size-3.5 shrink-0 text-[var(--ec-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ec-accent-primary)]"
            aria-hidden="true"
          ></svg>
        </div>
      }
    </a>
  `,
})
export class StatCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly subtext = input<string>('');
  readonly route = input<string>('/');
  readonly queryParams = input<Params | null>(null);
  readonly icon = input<'currency' | 'orders' | 'truck' | 'payment' | 'alert'>('currency');
  readonly badgeText = input<string | null>(null);
  readonly badgeTone = input<EcBadgeTone>('neutral');
  readonly loading = input(false);

  protected readonly iconContainerClass = computed(() => {
    switch (this.icon()) {
      case 'currency':
        return 'border-[var(--ec-status-success-border)] bg-[var(--ec-status-success-bg)] text-[var(--ec-status-success-text)]';
      case 'orders':
        return 'border-[var(--ec-status-info-border)] bg-[var(--ec-status-info-bg)] text-[var(--ec-status-info-text)]';
      case 'truck':
        return 'border-[var(--ec-status-warning-border)] bg-[var(--ec-status-warning-bg)] text-[var(--ec-status-warning-text)]';
      case 'payment':
        return 'border-[var(--ec-border-subtle)] bg-[var(--ec-accent-soft)] text-[var(--ec-accent-primary)]';
      case 'alert':
        return 'border-[var(--ec-status-danger-border)] bg-[var(--ec-status-danger-bg)] text-[var(--ec-status-danger-text)]';
    }
  });
}
