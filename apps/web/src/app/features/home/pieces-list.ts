import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import { createSwingSystem, SwingSystem } from '../../core/utils/swing-system';

@Component({
  selector: 'app-pieces-list',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <section
      id="pieces"
      aria-labelledby="pieces-title"
      class="scroll-mt-4 bg-backdrop px-[clamp(1rem,4vw,3.5rem)] pt-[clamp(4rem,10vw,8rem)] pb-[clamp(3rem,6vw,5rem)]"
    >
      <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b-2 border-ink pb-5">
        <h2 id="pieces-title" class="type-display text-[clamp(2rem,5vw,3.75rem)]">
          The Core Wardrobe
        </h2>
        <p class="max-w-[36ch] text-sm text-ink-soft leading-relaxed">
          Versatile essentials designed to mix, match, and stay crisp all day—crafted for all-day
          comfort in tropical weather.
        </p>
      </div>

      <ol #listEl class="divide-y divide-border">
        @for (piece of products(); track piece.id; let idx = $index) {
          <li data-cell="true">
            <a
              [routerLink]="['/products', piece.id]"
              (pointerenter)="onPointerEnter(idx, $event)"
              (focus)="onPointerEnter(idx)"
              class="group grid grid-cols-[3.5rem_1fr_auto] sm:grid-cols-[4.5rem_1fr_auto] items-center gap-x-3.5 sm:gap-x-5 py-4 sm:py-5 outline-none transition-colors hover:bg-paper focus-visible:bg-paper md:grid-cols-[6rem_1.3fr_1fr_8rem_auto] md:gap-x-8 px-2 -mx-2 rounded-sm"
            >
              <span class="flex h-[5.5rem] items-start justify-center md:h-[6.5rem]">
                <span data-swing="true" class="garment-swing h-full">
                  <img
                    [src]="piece.thumbnail"
                    [width]="piece.imageWidth || 682"
                    [height]="piece.imageHeight || 961"
                    [alt]="piece.title"
                    class="h-full w-auto object-contain"
                  />
                </span>
              </span>

              <span class="min-w-0 pr-2">
                <span class="text-xs uppercase tracking-wider text-ink-soft block font-medium">
                  {{ piece.category }}
                </span>
                <span class="type-display text-base sm:text-lg tracking-tight text-ink group-hover:text-ctrl-red transition-colors md:text-xl block mt-0.5 line-clamp-1 sm:line-clamp-none">
                  {{ piece.title }}
                </span>
                <span class="text-xs font-semibold tabular-nums text-terracotta mt-1 block md:hidden">
                  {{ piece.price | currency: 'USD' : 'symbol' : '1.2-2' }} USD
                </span>
              </span>

              <span class="hidden text-xs text-ink-soft md:block font-sans max-w-[30ch]">
                {{ piece.fabric || piece.description }}
              </span>

              <span class="hidden text-sm font-semibold tabular-nums text-ink md:block">
                {{ piece.price | currency: 'USD' : 'symbol' : '1.2-2' }}
              </span>

              <span class="type-label text-xs uppercase tracking-widest text-ink group-hover:text-ctrl-red group-hover:translate-x-1 transition-all flex items-center gap-1 shrink-0">
                <span class="hidden sm:inline">Fit &amp; Buy </span>
                <span aria-hidden="true">→</span>
              </span>
            </a>
          </li>
        }
      </ol>
    </section>
  `,
})
export class PiecesListComponent implements OnDestroy {
  readonly products = input.required<Product[]>();
  private readonly listRef = viewChild<ElementRef<HTMLOListElement>>('listEl');
  private swingSystem: SwingSystem | null = null;
  private initTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const listEl = this.listRef()?.nativeElement;
      const items = this.products();
      if (!listEl || items.length === 0) return;

      if (this.initTimer) clearTimeout(this.initTimer);
      this.swingSystem?.destroy();
      this.initTimer = setTimeout(() => {
        this.swingSystem = createSwingSystem(listEl, {
          entrance: false,
          draught: false,
          stiffness: 60,
          damping: 2.4,
        });
      }, 20);
    });
  }

  protected onPointerEnter(idx: number, e?: PointerEvent): void {
    const dir = e && e.movementX < 0 ? 1 : -1;
    this.swingSystem?.push(idx, 28 * dir);
  }

  ngOnDestroy(): void {
    if (this.initTimer) clearTimeout(this.initTimer);
    this.swingSystem?.destroy();
  }
}
