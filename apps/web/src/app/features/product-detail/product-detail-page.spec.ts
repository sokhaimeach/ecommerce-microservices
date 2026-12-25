import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { routes } from '../../app.routes';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { ProductDetailPageComponent } from './product-detail-page';

const SAMPLE_PDP_RESPONSE = {
  id: 101,
  slug: 'european-flax-shirt',
  title: 'European Flax Shirt',
  description: 'Breathable 185 GSM flax linen shirt tailored for Phnom Penh.',
  price: '58.00',
  thumbnail: '/brand/logo-mark.svg',
  category: { name: 'Linen Shirts', slug: 'linen-shirts' },
  department: 'clothes',
  fabric: '185 GSM Flax Linen',
  total_stock: 5,
  variants: [
    {
      id: 1001,
      sku: 'FLX-OAT-M',
      size: 'M',
      color: 'Oatmeal',
      color_hex: '#D8CFC2',
      price: '58.00',
      stock: 2,
      is_default: true,
    },
    {
      id: 1002,
      sku: 'FLX-OAT-L',
      size: 'L',
      color: 'Oatmeal',
      color_hex: '#D8CFC2',
      price: '58.00',
      stock: 0,
      is_default: false,
    },
    {
      id: 1003,
      sku: 'FLX-INK-M',
      size: 'M',
      color: 'Obsidian',
      color_hex: '#161615',
      price: '62.00',
      stock: 3,
      is_default: false,
    },
  ],
};

describe('ProductDetailPageComponent (TASK-028)', () => {
  beforeEach(() => {
    localStorage.removeItem('cart');
    localStorage.removeItem('clothes_wishlist_items');
  });

  it('resolves variant color/size, enforces stock cap, opens/closes lightbox, and persists wishlist variantId', async () => {
    const paramMap$ = new BehaviorSubject(convertToParamMap({ id: 'european-flax-shirt' }));

    await TestBed.configureTestingModule({
      imports: [ProductDetailPageComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable() },
        },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const cart = TestBed.inject(CartService);
    const wishlist = TestBed.inject(WishlistService);

    const fixture = TestBed.createComponent(ProductDetailPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((r) => r.url.endsWith('/catalog/products/european-flax-shirt/'))
      .flush(SAMPLE_PDP_RESPONSE);

    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    // Flush related products request
    httpMock
      .match((r) => r.url.includes('/catalog/products/') && r.params.has('page'))
      .forEach((req) => req.flush({ count: 0, results: [] }));
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('European Flax Shirt');
    expect(text).toContain('SKU: FLX-OAT-M');
    expect(text).toContain('$58.00');
    expect(text).toContain('Only 2 left in M');

    // Out-of-stock size L is disabled with aria-disabled="true"
    const sizeLBtn = Array.from(
      fixture.nativeElement.querySelectorAll('[aria-label="Select size"] button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'L');
    expect(sizeLBtn?.disabled).toBe(true);
    expect(sizeLBtn?.getAttribute('aria-disabled')).toBe('true');

    // Quantity stepper enforces stock cap of 2
    const incBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Increase quantity"]',
    ) as HTMLButtonElement;
    incBtn.click();
    fixture.detectChanges();
    expect(incBtn.disabled).toBe(true);

    // Switch color to Obsidian -> updates SKU, price ($62.00), and stock (3)
    const obsidianBtn = Array.from(
      fixture.nativeElement.querySelectorAll('[aria-label="Select color"] button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Obsidian'));
    obsidianBtn?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('SKU: FLX-INK-M');
    expect(fixture.nativeElement.textContent).toContain('$62.00');

    // Save to Wishlist persists exact variantId (1003) and sku (FLX-INK-M)
    const wishlistBtn = Array.from(
      fixture.nativeElement.querySelectorAll('ec-button button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Save to Wishlist'));
    wishlistBtn?.click();
    fixture.detectChanges();

    expect(wishlist.items().length).toBe(1);
    expect(wishlist.items()[0].variantId).toBe(1003);
    expect(wishlist.items()[0].sku).toBe('FLX-INK-M');

    // Add to Bag adds selected variant with quantity 2
    const addToBagBtn = Array.from(
      fixture.nativeElement.querySelectorAll('ec-button button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Add to Bag'));
    addToBagBtn?.click();
    fixture.detectChanges();

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].variantId).toBe(1003);
    expect(cart.items()[0].quantity).toBe(2);

    // Lightbox opens on hero click and closes on Escape
    const heroBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Open full-size image lightbox"]',
    ) as HTMLButtonElement;
    heroBtn.click();
    fixture.detectChanges();

    const dialogEl = fixture.nativeElement.querySelector('dialog.ec-dialog') as HTMLDialogElement;
    expect(dialogEl.hasAttribute('open') || dialogEl.open).toBe(true);

    dialogEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(dialogEl.hasAttribute('open') || dialogEl.open).toBe(false);
  });
});
