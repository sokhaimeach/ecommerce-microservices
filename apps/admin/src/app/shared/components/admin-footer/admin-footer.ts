import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-footer',
  standalone: true,
  template: `
    <footer
      class="border-t border-[var(--admin-border)] bg-white px-4 py-4 text-xs text-slate-500 sm:px-6"
    >
      <div
        class="mx-auto flex w-full max-w-[1600px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <p><span class="font-semibold text-slate-700">Clothes EC</span> operations console</p>
        <p>Angular admin workspace · API gateway connected by environment</p>
      </div>
    </footer>
  `,
})
export class AdminFooterComponent {}
