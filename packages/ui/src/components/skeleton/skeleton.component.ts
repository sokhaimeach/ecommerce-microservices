import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type EcSkeletonVariant =
  | 'text'
  | 'rect'
  | 'circle'
  | 'product-card'
  | 'table-row'
  | 'kpi-card';

@Component({
  selector: 'ec-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (variant()) {
      @case ('product-card') {
        <div class="ec-skel-product" aria-hidden="true">
          <div class="ec-skel ec-skel-media"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-75"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-45"></div>
        </div>
      }
      @case ('kpi-card') {
        <div class="ec-skel-kpi" aria-hidden="true">
          <div class="ec-skel ec-skel-line ec-skel-w-45"></div>
          <div class="ec-skel ec-skel-kpi-value"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-60"></div>
        </div>
      }
      @case ('table-row') {
        <div class="ec-skel-row" aria-hidden="true">
          <div class="ec-skel ec-skel-line ec-skel-w-25"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-35"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-20"></div>
          <div class="ec-skel ec-skel-line ec-skel-w-15"></div>
        </div>
      }
      @default {
        <div
          class="ec-skel"
          [class.ec-skel--circle]="variant() === 'circle'"
          [class.ec-skel--text]="variant() === 'text'"
          [style.width]="width()"
          [style.height]="height()"
          aria-hidden="true"
        ></div>
      }
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-skel {
        border-radius: var(--ec-radius-sm, 6px);
        background: linear-gradient(
          90deg,
          var(--ec-bg-subtle, #f2efe9) 25%,
          var(--ec-border-subtle, #e5e0d8) 50%,
          var(--ec-bg-subtle, #f2efe9) 75%
        );
        background-size: 200% 100%;
        animation: ec-shimmer 1.4s ease-in-out infinite;
      }

      .ec-skel--text {
        height: 0.875rem;
        width: 100%;
      }

      .ec-skel--circle {
        border-radius: 50%;
      }

      .ec-skel-product {
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
      }

      .ec-skel-media {
        width: 100%;
        aspect-ratio: 4 / 5;
        border-radius: var(--ec-radius-md, 10px);
      }

      .ec-skel-kpi {
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
        padding: 1rem 1.25rem;
        border-radius: var(--ec-radius-md, 10px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-surface, #ffffff);
      }

      .ec-skel-kpi-value {
        height: 1.75rem;
        width: 55%;
      }

      .ec-skel-row {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.75rem 0;
      }

      .ec-skel-line {
        height: 0.875rem;
      }

      .ec-skel-w-15 {
        width: 15%;
      }
      .ec-skel-w-20 {
        width: 20%;
      }
      .ec-skel-w-25 {
        width: 25%;
      }
      .ec-skel-w-35 {
        width: 35%;
      }
      .ec-skel-w-45 {
        width: 45%;
      }
      .ec-skel-w-60 {
        width: 60%;
      }
      .ec-skel-w-75 {
        width: 75%;
      }

      @keyframes ec-shimmer {
        0% {
          background-position: 200% 0;
        }
        100% {
          background-position: -200% 0;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .ec-skel {
          animation: none;
          background: var(--ec-bg-subtle, #f2efe9);
        }
      }
    `,
  ],
})
export class EcSkeletonComponent {
  readonly variant = input<EcSkeletonVariant>('rect');
  readonly width = input<string>('100%');
  readonly height = input<string>('1rem');
}

@Component({
  selector: 'ec-spinner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ec-spinner-wrap" role="status" [attr.aria-label]="label()">
      <span
        class="ec-spinner"
        [class.ec-spinner--sm]="size() === 'sm'"
        [class.ec-spinner--lg]="size() === 'lg'"
        aria-hidden="true"
      ></span>
      <span class="ec-sr-only">{{ label() }}</span>
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-spinner-wrap {
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .ec-spinner {
        width: 1.25rem;
        height: 1.25rem;
        border: 2px solid var(--ec-border-strong, #c9c1b5);
        border-top-color: var(--ec-accent-primary, #9e4f3b);
        border-radius: 50%;
        animation: ec-spinner-rotate 0.7s linear infinite;
      }

      .ec-spinner--sm {
        width: 1rem;
        height: 1rem;
      }

      .ec-spinner--lg {
        width: 2rem;
        height: 2rem;
        border-width: 2.5px;
      }

      @keyframes ec-spinner-rotate {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class EcSpinnerComponent {
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly label = input<string>('Loading');
}
