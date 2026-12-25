import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcThemeToggleComponent } from '@ec/ui';

@Component({
  selector: 'app-top-utility-bar',
  standalone: true,
  imports: [RouterLink, EcThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border-b border-ec-border bg-ec-subtle text-ec-ink-secondary">
      <div
        class="mx-auto flex min-h-8 max-w-[1360px] items-center justify-between gap-3 px-4 py-1 text-xs sm:px-8 lg:px-12"
      >
        <p class="truncate font-medium">
          Complimentary Phnom Penh Standard delivery on orders over
          <span class="ec-tabular-nums font-semibold text-ec-ink">$100</span>
        </p>

        <div class="flex shrink-0 items-center gap-3 sm:gap-4">
          <span class="hidden ec-tabular-nums text-[11px] sm:inline">
            USD $ / KHR ៛ · 4,100
          </span>

          <a
            routerLink="/tracking"
            class="font-semibold text-ec-ink transition-colors hover:text-ec-accent"
          >
            Track Order
          </a>

          <ec-theme-toggle mode="icon" size="sm" />
        </div>
      </div>
    </div>
  `,
})
export class TopUtilityBarComponent {}
