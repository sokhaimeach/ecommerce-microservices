import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcBreadcrumbItem,
  EcBreadcrumbsComponent,
  EcCardComponent,
  EcDataTableComponent,
  EcDialogComponent,
  EcDrawerComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  EcSortState,
  EcSpinnerComponent,
  EcTabItem,
  EcTableColumn,
  EcTableToolbarComponent,
  EcTabsComponent,
  EcToastRegionComponent,
  ToastService,
  formatKhr,
  formatUsd,
} from '@ec/ui';

interface SampleOrderRow {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly totalUsd: number;
}

@Component({
  standalone: true,
  imports: [
    EcCardComponent,
    EcBadgeComponent,
    EcAlertComponent,
    EcToastRegionComponent,
    EcSkeletonComponent,
    EcSpinnerComponent,
    EcMoneyComponent,
    EcBreadcrumbsComponent,
    EcTabsComponent,
    EcDialogComponent,
    EcDrawerComponent,
    EcDataTableComponent,
    EcTableToolbarComponent,
    EcPaginationComponent,
  ],
  template: `
    <button id="dialog-trigger" type="button" (click)="dialogOpen = true">Open Dialog</button>
    <button id="drawer-trigger" type="button" (click)="drawerOpen = true">Open Drawer</button>

    <ec-breadcrumbs [items]="breadcrumbs" />

    <ec-tabs
      [tabs]="tabs"
      [activeId]="activeTab"
      (activeIdChange)="activeTab = $event"
    />

    <ec-card variant="default">
      <div ecCardHeader>Order Summary</div>
      <ec-money [amountUsd]="49" [exchangeRate]="4100" />
      <ec-badge status="PAID" [dot]="true" />
      <ec-badge status="LOW_STOCK" />
      <ec-badge status="CANCELLED" />
      <div ecCardFooter>Footer</div>
    </ec-card>

    <ec-alert tone="danger" title="Payment failed" [dismissible]="true" (dismissed)="alertDismissed = true">
      Check your KHQR transaction and try again.
    </ec-alert>

    <ec-skeleton variant="product-card" />
    <ec-spinner label="Loading catalog" />

    <ec-table-toolbar>
      <span ecToolbarStart>Orders</span>
      <span ecToolbarEnd>{{ rows.length }} rows</span>
    </ec-table-toolbar>

    <ec-data-table
      caption="Recent orders"
      [columns]="columns"
      [rows]="rows"
      [loading]="tableLoading"
      [selectable]="true"
      [selectedKeys]="selectedKeys"
      [sort]="sortState"
      [attachedToolbar]="true"
      emptyTitle="No matching orders"
      (sortChange)="sortState = $event"
      (selectionChange)="selectedKeys = $event"
    />

    <ec-pagination
      [page]="page"
      [pageSize]="20"
      [totalItems]="65"
      (pageChange)="page = $event"
    />

    <ec-dialog
      [open]="dialogOpen"
      title="Bakong KHQR"
      size="md"
      [preventClose]="preventDialogClose"
      (closed)="dialogOpen = false"
    >
      <p>Scan QR code</p>
      <div ecDialogFooter>Done</div>
    </ec-dialog>

    <ec-drawer
      [open]="drawerOpen"
      side="right"
      title="Shopping Bag"
      (closed)="drawerOpen = false"
    >
      <p>Bag items</p>
    </ec-drawer>

    <ec-toast-region />
  `,
})
class ComplexUiHostComponent {
  dialogOpen = false;
  preventDialogClose = false;
  drawerOpen = false;
  alertDismissed = false;
  tableLoading = false;
  activeTab = 'overview';
  page = 1;
  selectedKeys: readonly string[] = [];
  sortState: EcSortState | null = null;

  readonly breadcrumbs: readonly EcBreadcrumbItem[] = [
    { label: 'Home', href: '/' },
    { label: 'Catalog', href: '/catalog' },
    { label: 'Linen Shirt' },
  ];

  readonly tabs: readonly EcTabItem[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'disabled', label: 'Disabled', disabled: true },
    { id: 'shipping', label: 'Shipping', count: 2 },
    { id: 'care', label: 'Care' },
  ];

  readonly columns: readonly EcTableColumn[] = [
    { key: 'orderNumber', label: 'Order', sortable: true },
    { key: 'status', label: 'Status' },
    { key: 'totalUsd', label: 'Total', sortable: true, align: 'right' },
  ];

  rows: readonly SampleOrderRow[] = [
    { id: 'ord-1', orderNumber: 'ORD-001', status: 'PAID', totalUsd: 49 },
    { id: 'ord-2', orderNumber: 'ORD-002', status: 'PENDING', totalUsd: 120 },
  ];
}

