import { Component, computed, input } from '@angular/core';
import {
  LucideAlertTriangle,
  LucideDollarSign,
  LucideShoppingBag,
  LucideTruck,
} from '@lucide/angular';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [LucideDollarSign, LucideShoppingBag, LucideTruck, LucideAlertTriangle],
  template: `
    <div class="p-5 sm:p-6 bg-white border border-neutral-200/80 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80 flex flex-col justify-between min-h-[148px]">
      @if (loading()) {
        <div class="animate-pulse space-y-3">
          <div class="flex items-center justify-between">
            <div class="h-3 w-24 bg-neutral-200 rounded"></div>
            <div class="h-8 w-8 bg-neutral-200 rounded-full"></div>
          </div>
          <div class="h-7 w-32 bg-neutral-200 rounded"></div>
          <div class="h-3 w-28 bg-neutral-200 rounded"></div>
        </div>
      } @else {
        <div>
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold uppercase tracking-wider text-neutral-400 truncate">
              {{ title() }}
            </p>
            <div
              [class]="
                'w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 hover:scale-105 ' +
                iconContainerClass()
              "
            >
              @switch (icon()) {
                @case ('currency') {
                  <svg lucideDollarSign class="w-4 h-4" aria-hidden="true"></svg>
                }
                @case ('orders') {
                  <svg lucideShoppingBag class="w-4 h-4" aria-hidden="true"></svg>
                }
                @case ('truck') {
                  <svg lucideTruck class="w-4 h-4" aria-hidden="true"></svg>
                }
                @case ('alert') {
                  <svg lucideAlertTriangle class="w-4 h-4" aria-hidden="true"></svg>
                }
              }
            </div>
          </div>

          <div class="flex items-baseline flex-wrap gap-2 mt-2">
            <span class="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 font-sans">
              {{ value() }}
              @if (valueSuffix()) {
                <span class="text-base font-semibold text-neutral-700 ml-1">
                  {{ valueSuffix() }}
                </span>
              }
            </span>

            @if (trendPercent() !== undefined && trendPercent() !== null) {
              <span
                [class]="
                  'inline-flex items-center text-xs font-semibold px-1.5 py-0.5 rounded-md shrink-0 ' +
                  (isPositive()
                    ? 'text-emerald-700 bg-emerald-50'
                    : 'text-rose-700 bg-rose-50')
                "
              >
                {{ formattedTrend() }}%
              </span>
            }
          </div>

          <div class="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500 font-medium gap-2">
            @if (subtext()) {
              <span class="truncate">{{ subtext() }}</span>
            }
            @if (trendPercent() !== undefined && trendPercent() !== null) {
              <span class="text-[10px] text-neutral-400 shrink-0">
                {{ trendLabel() }}
              </span>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class StatCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly valueSuffix = input<string | undefined>(undefined);
  readonly icon = input<'currency' | 'orders' | 'truck' | 'alert'>('currency');
  readonly trendPercent = input<number | string | null | undefined>(undefined);
  readonly trendLabel = input('vs last month');
  readonly subtext = input<string | undefined>(undefined);
  readonly loading = input(false);

  protected readonly iconContainerClass = computed(() => {
    switch (this.icon()) {
      case 'currency':
        return 'bg-emerald-50 text-emerald-600';
      case 'orders':
        return 'bg-blue-50 text-blue-600';
      case 'truck':
        return 'bg-amber-50 text-amber-600';
      case 'alert':
        return 'bg-rose-50 text-rose-600';
    }
  });

  protected readonly isPositive = computed(() => {
    const t = this.trendPercent();
    if (typeof t === 'number') return t >= 0;
    if (typeof t === 'string') return !t.startsWith('-');
    return true;
  });

  protected readonly formattedTrend = computed(() => {
    const t = this.trendPercent();
    if (typeof t === 'number' && t > 0) return `+${t}`;
    return String(t ?? '');
  });
}
