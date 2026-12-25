import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminInventoryItem } from '@ec/types';
import { environment } from '../../../environments/environment';
import { RestockModalComponent } from './restock-modal';

describe('RestockModalComponent', () => {
  let httpMock: HttpTestingController;

  const sampleItem: AdminInventoryItem = {
    id: 42,
    productId: 7,
    productTitle: 'Heavyweight Crewneck',
    categoryName: 'Knitwear',
    department: 'clothes',
    sku: 'CRW-BLK-M',
    size: 'M',
    color: 'Black',
    colorHex: '#161615',
    stock: 4,
    effectivePrice: 48,
    thumbnail: '',
    isActive: true,
    lowStock: true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RestockModalComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('previews resulting balance, requires audit note, and submits stock adjustment', async () => {
    const fixture = TestBed.createComponent(RestockModalComponent);
    let succeeded = false;
    fixture.componentInstance.succeeded.subscribe(() => (succeeded = true));
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('item', sampleItem);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('4 +10 = 14 units');

    // Submit without audit note -> validation error
    const form = host.querySelector('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(host.textContent).toContain('An audit note is required');

    // Provide audit note and submit
    const notesEl = host.querySelector<HTMLTextAreaElement>('#restock-notes-input')!;
    notesEl.value = 'Warehouse replenishment batch #2';
    notesEl.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));

    const req = httpMock.expectOne(`${environment.apiUrl}/inventory/admin/adjust/`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      variant_id: 42,
      quantity_change: 10,
      movement_type: 'RESTOCK',
      notes: 'Warehouse replenishment batch #2',
    });
    req.flush({ ok: true });

    await new Promise((r) => setTimeout(r, 0));
    expect(succeeded).toBe(true);
  });
});
