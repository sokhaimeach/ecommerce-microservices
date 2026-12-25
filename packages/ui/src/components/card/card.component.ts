import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type EcCardVariant = 'default' | 'subtle' | 'interactive';
export type EcCardPadding = 'none' | 'sm' | 'md' | 'lg';

@Component({
  selector: 'ec-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (semanticTag() === 'article') {
      <article class="ec-card" [class]="cardClasses()">
        <div class="ec-card-header-slot"><ng-content select="[ecCardHeader]" /></div>
        <div class="ec-card-body"><ng-content /></div>
        <div class="ec-card-footer-slot"><ng-content select="[ecCardFooter]" /></div>
      </article>
    } @else {
      <section class="ec-card" [class]="cardClasses()">
        <div class="ec-card-header-slot"><ng-content select="[ecCardHeader]" /></div>
        <div class="ec-card-body"><ng-content /></div>
        <div class="ec-card-footer-slot"><ng-content select="[ecCardFooter]" /></div>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-card {
        display: flex;
        flex-direction: column;
        border-radius: var(--ec-radius-md, 10px);
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        background-color: var(--ec-bg-surface, #ffffff);
        color: var(--ec-text-primary, #161615);
        transition:
          border-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease),
          background-color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-card--subtle {
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-card--interactive:hover {
        border-color: var(--ec-border-strong, #c9c1b5);
      }

      .ec-card-header-slot:empty,
      .ec-card-footer-slot:empty {
        display: none;
      }

      .ec-card-header-slot {
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
      }

      .ec-card-footer-slot {
        border-top: 1px solid var(--ec-border-subtle, #e5e0d8);
      }

      .ec-card--pad-none .ec-card-body,
      .ec-card--pad-none .ec-card-header-slot,
      .ec-card--pad-none .ec-card-footer-slot {
        padding: 0;
      }

      .ec-card--pad-sm .ec-card-body,
      .ec-card--pad-sm .ec-card-header-slot,
      .ec-card--pad-sm .ec-card-footer-slot {
        padding: 0.75rem 1rem;
      }

      .ec-card--pad-md .ec-card-body,
      .ec-card--pad-md .ec-card-header-slot,
      .ec-card--pad-md .ec-card-footer-slot {
        padding: 1rem 1.25rem;
      }

      .ec-card--pad-lg .ec-card-body,
      .ec-card--pad-lg .ec-card-header-slot,
      .ec-card--pad-lg .ec-card-footer-slot {
        padding: 1.5rem;
      }
    `,
  ],
})
export class EcCardComponent {
  readonly variant = input<EcCardVariant>('default');
  readonly padding = input<EcCardPadding>('md');
  readonly semanticTag = input<'section' | 'article'>('section');

  protected readonly cardClasses = computed(
    () => `ec-card--${this.variant()} ec-card--pad-${this.padding()}`,
  );
}
