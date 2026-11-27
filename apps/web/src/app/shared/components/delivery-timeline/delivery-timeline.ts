import { Component, computed, input } from '@angular/core';
import { DeliveryTimelineEvent } from '@ec/types';

@Component({
  selector: 'app-delivery-timeline',
  standalone: true,
  template: `
    @if (!events() || events().length === 0) {
      <div class="py-4 text-center text-xs text-ink-soft">
        Fulfillment updates will appear here once the package is dispatched.
      </div>
    } @else {
      <div class="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-border">
        @for (ev of sortedEvents(); track ev.id || $index; let idx = $index) {
          <div class="relative group">
            <div
              [class]="
                'absolute -left-[30px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 bg-paper transition-transform group-hover:scale-110 ' +
                (idx === 0
                  ? 'border-sky-600 bg-sky-600 text-white shadow-xs'
                  : 'border-ink-soft/40 text-ink-soft')
              "
            >
              @if (idx === 0) {
                <span class="h-1.5 w-1.5 rounded-full bg-white"></span>
              } @else {
                <span class="h-1 w-1 rounded-full bg-ink-soft/60"></span>
              }
            </div>

            <div class="flex flex-col gap-0.5">
              <div class="flex items-baseline justify-between gap-2">
                <h4
                  [class]="
                    'text-xs font-semibold uppercase tracking-wider ' +
                    (idx === 0 ? 'text-ink' : 'text-ink-soft')
                  "
                >
                  {{ ev.title }}
                </h4>
                <span class="text-[10px] text-ink-soft tabular-nums shrink-0">
                  {{ formatDate(ev.occurred_at) }}
                </span>
              </div>

              @if (ev.description) {
                <p class="text-xs text-ink-soft leading-relaxed mt-0.5">{{ ev.description }}</p>
              }

              @if (ev.location) {
                <div class="flex items-center gap-1 text-[10px] text-ink-soft/80 mt-1">
                  <span aria-hidden="true">📍</span>
                  <span>{{ ev.location }}</span>
                </div>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class DeliveryTimelineComponent {
  readonly events = input.required<DeliveryTimelineEvent[]>();
  protected readonly sortedEvents = computed(() => [...(this.events() || [])].reverse());

  protected formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
