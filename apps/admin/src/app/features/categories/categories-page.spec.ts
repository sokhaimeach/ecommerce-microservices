import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { CategoriesPageComponent } from './categories-page';

describe('CategoriesPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoriesPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('validates the Create Category dialog and submits POST /catalog/admin/categories/', async () => {
    const fixture = TestBed.createComponent(CategoriesPageComponent);
    fixture.detectChanges();

    const listReq = httpMock.expectOne(`${environment.apiUrl}/catalog/admin/categories/`);
    listReq.flush([
      {
        id: 1,
        name: 'Outerwear',
        slug: 'outerwear',
        department: 'clothes',
        audience: 'unisex',
        sort_order: 0,
        is_active: true,
        product_count: 4,
      },
    ]);

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Outerwear');

    // Open Create Category dialog
    const newBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('New category'),
    );
    expect(newBtn).toBeTruthy();
    newBtn!.click();
    fixture.detectChanges();

    // Submit empty form -> should show validation error
    const form = host.querySelector('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(host.textContent).toContain('Category name is required.');

    // Fill name and submit
    const nameInput = host.querySelector<HTMLInputElement>('ec-input[formControlName="name"] input')!;
    nameInput.value = 'Linen Trousers';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));

    const postReq = httpMock.expectOne(`${environment.apiUrl}/catalog/admin/categories/`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body.name).toBe('Linen Trousers');
    postReq.flush({
      id: 2,
      name: 'Linen Trousers',
      slug: 'linen-trousers',
      department: 'clothes',
      audience: 'unisex',
      sort_order: 1,
      is_active: true,
      product_count: 0,
    });

    await new Promise((r) => setTimeout(r, 0));
    const reloadReq = httpMock.expectOne(`${environment.apiUrl}/catalog/admin/categories/`);
    reloadReq.flush([
      { id: 1, name: 'Outerwear', slug: 'outerwear', product_count: 4 },
      { id: 2, name: 'Linen Trousers', slug: 'linen-trousers', product_count: 0 },
    ]);
  });
});
