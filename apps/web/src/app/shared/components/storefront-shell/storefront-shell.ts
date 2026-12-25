import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { EcToastRegionComponent } from '@ec/ui';
import { ApiService } from '../../../core/services/api.service';
import { CartDrawerComponent } from '../cart-drawer/cart-drawer';
import { FooterComponent } from '../footer/footer';
import { HeaderComponent } from '../header/header';
import {
  PredictiveSearchDrawerComponent,
  SearchCategoryShortcut,
} from '../predictive-search-drawer/predictive-search-drawer';
import { ToastComponent } from '../toast/toast';
import { TopUtilityBarComponent } from '../top-utility-bar/top-utility-bar';
import { WishlistDrawerComponent } from '../wishlist-drawer/wishlist-drawer';

@Component({
  selector: 'app-storefront-shell',
  standalone: true,
  imports: [
    TopUtilityBarComponent,
    HeaderComponent,
    FooterComponent,
    PredictiveSearchDrawerComponent,
    CartDrawerComponent,
    WishlistDrawerComponent,
    ToastComponent,
    EcToastRegionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col bg-ec-canvas text-ec-ink">
      <a
        href="#main-content"
        (click)="focusMain($event)"
        class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-[6px] focus:bg-ec-ink focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-ec-ink-inverse focus:shadow-lg"
      >
        Skip to main content
      </a>

      <app-top-utility-bar />

      <app-header
        [categories]="categories()"
        (searchRequested)="searchOpen.set(true)"
      />

      <main id="main-content" tabindex="-1" class="flex-1 focus:outline-none">
        <ng-content />
      </main>

      <app-footer />

      <app-predictive-search-drawer
        [open]="searchOpen()"
        [categories]="categories()"
        (closed)="searchOpen.set(false)"
      />
      <app-cart-drawer />
      <app-wishlist-drawer />
      <app-toast />
      <ec-toast-region />
    </div>
  `,
})
export class StorefrontShellComponent implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly searchOpen = signal<boolean>(false);
  protected readonly categories = signal<readonly SearchCategoryShortcut[]>([]);

  ngOnInit(): void {
    void this.loadCategories();
  }

  @HostListener('document:keydown', ['$event'])
  protected handleGlobalShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isTypingField =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      Boolean(target?.isContentEditable);

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.searchOpen.set(true);
      return;
    }

    if (!isTypingField && event.key === '/') {
      event.preventDefault();
      this.searchOpen.set(true);
    }
  }

  protected focusMain(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus();
    main?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private async loadCategories(): Promise<void> {
    const raw = await this.api.fetchCategories();
    const mapped: SearchCategoryShortcut[] = raw
      .map((item) => ({
        name: typeof item['name'] === 'string' ? item['name'] : '',
        slug: typeof item['slug'] === 'string' ? item['slug'] : '',
      }))
      .filter((item) => item.name.length > 0 && item.slug.length > 0);
    this.categories.set(mapped);
  }
}
