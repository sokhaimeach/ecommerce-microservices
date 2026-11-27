import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Product } from '@ec/types';
import { createSwingSystem, SwingSystem } from '../../core/utils/swing-system';

export interface CapsuleCategory {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  productIds?: number[];
}

export const CAPSULE_CATEGORIES: CapsuleCategory[] = [
  {
    id: 'core',
    name: 'Wardrobe Essentials',
    subtitle: 'Heavyweight boxy tees, clean mocknecks, and foundational layering tops.',
    badge: 'Capsule 01: Core Basics',
    productIds: [1, 2, 3, 4],
  },
  {
    id: 'outerwear',
    name: 'Structured Layering',
    subtitle: 'Double-breasted blazers, raw denim workjackets, and wool overshirts.',
    badge: 'Capsule 02: Outer Layers',
    productIds: [5, 6, 7, 8],
  },
  {
    id: 'knitwear',
    name: 'Airy Knits',
    subtitle: 'Light-gauge waffle thermals, relaxed cardigans, and breathable cotton pullovers.',
    badge: 'Cotton Knits & Waffles',
    productIds: [9, 10, 11, 12],
  },
  {
    id: 'denim',
    name: 'Trousers & Denim',
    subtitle: 'Relaxed tailored trousers, pleated studio pants, and comfortable soft-wash denim.',
    badge: 'Trousers & Relaxed Fits',
    productIds: [13, 14, 15, 16],
  },
];

