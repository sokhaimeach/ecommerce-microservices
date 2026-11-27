import { Component, computed, input, signal } from '@angular/core';
import { LucideShirt } from '@lucide/angular';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-product-thumbnail',
  standalone: true,
  imports: [LucideShirt],
  template: `
    @if (!src() || hasError()) {
      <div [class]="fallbackClassName()" [title]="alt()">
        <svg lucideShirt class="h-5 w-5" aria-hidden="true"></svg>
      </div>
    } @else {
      <img
        [src]="resolvedSrc()"
        [alt]="alt()"
        [class]="className()"
        loading="lazy"
        (error)="onImgError()"
      />
    }
  `,
})
export class ProductThumbnailComponent {
  readonly src = input<string | null | undefined>(null);
  readonly alt = input.required<string>();
  readonly className = input(
    'h-10 w-10 rounded-lg object-cover bg-neutral-100 border border-neutral-200 shrink-0',
  );
  readonly fallbackClassName = input(
    'flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 border border-neutral-200 shrink-0',
  );

  protected readonly hasError = signal(false);
  protected readonly triedStoreFallback = signal(false);

  protected readonly resolvedSrc = computed(() => {
    const raw = this.src() || '';
    if (this.triedStoreFallback() && raw.startsWith('/')) {
      return `${environment.storeUrl.replace(/\/$/, '')}${raw}`;
    }
    return raw;
  });

  protected onImgError(): void {
    const raw = this.src() || '';
    if (!this.triedStoreFallback() && raw.startsWith('/')) {
      this.triedStoreFallback.set(true);
    } else {
      this.hasError.set(true);
    }
  }
}
