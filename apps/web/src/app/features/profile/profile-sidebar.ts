import { Component, computed, inject, input, output } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

export type ProfileTabKey = 'info' | 'addresses' | 'orders' | 'security';

@Component({
  selector: 'app-profile-sidebar',
  standalone: true,
  template: `
    <aside class="border border-border bg-paper p-6 shadow-xs space-y-6">
      <div class="flex items-center gap-3.5 border-b border-border pb-5">
        <div
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-paper uppercase"
          aria-hidden="true"
        >
          {{ initials() }}
        </div>
        <div class="min-w-0">
          <p class="truncate text-sm font-bold text-ink">{{ auth.user()?.name }}</p>
          <p class="truncate text-xs text-ink-soft">{{ auth.user()?.email }}</p>
        </div>
      </div>

      <nav aria-label="Account sections" class="space-y-1">
        @for (item of tabs; track item.key) {
          <button
            type="button"
            (click)="tabSelected.emit(item.key)"
            [attr.aria-current]="activeTab() === item.key ? 'page' : null"
            [class]="
              'flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ' +
              (activeTab() === item.key
                ? 'bg-ink text-paper'
                : 'text-ink-soft hover:bg-canvas hover:text-ink')
            "
          >
            <span>{{ item.label }}</span>
            <span aria-hidden="true">→</span>
          </button>
        }
      </nav>
    </aside>
  `,
})
export class ProfileSidebarComponent {
  protected readonly auth = inject(AuthService);

  readonly activeTab = input.required<ProfileTabKey>();
  readonly tabSelected = output<ProfileTabKey>();

  protected readonly tabs: ReadonlyArray<{ key: ProfileTabKey; label: string }> = [
    { key: 'info', label: 'Personal Information' },
    { key: 'addresses', label: 'Cambodia Address Book' },
    { key: 'orders', label: 'Order History & Invoices' },
    { key: 'security', label: 'Security & Session' },
  ];

  protected readonly initials = computed(() => {
    const name = this.auth.user()?.name || 'C';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  });
}
