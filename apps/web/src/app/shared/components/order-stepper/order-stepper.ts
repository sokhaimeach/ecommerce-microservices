import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-order-stepper',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="order-stepper-container mb-6 sm:mb-8 border-b border-border pb-3 sm:pb-4">
      <nav aria-label="Checkout Progress">
        <ol class="flex items-center gap-1.5 sm:gap-4 text-[11px] sm:text-xs font-medium overflow-x-auto scrollbar-none">
          @for (item of steps; track item.step; let idx = $index) {
            <li class="flex items-center gap-1.5 sm:gap-4 shrink-0">
              @if (idx > 0) {
                <span class="text-border-strong select-none text-[10px] sm:text-xs" aria-hidden="true">/</span>
              }
              @if (item.step < currentStep()) {
                <a
                  [routerLink]="item.href"
                  class="group flex items-center gap-1 sm:gap-1.5 text-ink hover:text-ctrl-red transition-colors"
                >
                  <span class="inline-block h-1.5 w-1.5 rounded-full bg-ink group-hover:bg-ctrl-red"></span>
                  <span class="font-semibold underline underline-offset-4 decoration-border-strong hidden sm:inline">
                    {{ item.label }}
                  </span>
                  <span class="font-semibold underline underline-offset-4 decoration-border-strong sm:hidden">
                    {{ item.shortLabel }}
                  </span>
                </a>
              } @else if (item.step === currentStep()) {
                <div class="flex items-center gap-1 sm:gap-1.5 text-ink font-bold tracking-wider" aria-current="step">
                  <span class="inline-block h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-ctrl-red animate-pulse"></span>
                  <span class="bg-ink text-paper px-1.5 sm:px-2 py-0.5 uppercase tracking-widest text-[10px] sm:text-[11px]">
                    <span class="hidden sm:inline">{{ item.label }}</span>
                    <span class="sm:hidden">{{ item.shortLabel }}</span>
                  </span>
                </div>
              } @else {
                <div class="flex items-center gap-1 sm:gap-1.5 text-ink-soft">
                  <span class="inline-block h-1.5 w-1.5 rounded-full bg-border-strong"></span>
                  <span class="hidden sm:inline">{{ item.label }}</span>
                  <span class="sm:hidden">{{ item.shortLabel }}</span>
                </div>
              }
            </li>
          }
        </ol>
      </nav>
    </div>
  `,
})
export class OrderStepperComponent {
  readonly currentStep = input.required<1 | 2 | 3>();

  protected readonly steps = [
    { step: 1, label: '01 Shopping Bag', shortLabel: '01 Bag', href: '/cart' },
    { step: 2, label: '02 Delivery & Payment', shortLabel: '02 Checkout', href: '/checkout' },
    { step: 3, label: '03 Invoice & Receipt', shortLabel: '03 Invoice', href: '/invoice' },
  ] as const;
}