@Component({
  selector: 'app-clothing-rack',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <section class="studio-sweep relative flex min-h-[85vh] sm:min-h-[92vh] flex-col justify-between overflow-x-clip px-[clamp(1rem,4vw,3.5rem)] pt-6 sm:pt-8 pb-6">
      <div class="studio-spotlight-backdrop" aria-hidden="true"></div>

      <div class="flex flex-col items-center text-center px-4 relative z-10 max-w-2xl mx-auto">
        <span class="text-[10px] font-semibold tracking-widest uppercase text-terracotta bg-terracotta/5 border border-terracotta/20 px-3 py-1 rounded-full mb-2 inline-flex items-center gap-1.5 transition-all duration-300">
          <span class="h-1.5 w-1.5 rounded-full bg-terracotta animate-pulse" aria-hidden="true"></span>
          {{ currentCapsule().badge }}
        </span>

        <h1 class="type-display text-[clamp(2rem,4vw,3.5rem)] font-normal tracking-tight text-ink text-balance leading-[1.1]">
          Minimalism for <span class="block sm:inline">Everyday Living</span>
        </h1>

        <p class="mt-2 text-xs sm:text-sm text-ink-soft max-w-md text-balance leading-relaxed min-h-[2.5rem] flex items-center justify-center transition-opacity duration-300">
          {{ currentCapsule().subtitle }}
        </p>

        <div
          role="tablist"
          aria-label="Collection capsules"
          class="mt-6 inline-flex max-w-[calc(100vw-2rem)] items-center gap-1.5 sm:gap-2.5 p-1 sm:p-1.5 rounded-full border border-border/80 bg-paper/90 backdrop-blur-xs shadow-xs overflow-x-auto scrollbar-none"
        >
          @for (capsule of capsules; track capsule.id) {
            <button
              role="tab"
              type="button"
              [attr.aria-selected]="activeCapsuleId() === capsule.id"
              (click)="handleTabClick(capsule.id)"
              [class]="
                'group relative flex items-center gap-1.5 sm:gap-2 rounded-full px-3.5 sm:px-4.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer select-none ' +
                (activeCapsuleId() === capsule.id
                  ? 'bg-[#1a1a1a] text-[#ffffff] shadow-sm font-semibold'
                  : 'text-ink-soft hover:text-ink hover:bg-surface/80')
              "
            >
              @if (activeCapsuleId() === capsule.id) {
                <span class="h-1.5 w-1.5 rounded-full bg-terracotta shrink-0 animate-pulse" aria-hidden="true"></span>
              }
              <span [class]="activeCapsuleId() === capsule.id ? 'text-[#ffffff]' : ''">
                {{ capsule.name }}
              </span>
              <span
                [class]="
                  'text-[10px] ' +
                  (activeCapsuleId() === capsule.id ? 'text-white/70' : 'text-ink-soft/70')
                "
              >
                ({{ capsule.productIds?.length ?? 4 }})
              </span>
            </button>
          }
        </div>
      </div>

      <div class="relative z-10 mt-6 sm:mt-10 py-4 sm:py-8">
        @if (canScrollLeft()) {
          <button
            type="button"
            aria-label="Slide left on rail"
            (click)="handleScrollBy('left')"
            class="absolute left-1 sm:left-6 top-1/2 -translate-y-1/2 z-30 h-8 w-8 sm:h-11 sm:w-11 rounded-full border border-border bg-paper/95 backdrop-blur-sm shadow-md flex items-center justify-center text-ink hover:bg-charcoal hover:text-white transition-all cursor-pointer text-xs sm:text-sm"
          >
            <span aria-hidden="true">←</span>
          </button>
        }

        @if (canScrollRight()) {
          <button
            type="button"
            aria-label="Slide right on rail"
            (click)="handleScrollBy('right')"
            class="absolute right-1 sm:right-6 top-1/2 -translate-y-1/2 z-30 h-8 w-8 sm:h-11 sm:w-11 rounded-full border border-border bg-paper/95 backdrop-blur-sm shadow-md flex items-center justify-center text-ink hover:bg-charcoal hover:text-white transition-all cursor-pointer text-xs sm:text-sm"
          >
            <span aria-hidden="true">→</span>
          </button>
        }

        <div #rackEl class="rack min-h-[36vh] relative">
          <div class="rail" aria-hidden="true"></div>

          <div
            #scrollContainer
            (scroll)="handleScroll()"
            (wheel)="handleWheel($event)"
            class="rack-slider-viewport scrollbar-none"
          >
            <div class="rack-slider-track">
              @for (group of indexedGroups(); track group.capsule.id) {
                <div
                  [id]="'rack-section-' + group.capsule.id"
                  [attr.data-capsule-section]="group.capsule.id"
                  class="flex items-stretch gap-6 sm:gap-10 snap-start"
                >
                  @for (item of group.items; track item.product.id) {
                    <div
                      data-cell="true"
                      class="rack-cell"
                      [style.--i]="item.index"
                      [style.--w]="item.width"
                    >
                      <a
                        [href]="'/products/' + item.product.id"
                        (click)="handleGarmentClick($event, item.product.id)"
                        (pointerenter)="handlePointerEnter(item.index, $event)"
                        (focus)="handlePointerEnter(item.index)"
                        class="garment group cursor-pointer"
                        [attr.data-leaving]="leavingSlug() === '' + item.product.id ? 'true' : null"
                        [attr.aria-label]="
                          'View ' + item.product.title + ' on hanger, ' + (item.product.fabric || item.product.category)
                        "
                      >
                        <span data-swing="true" class="garment-swing">
                          <img
                            [src]="item.product.thumbnail"
                            [width]="item.product.imageWidth || 682"
                            [height]="item.product.imageHeight || 961"
                            [alt]="item.product.title + ' on hanger'"
                            class="garment-img"
                          />
                        </span>

                        <div class="tag" aria-hidden="true">
                          <div class="tag-thread"></div>
                          <div class="tag-card border border-border bg-paper shadow-sm">
                            <span class="text-[9px] font-semibold tracking-wider text-ink-soft uppercase block">
                              {{ item.product.category }}
                            </span>
                            <p class="text-xs font-semibold mt-0.5 leading-tight text-ink font-sans">
                              {{ item.product.title }}
                            </p>
                            <p class="text-xs text-terracotta mt-1 font-semibold tabular-nums">
                              {{ item.product.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                            </p>
                          </div>
                        </div>
                      </a>

                      <div class="mt-2.5 flex flex-col items-center text-center px-1 md:hidden max-w-[170px] pointer-events-none select-none">
                        <span class="text-[9px] font-semibold tracking-wider uppercase text-ink-soft">
                          {{ item.product.category }}
                        </span>
                        <span class="type-display text-xs text-ink font-semibold line-clamp-1 mt-0.5">
                          {{ item.product.title }}
                        </span>
                        <span class="text-[11px] font-bold tabular-nums text-terracotta mt-0.5">
                          {{ item.product.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                        </span>
                      </div>

                      <span data-shadow="true" class="floor-shadow" aria-hidden="true"></span>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <footer class="flex flex-col items-center justify-center pb-2 pt-2 gap-2 relative z-10">
        <div class="inline-flex items-center gap-2 rounded-full border border-border bg-paper/90 px-3.5 py-1 shadow-xs text-[11px] text-ink-soft">
          <span>← Drag or swipe rail to explore pieces →</span>
        </div>

        <a
          href="#catalog"
          class="group flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-soft hover:text-ink transition-colors mt-0.5"
        >
          <span>Explore Full Store Catalog</span>
          <span class="transition-transform group-hover:translate-y-0.5" aria-hidden="true">↓</span>
        </a>
      </footer>
    </section>
  `,
})
export class ClothingRackComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly rackRef = viewChild<ElementRef<HTMLDivElement>>('rackEl');
  private readonly scrollContainerRef = viewChild<ElementRef<HTMLDivElement>>('scrollContainer');

  readonly products = input<Product[]>([]);

  protected readonly capsules = CAPSULE_CATEGORIES;
  protected readonly activeCapsuleId = signal('core');
  protected readonly canScrollLeft = signal(false);
  protected readonly canScrollRight = signal(true);
  protected readonly leavingSlug = signal<string | null>(null);

  private swingSystem: SwingSystem | null = null;
  private isProgrammaticScroll = false;
  private swingInitTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly currentCapsule = computed(
    () =>
      CAPSULE_CATEGORIES.find((c) => c.id === this.activeCapsuleId()) || CAPSULE_CATEGORIES[0],
  );

  protected readonly indexedGroups = computed(() => {
    const src = this.products() || [];
    let globalIdx = 0;

    return CAPSULE_CATEGORIES.map((capsule, idx) => {
      const start = (idx * 4) % (src.length || 1);
      const slice = src.slice(start, start + 4);
      const groupProducts = slice.length > 0 ? slice : src.slice(0, 4);

      return {
        capsule,
        items: groupProducts.map((product) => {
          const titleLower = product.title.toLowerCase();
          const isTrouser =
            titleLower.includes('denim') ||
            titleLower.includes('trouser') ||
            titleLower.includes('pant') ||
            titleLower.includes('chino');
          const defaultWidth = isTrouser ? 620 : 670;
          const width = Math.max(product.imageWidth || defaultWidth, isTrouser ? 620 : 650);
          return {
            product,
            index: globalIdx++,
            width,
          };
        }),
      };
    });
  });

  constructor() {
    effect(() => {
      const rackEl = this.rackRef()?.nativeElement;
      const groups = this.indexedGroups();
      if (!rackEl || groups.length === 0) return;

      if (this.swingInitTimer) clearTimeout(this.swingInitTimer);
      this.swingSystem?.destroy();
      this.swingSystem = null;

      this.swingInitTimer = setTimeout(() => {
        if (!rackEl) return;
        this.swingSystem = createSwingSystem(rackEl, {
          entrance: true,
          draught: true,
          stiffness: 60,
          damping: 2.4,
        });
        this.updateScrollState();
      }, 40);
    });
  }

  @HostListener('window:resize')
  protected updateScrollState(): void {
    const el = this.scrollContainerRef()?.nativeElement;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    this.canScrollLeft.set(el.scrollLeft > 20);
    this.canScrollRight.set(el.scrollLeft < maxScroll - 20);
  }

  protected handleScroll(): void {
    this.updateScrollState();
    if (this.isProgrammaticScroll) return;

    const container = this.scrollContainerRef()?.nativeElement;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const viewportCenterX = containerRect.left + containerRect.width / 2;

    let closestId = CAPSULE_CATEGORIES[0].id;
    let minDistance = Infinity;

    CAPSULE_CATEGORIES.forEach((capsule) => {
      const el = document.getElementById(`rack-section-${capsule.id}`);
      if (el) {
        const rect = el.getBoundingClientRect();
        const elCenter = rect.left + rect.width / 2;
        const dist = Math.abs(viewportCenterX - elCenter);
        if (dist < minDistance) {
          minDistance = dist;
          closestId = capsule.id;
        }
      }
    });

    if (closestId && closestId !== this.activeCapsuleId()) {
      this.activeCapsuleId.set(closestId);
    }
  }

  protected handleTabClick(capsuleId: string): void {
    this.isProgrammaticScroll = true;
    this.activeCapsuleId.set(capsuleId);

    const container = this.scrollContainerRef()?.nativeElement;
    const target = document.getElementById(`rack-section-${capsuleId}`);

    if (container && target) {
      const targetLeft = target.offsetLeft - (container.clientWidth > 768 ? 48 : 16);
      container.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: 'smooth',
      });
    }

    setTimeout(() => {
      this.isProgrammaticScroll = false;
      this.updateScrollState();
    }, 550);
  }

  protected handleScrollBy(direction: 'left' | 'right'): void {
    const container = this.scrollContainerRef()?.nativeElement;
    if (!container) return;
    const distance = container.clientWidth * 0.7;
    container.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  }

  protected handleWheel(e: WheelEvent): void {
    const container = this.scrollContainerRef()?.nativeElement;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && container) {
      container.scrollLeft += e.deltaY * 0.9;
    }
  }

  protected handlePointerEnter(index: number, event?: PointerEvent): void {
    const dir = event && event.movementX < 0 ? 1 : -1;
    this.swingSystem?.push(index, 28 * dir);
  }

  protected handleGarmentClick(event: MouseEvent, productId: number): void {
    event.preventDefault();
    this.leavingSlug.set(String(productId));
    setTimeout(() => {
      void this.router.navigate(['/products', productId]);
    }, 380);
  }

  ngOnDestroy(): void {
    if (this.swingInitTimer) clearTimeout(this.swingInitTimer);
    this.swingSystem?.destroy();
  }
}
