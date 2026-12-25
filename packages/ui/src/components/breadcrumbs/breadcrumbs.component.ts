import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface EcBreadcrumbItem {
  readonly label: string;
  readonly href?: string;
}

@Component({
  selector: 'ec-breadcrumbs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="ec-breadcrumbs" [attr.aria-label]="ariaLabel()">
      <ol class="ec-breadcrumbs-list">
        @for (item of items(); track item.label; let isLast = $last) {
          <li class="ec-breadcrumbs-item">
            @if (isLast || !item.href) {
              <span
                class="ec-breadcrumbs-current"
                [attr.aria-current]="isLast ? 'page' : null"
              >
                {{ item.label }}
              </span>
            } @else {
              <a
                class="ec-breadcrumbs-link"
                [href]="item.href"
                (click)="handleSelect($event, item)"
              >
                {{ item.label }}
              </a>
            }

            @if (!isLast) {
              <span class="ec-breadcrumbs-sep" aria-hidden="true">/</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-breadcrumbs-list {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
        margin: 0;
        padding: 0;
        list-style: none;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
      }

      .ec-breadcrumbs-item {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
      }

      .ec-breadcrumbs-link {
        color: var(--ec-text-secondary, #575551);
        text-decoration: none;
        font-weight: 500;
        transition: color var(--ec-duration-fast, 150ms) var(--ec-ease-out, ease);
      }

      .ec-breadcrumbs-link:hover {
        color: var(--ec-text-primary, #161615);
        text-decoration: underline;
      }

      .ec-breadcrumbs-current {
        color: var(--ec-text-primary, #161615);
        font-weight: 600;
      }

      .ec-breadcrumbs-sep {
        color: var(--ec-text-muted, #66635d);
      }
    `,
  ],
})
export class EcBreadcrumbsComponent {
  readonly items = input.required<readonly EcBreadcrumbItem[]>();
  readonly ariaLabel = input<string>('Breadcrumb');
  readonly preventDefaultNavigation = input<boolean>(false);

  readonly itemClick = output<EcBreadcrumbItem>();

  protected handleSelect(event: MouseEvent, item: EcBreadcrumbItem): void {
    if (this.preventDefaultNavigation()) {
      event.preventDefault();
    }
    this.itemClick.emit(item);
  }
}
