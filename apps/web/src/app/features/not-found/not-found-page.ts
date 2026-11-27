import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-[70vh] bg-backdrop flex items-center justify-center px-4 py-20">
      <div class="max-w-lg text-center space-y-5">
        <span class="type-label text-xs uppercase tracking-widest text-ctrl-red font-semibold">
          404 · Page Not Found
        </span>
        <h1 class="type-display text-4xl sm:text-5xl font-bold text-ink">
          This Room Is Empty.
        </h1>
        <p class="text-sm text-ink-soft leading-relaxed">
          The page you are looking for has moved or does not exist in our current seasonal archive.
        </p>
        <div class="flex flex-wrap items-center justify-center gap-3 pt-4">
          <a
            routerLink="/"
            class="type-label bg-ink px-7 py-3.5 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft"
          >
            Back to Atelier Home
          </a>
          <a
            routerLink="/catalog"
            class="type-label border border-border bg-paper px-7 py-3.5 text-xs uppercase tracking-widest text-ink hover:border-ink"
          >
            Browse Catalog
          </a>
        </div>
      </div>
    </div>
  `,
})
export class NotFoundPageComponent {}
