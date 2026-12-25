import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ec-table-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ec-table-toolbar">
      <div class="ec-table-toolbar-group ec-table-toolbar-start">
        <ng-content select="[ecToolbarStart]" />
        <ng-content />
      </div>
      <div class="ec-table-toolbar-group ec-table-toolbar-end">
        <ng-content select="[ecToolbarEnd]" />
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-table-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.75rem 1rem;
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        border-bottom: 0;
        border-top-left-radius: var(--ec-radius-md, 10px);
        border-top-right-radius: var(--ec-radius-md, 10px);
        background-color: var(--ec-bg-surface, #ffffff);
      }

      .ec-table-toolbar-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }

      .ec-table-toolbar-end:empty {
        display: none;
      }
    `,
  ],
})
export class EcTableToolbarComponent {}
