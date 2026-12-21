import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { AddressBookTabComponent } from './address-book-tab';
import { OrderHistoryTabComponent } from './order-history-tab';
import { PersonalInfoTabComponent } from './personal-info-tab';
import { ProfileSidebarComponent, ProfileTabKey } from './profile-sidebar';
import { SecurityTabComponent } from './security-tab';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    RouterLink,
    ProfileSidebarComponent,
    PersonalInfoTabComponent,
    AddressBookTabComponent,
    OrderHistoryTabComponent,
    SecurityTabComponent,
  ],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        @if (!auth.user()) {
          <div class="border border-border bg-paper p-12 text-center space-y-5 shadow-xs">
            <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
              Member Account
            </span>
            <h1 class="type-display text-3xl font-bold text-ink">Sign In to Manage Your Profile</h1>
            <p class="mx-auto max-w-md text-sm text-ink-soft">
              View past orders, manage saved Cambodia delivery addresses, and unlock one-click
              express checkout.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                routerLink="/login"
                [queryParams]="{ redirect: '/profile' }"
                class="type-label bg-ink px-7 py-3.5 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft"
              >
                Sign In / Register
              </a>
              @if (isDevelopment) {
                <button
                  type="button"
                  (click)="auth.loginWithDemo(0)"
                  class="type-label border border-border bg-paper px-6 py-3.5 text-xs uppercase tracking-widest text-ink hover:border-ink cursor-pointer"
                >
                  Demo Customer Login
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="border-b border-border pb-6 mb-8">
            <span class="type-label text-[11px] uppercase tracking-widest text-ctrl-red font-semibold">
              Account Dashboard
            </span>
            <h1 class="type-display mt-1 text-3xl sm:text-4xl font-bold text-ink">
              Member Profile
            </h1>
          </div>

          <div class="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <div class="lg:col-span-4 lg:sticky lg:top-24">
              <app-profile-sidebar
                [activeTab]="activeTab()"
                (tabSelected)="selectTab($event)"
              />
            </div>

            <div class="lg:col-span-8">
              @switch (activeTab()) {
                @case ('info') {
                  <app-personal-info-tab />
                }
                @case ('addresses') {
                  <app-address-book-tab />
                }
                @case ('orders') {
                  <app-order-history-tab />
                }
                @case ('security') {
                  <app-security-tab />
                }
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ProfilePageComponent implements OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly activeTab = signal<ProfileTabKey>('info');
  protected readonly isDevelopment = !environment.production;
  private querySub: Subscription;

  constructor() {
    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      const tab = qp.get('tab');
      if (tab === 'info' || tab === 'addresses' || tab === 'orders' || tab === 'security') {
        this.activeTab.set(tab);
      } else {
        this.activeTab.set('info');
      }
    });
  }

  protected selectTab(tab: ProfileTabKey): void {
    this.activeTab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  ngOnDestroy(): void {
    this.querySub.unsubscribe();
  }
}
