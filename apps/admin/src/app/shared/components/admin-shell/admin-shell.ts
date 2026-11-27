import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AdminBottomNavComponent } from '../admin-bottom-nav/admin-bottom-nav';
import { AdminHeaderComponent } from '../admin-header/admin-header';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, AdminHeaderComponent, AdminBottomNavComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-[#FAFAFA] text-slate-900">
      <a
        href="#main-content"
        (click)="focusMain($event)"
        class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-neutral-900 focus:text-white focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <app-admin-header />

      <main
        id="main-content"
        tabindex="-1"
        class="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-24 focus:outline-none"
      >
        <router-outlet />
      </main>

      <app-admin-bottom-nav />
    </div>
  `,
})
export class AdminShellComponent {
  protected focusMain(event: Event): void {
    event.preventDefault();
    const el = document.getElementById('main-content');
    el?.focus();
  }
}
