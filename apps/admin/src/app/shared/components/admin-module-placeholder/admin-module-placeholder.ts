import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EcCardComponent, EcEmptyStateComponent } from '@ec/ui';

@Component({
  selector: 'app-admin-module-placeholder',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EcCardComponent, EcEmptyStateComponent],
  template: `
    <ec-card padding="lg">
      <ec-empty-state
        [title]="moduleTitle + ' (Scheduled)'"
        [description]="moduleDescription"
      >
        <div class="flex flex-wrap items-center justify-center gap-3">
          <a
            routerLink="/"
            class="inline-flex h-10 items-center rounded-[var(--ec-radius-sm)] bg-[var(--ec-accent-primary)] px-4 text-sm font-semibold text-[var(--ec-accent-ink)] transition hover:bg-[var(--ec-accent-hover)]"
          >
            Return to dashboard
          </a>
          <a
            routerLink="/orders"
            class="inline-flex h-10 items-center rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-4 text-sm font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
          >
            Open orders queue
          </a>
        </div>
      </ec-empty-state>
    </ec-card>
  `,
})
export class AdminModulePlaceholderPageComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly moduleTitle: string =
    this.route.snapshot.data['moduleTitle'] || 'Operations Module';
  protected readonly moduleDescription: string =
    this.route.snapshot.data['moduleDescription'] ||
    'This module route is active in the workspace shell and its full live-API view is scheduled in Milestone M10.';
}