describe('@ec/ui Complex Primitives (Dialog, Drawer, Tabs, Table, Money, Feedback)', () => {
  it('handles <ec-dialog> Escape close, preventClose guard, and focus restoration', async () => {
    await TestBed.configureTestingModule({
      imports: [ComplexUiHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComplexUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('#dialog-trigger') as HTMLButtonElement;
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    host.dialogOpen = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    const dialogEl = fixture.nativeElement.querySelector('dialog.ec-dialog') as HTMLDialogElement;
    expect(dialogEl.hasAttribute('open') || dialogEl.open).toBe(true);

    // Block close when preventClose is active
    host.preventDialogClose = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    dialogEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(host.dialogOpen).toBe(true);

    // Allow close via Escape and verify focus restores to trigger
    host.preventDialogClose = false;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    dialogEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(host.dialogOpen).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('opens and closes <ec-drawer> on Escape and exposes dialog aria-modal semantics', async () => {
    await TestBed.configureTestingModule({
      imports: [ComplexUiHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComplexUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('#drawer-trigger') as HTMLButtonElement;
    trigger.focus();

    host.drawerOpen = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement;
    expect(panel).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(host.drawerOpen).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('supports keyboard roving focus on <ec-tabs> skipping disabled tabs', async () => {
    await TestBed.configureTestingModule({
      imports: [ComplexUiHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComplexUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();

    const tablist = fixture.nativeElement.querySelector('[role="tablist"]') as HTMLElement;
    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(host.activeTab).toBe('shipping');

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(host.activeTab).toBe('care');

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    fixture.detectChanges();
    expect(host.activeTab).toBe('overview');
  });

  it('supports sorting, selection, loading skeletons, empty state, and pagination in <ec-data-table>', async () => {
    await TestBed.configureTestingModule({
      imports: [ComplexUiHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComplexUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();

    // Sort click toggles asc -> desc and updates aria-sort
    const sortBtn = fixture.nativeElement.querySelector('.ec-sort-btn') as HTMLButtonElement;
    sortBtn.click();
    fixture.detectChanges();
    expect(host.sortState).toEqual({ key: 'orderNumber', direction: 'asc' });

    const firstSortableHeader = sortBtn.closest('th');
    expect(firstSortableHeader?.getAttribute('aria-sort')).toBe('ascending');

    sortBtn.click();
    fixture.detectChanges();
    expect(host.sortState).toEqual({ key: 'orderNumber', direction: 'desc' });
    expect(firstSortableHeader?.getAttribute('aria-sort')).toBe('descending');

    // Select all rows
    const selectAll = fixture.nativeElement.querySelector('input[aria-label="Select all rows"]') as HTMLInputElement;
    selectAll.checked = true;
    selectAll.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.selectedKeys).toEqual(['ord-1', 'ord-2']);

    // Loading state renders table-row skeletons
    host.tableLoading = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('ec-data-table ec-skeleton').length).toBe(5);

    // Empty state renders <ec-empty-state>
    host.tableLoading = false;
    host.rows = [];
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ec-data-table ec-empty-state')?.textContent).toContain(
      'No matching orders',
    );

    // Pagination navigation
    const nextBtn = fixture.nativeElement.querySelector('button[aria-label="Next page"]') as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    expect(host.page).toBe(2);
    expect(fixture.nativeElement.querySelector('.ec-pagination-summary')?.textContent?.trim()).toBe(
      'Showing 21-40 of 65',
    );
  });

  it('formats dual USD/KHR currency, status badges, breadcrumbs, alerts, and toasts', async () => {
    await TestBed.configureTestingModule({
      imports: [ComplexUiHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComplexUiHostComponent);
    const host = fixture.componentInstance;
    const toastService = TestBed.inject(ToastService);
    toastService.clear();
    fixture.detectChanges();

    // Money formatting
    expect(formatUsd(49)).toBe('$49.00');
    expect(formatKhr(49, 4100)).toBe('200,900 \u17DB');
    expect(fixture.nativeElement.querySelector('.ec-money-usd')?.textContent?.trim()).toBe('$49.00');
    expect(fixture.nativeElement.querySelector('.ec-money-khr')?.textContent?.trim()).toBe('200,900 \u17DB');

    // Status badges
    const badges = Array.from(
      fixture.nativeElement.querySelectorAll('.ec-badge') as NodeListOf<HTMLElement>,
    ).map((el) => el.textContent?.trim());
    expect(badges).toEqual(['Paid', 'Low Stock', 'Cancelled']);

    // Breadcrumbs aria-current="page"
    const currentCrumb = fixture.nativeElement.querySelector('[aria-current="page"]') as HTMLElement;
    expect(currentCrumb.textContent?.trim()).toBe('Linen Shirt');

    // Alert dismiss
    const dismissAlertBtn = fixture.nativeElement.querySelector('button[aria-label="Dismiss alert"]') as HTMLButtonElement;
    dismissAlertBtn.click();
    expect(host.alertDismissed).toBe(true);

    // ToastService + <ec-toast-region>
    const toastId = toastService.success('Added to bag', 'Linen Shirt (M)', 0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ec-toast-title')?.textContent?.trim()).toBe('Added to bag');
    toastService.dismiss(toastId);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.ec-toast').length).toBe(0);
  });
});
