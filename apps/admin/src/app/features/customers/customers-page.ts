import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import { LucideRefreshCw, LucideSearch, LucideShoppingBag, LucideUsers } from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';

interface CustomerRow { key: string; name: string; email: string; phone: string; city: string; orders: number; spent: number; lastOrder: string; lastOrderNumber: string; }

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, LucideRefreshCw, LucideSearch, LucideShoppingBag, LucideUsers],
  template: `
    <div class="space-y-6 pb-10">
      <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><div class="mb-2 inline-flex rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-sky-800 ring-1 ring-sky-700/15">Customer intelligence</div><h1 class="text-2xl font-bold tracking-tight text-neutral-900">Customer Management</h1><p class="mt-1 text-xs leading-5 text-neutral-500">A consolidated customer view derived from the existing order history.</p></div>
        <button type="button" (click)="load()" [disabled]="loading()" class="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 disabled:opacity-50"><svg lucideRefreshCw [class]="'size-3.5 ' + (loading() ? 'animate-spin' : '')"></svg>Refresh customers</button>
      </header>
      <section class="grid gap-4 sm:grid-cols-3">
        <article class="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"><p class="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">Unique customers</p><p class="mt-2 text-2xl font-black">{{ rows().length }}</p><p class="mt-1 text-[11px] text-neutral-500">Identified by email or phone</p></article>
        <article class="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"><p class="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">Returning customers</p><p class="mt-2 text-2xl font-black">{{ returningCustomers() }}</p><p class="mt-1 text-[11px] text-neutral-500">Customers with multiple orders</p></article>
        <article class="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"><p class="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">Recorded revenue</p><p class="mt-2 text-2xl font-black">{{ revenue() | currency: 'USD' }}</p><p class="mt-1 text-[11px] text-neutral-500">Paid and pending order value</p></article>
      </section>
      <section class="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div class="flex flex-col gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative w-full sm:max-w-sm"><label for="customer-search" class="visually-hidden">Search customers</label><svg lucideSearch class="pointer-events-none absolute left-3 top-2.5 size-4 text-neutral-400"></svg><input id="customer-search" type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Search name, email, phone, or city" class="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs outline-hidden focus:border-neutral-900" /></div>
          <p class="text-[11px] text-neutral-500"><span class="font-bold text-neutral-700">Order-derived view.</span> No separate customer endpoint is required.</p>
        </div>
        @if (error()) { <div role="alert" class="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">{{ error() }}</div> }
        @else if (loading()) { <div class="p-12 text-center text-xs text-neutral-500">Loading customer history…</div> }
        @else if (!filteredRows().length) { <div class="p-12 text-center"><svg lucideUsers class="mx-auto size-9 text-neutral-300"></svg><p class="mt-3 text-sm font-bold">No customers found</p><p class="mt-1 text-xs text-neutral-500">Try a different search.</p></div> }
        @else {
          <div tabindex="0" role="region" aria-label="Customer order summary" class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"><table class="min-w-[760px] w-full text-left text-xs"><thead class="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500"><tr><th class="px-6 py-3.5">Customer</th><th class="px-4 py-3.5">Contact</th><th class="px-4 py-3.5">Location</th><th class="px-4 py-3.5 text-center">Orders</th><th class="px-4 py-3.5">Lifetime value</th><th class="px-4 py-3.5">Last order</th><th class="px-6 py-3.5 text-right">History</th></tr></thead>
          <tbody class="divide-y divide-neutral-100">@for (customer of filteredRows(); track customer.key) { <tr class="hover:bg-neutral-50"><td class="px-6 py-4"><div class="flex items-center gap-3"><span class="flex size-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-black text-slate-700">{{ initials(customer.name) }}</span><span class="font-bold text-neutral-900">{{ customer.name }}</span></div></td><td class="px-4 py-4"><div class="text-neutral-700">{{ customer.email || 'No email' }}</div><div class="mt-0.5 text-[10px] text-neutral-400">{{ customer.phone || 'No phone' }}</div></td><td class="px-4 py-4 text-neutral-600">{{ customer.city }}</td><td class="px-4 py-4 text-center"><span class="rounded-full bg-neutral-100 px-2.5 py-1 font-bold">{{ customer.orders }}</span></td><td class="px-4 py-4 font-mono font-bold text-neutral-900">{{ customer.spent | currency: 'USD' }}</td><td class="px-4 py-4"><div class="font-mono text-neutral-700">{{ customer.lastOrderNumber }}</div><div class="mt-0.5 text-[10px] text-neutral-400">{{ customer.lastOrder | date: 'mediumDate' }}</div></td><td class="px-6 py-4 text-right"><a [routerLink]="['/orders', customer.lastOrderNumber]" class="inline-flex items-center gap-1 font-bold text-[#944434] hover:underline"><svg lucideShoppingBag class="size-3.5"></svg>View order</a></td></tr> }</tbody></table></div>
        }
      </section>
    </div>
  `,
})
export class CustomersPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  protected readonly loading = signal(true); protected readonly error = signal<string | null>(null); protected readonly query = signal(''); protected readonly rows = signal<CustomerRow[]>([]);
  protected readonly returningCustomers = computed(() => this.rows().filter((row) => row.orders > 1).length);
  protected readonly revenue = computed(() => this.rows().reduce((sum, row) => sum + row.spent, 0));
  protected readonly filteredRows = computed(() => { const query = this.query().trim().toLowerCase(); return this.rows().filter((row) => !query || [row.name, row.email, row.phone, row.city].some((value) => value.toLowerCase().includes(query))); });
  ngOnInit(): void { void this.load(); }
  protected async load(): Promise<void> { this.loading.set(true); this.error.set(null); try { const response = await this.api.fetchAdminOrders({ limit: 500 }); this.rows.set(this.aggregate(response.results)); } catch (error) { this.error.set(error instanceof Error ? error.message : 'Unable to load customer history.'); } finally { this.loading.set(false); } }
  protected initials(name: string): string { return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(); }
  private aggregate(orders: AdminOrderSummary[]): CustomerRow[] { const customers = new Map<string, CustomerRow>(); for (const order of orders) { const email = order.customer_email || order.customerEmail || ''; const phone = order.customer_phone || order.customerPhone || ''; const key = (email || phone || order.customer_name || order.customerName || order.id).toLowerCase(); const date = order.created_at || order.createdAt || ''; const current = customers.get(key); const row = { key, name: order.customer_name || order.customerName || 'Customer', email, phone, city: order.city_province || order.cityProvince || 'Unknown', orders: (current?.orders || 0) + 1, spent: (current?.spent || 0) + Number(order.total_usd || order.totalUsd || 0), lastOrder: current && current.lastOrder > date ? current.lastOrder : date, lastOrderNumber: current && current.lastOrder > date ? current.lastOrderNumber : (order.order_number || order.orderNumber || order.id) }; customers.set(key, row); } return [...customers.values()].sort((a, b) => b.spent - a.spent); }
}
