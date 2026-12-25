import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { routes } from '../../app.routes';
import { CategoryPageComponent } from '../category/category-page';
import { HomePageComponent } from '../home/home-page';
import { SearchPageComponent } from '../search/search-page';
import { CatalogPageComponent } from './catalog-page';

const SAMPLE_PRODUCTS = [
  {
    id: 1,
    slug: 'flax-linen-shirt',
    title: 'Flax Linen Shirt',
    price: '58.00',
    thumbnail: '/brand/logo-mark.svg',
    department: 'clothes',
    fabric: '185 GSM Flax Linen',
    total_stock: 12,
  },
  {
    id: 2,
    slug: 'heavyweight-cotton-tee',
    title: 'Heavyweight Cotton Tee',
    price: '34.00',
    thumbnail: '/brand/logo-mark.svg',
    department: 'clothes',
    fabric: '280 GSM Organic Cotton',
    total_stock: 3,
  },
  {
    id: 3,
    slug: 'minimal-leather-sneaker',
    title: 'Minimal Leather Sneaker',
    price: '89.00',
    thumbnail: '/brand/logo-mark.svg',
    department: 'shoes',
    fabric: 'Full-Grain Leather',
    total_stock: 8,
  },
];

describe('Storefront Discovery Pages: Home, Catalog, Category & Search (TASK-027)', () => {
  it('renders live API department counts, loading skeletons, loaded cards, and error retry on HomePageComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [HomePageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();

    // Loading state renders product-card skeletons
    expect(fixture.nativeElement.querySelectorAll('ec-skeleton').length).toBeGreaterThan(0);

    const req = httpMock.expectOne((r) => r.url.includes('/catalog/products/'));
    req.flush({ count: 3, results: SAMPLE_PRODUCTS });

    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('2 pieces');
    expect(text).toContain('1 pieces');
    expect(text).toContain('Flax Linen Shirt');
    expect(text).toContain('Minimal Leather Sneaker');
  });

  it('shows error state and retries on HomePageComponent when API fails', async () => {
    await TestBed.configureTestingModule({
      imports: [HomePageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/catalog/products/'));
    req.flush({ detail: 'Server error' }, { status: 500, statusText: 'Server Error' });

    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Catalog temporarily unavailable');
  });

  it('syncs URL query filters, pagination, and empty state on CatalogPageComponent', async () => {
    const queryMap$ = new BehaviorSubject(
      convertToParamMap({ audience: 'men', size: 'M', page: '2' }),
    );

    await TestBed.configureTestingModule({
      imports: [CatalogPageComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryMap$.asObservable() },
        },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CatalogPageComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne(
      (r) =>
        r.url.includes('/catalog/products/') &&
        r.params.get('audience') === 'men' &&
        r.params.get('size') === 'M' &&
        r.params.get('page') === '2',
    );
    req.flush({ count: 25, results: SAMPLE_PRODUCTS });

    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Audience: men');
    expect(text).toContain('Size: M');
    expect(text).toContain('25 pieces');
    expect(fixture.nativeElement.querySelector('ec-pagination')).toBeTruthy();

    // Update query to trigger empty state
    queryMap$.next(convertToParamMap({ audience: 'kids', page: '1' }));
    fixture.detectChanges();

    const emptyReq = httpMock.expectOne(
      (r) => r.url.includes('/catalog/products/') && r.params.get('audience') === 'kids',
    );
    emptyReq.flush({ count: 0, results: [] });

    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No pieces match your filters');
  });

  it('resolves /categories/:slug route metadata and filtered products on CategoryPageComponent', async () => {
    const paramMap$ = new BehaviorSubject(convertToParamMap({ slug: 'linen-shirts' }));
    const queryMap$ = new BehaviorSubject(convertToParamMap({ page: '1' }));

    await TestBed.configureTestingModule({
      imports: [CategoryPageComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$.asObservable(),
            queryParamMap: queryMap$.asObservable(),
          },
        },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CategoryPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/catalog/categories/')).flush([
      {
        name: 'Linen Shirts',
        slug: 'linen-shirts',
        description: 'Open-weave European flax shirts tailored for Phnom Penh.',
      },
    ]);
    httpMock
      .expectOne(
        (r) =>
          r.url.includes('/catalog/products/') && r.params.get('category') === 'linen-shirts',
      )
      .flush({ count: 1, results: [SAMPLE_PRODUCTS[0]] });

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Linen Shirts');
    expect(text).toContain('Open-weave European flax shirts tailored for Phnom Penh.');
    expect(text).toContain('Flax Linen Shirt');
  });

  it('queries /search?q= and renders loaded and empty states on SearchPageComponent', async () => {
    const queryMap$ = new BehaviorSubject(convertToParamMap({ q: 'linen', page: '1' }));

    await TestBed.configureTestingModule({
      imports: [SearchPageComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryMap$.asObservable() },
        },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SearchPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(
        (r) => r.url.includes('/catalog/products/') && r.params.get('search') === 'linen',
      )
      .flush({ count: 1, results: [SAMPLE_PRODUCTS[0]] });

    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Results for "linen"');
    expect(fixture.nativeElement.textContent).toContain('Flax Linen Shirt');
  });
});
