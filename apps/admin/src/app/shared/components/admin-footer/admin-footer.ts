import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-admin-footer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="border-t border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] px-4 py-3.5 text-xs text-[var(--ec-text-secondary)] sm:px-6"
    >
      <div
        class="mx-auto flex w-full max-w-[1680px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <p>
          <span class="font-semibold text-[var(--ec-text-primary)]">CLOTHES</span> Operations Console
        </p>
        <p class="text-[var(--ec-text-muted)]">
          Verified staff workspace · Live microservices API gateway
        </p>
      </div>
    </footer>
  `,
})
export class AdminFooterComponent {}
