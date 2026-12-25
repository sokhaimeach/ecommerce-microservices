import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  input,
  output,
} from '@angular/core';
import { EcEmptyStateComponent } from '../empty-state/empty-state.component';
import { EcSkeletonComponent } from '../skeleton/skeleton.component';

export interface EcTableColumn {
  readonly key: string;
  readonly label: string;
  readonly sortable?: boolean;
  readonly align?: 'left' | 'right' | 'center';
  readonly width?: string;
}

export interface EcSortState {
  readonly key: string;
  readonly direction: 'asc' | 'desc';
}

export interface EcTableCellContext<T = Record<string, unknown>> {
  readonly $implicit: T;
  readonly row: T;
  readonly column: EcTableColumn;
  readonly index: number;
}

@Component({
  selector: 'ec-data-table',
  standalone: true,
  imports: [NgTemplateOutlet, EcEmptyStateComponent, EcSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ec-table-container"
      [class.ec-table-container--attached]="attachedToolbar()"
      tabindex="0"
      role="region"
      [attr.aria-label]="caption()"
    >
      <table
        class="ec-table"
        [class.ec-table--compact]="density() === 'compact'"
      >
        <caption class="ec-sr-only">{{ caption() }}</caption>

        <thead class="ec-table-head">
          <tr>
            @if (selectable()) {
              <th scope="col" class="ec-table-th ec-table-th--check">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  [checked]="allSelected()"
                  [indeterminate]="someSelected()"
                  [disabled]="loading() || rows().length === 0"
                  (change)="toggleAll($event)"
                />
              </th>
            }

            @for (col of columns(); track col.key) {
              <th
                scope="col"
                class="ec-table-th"
                [style.width]="col.width || null"
                [class.ec-align-right]="col.align === 'right'"
                [class.ec-align-center]="col.align === 'center'"
                [attr.aria-sort]="getAriaSort(col)"
              >
                @if (col.sortable) {
                  <button
                    type="button"
                    class="ec-sort-btn"
                    (click)="toggleSort(col)"
                  >
                    <span>{{ col.label }}</span>
                    <span class="ec-sort-indicator" aria-hidden="true">
                      @if (sort()?.key === col.key) {
                        {{ sort()?.direction === 'asc' ? '↑' : '↓' }}
                      } @else {
                        ↕
                      }
                    </span>
                  </button>
                } @else {
                  <span>{{ col.label }}</span>
                }
              </th>
            }

            @if (actionsTemplate()) {
              <th scope="col" class="ec-table-th ec-table-th--actions ec-align-right">
                Actions
              </th>
            }
          </tr>
        </thead>

        <tbody class="ec-table-body">
          @if (loading()) {
            @for (idx of skeletonRowIndices(); track idx) {
              <tr class="ec-table-row">
                <td [attr.colspan]="totalColumnCount()" class="ec-table-td">
                  <ec-skeleton variant="table-row" />
                </td>
              </tr>
            }
          } @else if (rows().length === 0) {
            <tr>
              <td [attr.colspan]="totalColumnCount()" class="ec-table-empty-cell">
                <ec-empty-state
                  [title]="emptyTitle()"
                  [description]="emptyDescription()"
                  [compact]="true"
                >
                  <div ecEmptyAction>
                    <ng-content select="[ecTableEmptyAction]" />
                  </div>
                </ec-empty-state>
              </td>
            </tr>
          } @else {
            @for (row of rows(); track getRowKey(row, $index); let i = $index) {
              <tr
                class="ec-table-row"
                [class.ec-table-row--selected]="isRowSelected(row, i)"
                (click)="rowClick.emit(row)"
              >
                @if (selectable()) {
                  <td
                    class="ec-table-td ec-table-td--check"
                    (click)="$event.stopPropagation()"
                  >
                    <input
                      type="checkbox"
                      [attr.aria-label]="'Select row ' + (i + 1)"
                      [checked]="isRowSelected(row, i)"
                      (change)="toggleRow(row, i, $event)"
                    />
                  </td>
                }

                @for (col of columns(); track col.key) {
                  <td
                    class="ec-table-td"
                    [class.ec-align-right]="col.align === 'right'"
                    [class.ec-align-center]="col.align === 'center'"
                  >
                    @if (cellTemplates()[col.key]; as tpl) {
                      <ng-container
                        [ngTemplateOutlet]="tpl"
                        [ngTemplateOutletContext]="{
                          $implicit: row,
                          row: row,
                          column: col,
                          index: i
                        }"
                      />
                    } @else {
                      {{ readCellValue(row, col.key) }}
                    }
                  </td>
                }

                @if (actionsTemplate(); as actionsTpl) {
                  <td
                    class="ec-table-td ec-table-td--actions ec-align-right"
                    (click)="$event.stopPropagation()"
                  >
                    <ng-container
                      [ngTemplateOutlet]="actionsTpl"
                      [ngTemplateOutletContext]="{ $implicit: row, row: row, index: i }"
                    />
                  </td>
                }
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .ec-table-container {
        width: 100%;
        overflow-x: auto;
        border: 1px solid var(--ec-border-subtle, #e5e0d8);
        border-radius: var(--ec-radius-md, 10px);
        background-color: var(--ec-bg-surface, #ffffff);
      }

      .ec-table-container--attached {
        border-top-left-radius: 0;
        border-top-right-radius: 0;
      }

      .ec-table {
        width: 100%;
        border-collapse: collapse;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-body, 0.875rem);
        color: var(--ec-text-primary, #161615);
      }

      .ec-table-head {
        position: sticky;
        top: 0;
        z-index: 2;
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-table-th {
        padding: 0.75rem 1rem;
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
        text-align: left;
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 600;
        letter-spacing: 0.02em;
        color: var(--ec-text-secondary, #575551);
        white-space: nowrap;
      }

      .ec-table-td {
        padding: 0.875rem 1rem;
        border-bottom: 1px solid var(--ec-border-subtle, #e5e0d8);
        vertical-align: middle;
      }

      .ec-table--compact .ec-table-th {
        padding: 0.5rem 0.75rem;
      }

      .ec-table--compact .ec-table-td {
        padding: 0.625rem 0.75rem;
      }

      .ec-table-body tr:last-child .ec-table-td {
        border-bottom: 0;
      }

      .ec-table-row:hover {
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-table-row--selected {
        background-color: var(--ec-accent-soft, #f7ece8);
      }

      .ec-table-th--check,
      .ec-table-td--check {
        width: 2.5rem;
        text-align: center;
      }

      .ec-table-th--actions,
      .ec-table-td--actions {
        position: sticky;
        right: 0;
        background-color: inherit;
        white-space: nowrap;
      }

      .ec-table-head .ec-table-th--actions {
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-table-body .ec-table-td--actions {
        background-color: var(--ec-bg-surface, #ffffff);
      }

      .ec-table-row:hover .ec-table-td--actions {
        background-color: var(--ec-bg-subtle, #f2efe9);
      }

      .ec-align-right {
        text-align: right;
      }

      .ec-align-center {
        text-align: center;
      }

      .ec-sort-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
      }

      .ec-sort-btn:hover {
        color: var(--ec-text-primary, #161615);
      }

      .ec-sort-indicator {
        font-size: 0.75rem;
      }

      .ec-table-empty-cell {
        padding: 1.5rem;
      }
    `,
  ],
})
export class EcDataTableComponent<T = Record<string, unknown>> {
  readonly columns = input.required<readonly EcTableColumn[]>();
  readonly rows = input.required<readonly T[]>();
  readonly caption = input<string>('Data table');
  readonly rowKey = input<string>('id');
  readonly density = input<'compact' | 'comfortable'>('comfortable');
  readonly loading = input<boolean>(false);
  readonly skeletonRows = input<number>(5);
  readonly selectable = input<boolean>(false);
  readonly selectedKeys = input<readonly string[]>([]);
  readonly sort = input<EcSortState | null>(null);
  readonly attachedToolbar = input<boolean>(false);
  readonly emptyTitle = input<string>('No records found');
  readonly emptyDescription = input<string>('Adjust your search or filters to see matching results.');
  readonly cellTemplates = input<Readonly<Record<string, TemplateRef<EcTableCellContext<T>>>>>({});
  readonly actionsTemplate = input<TemplateRef<{ $implicit: T; row: T; index: number }> | null>(
    null,
  );

  readonly sortChange = output<EcSortState>();
  readonly selectionChange = output<readonly string[]>();
  readonly rowClick = output<T>();

  protected readonly skeletonRowIndices = computed(() =>
    Array.from({ length: Math.max(1, this.skeletonRows()) }, (_, index) => index),
  );

  protected readonly totalColumnCount = computed(
    () =>
      this.columns().length +
      (this.selectable() ? 1 : 0) +
      (this.actionsTemplate() ? 1 : 0),
  );

  protected readonly allSelected = computed(() => {
    const data = this.rows();
    if (data.length === 0) {
      return false;
    }
    const selected = new Set(this.selectedKeys());
    return data.every((row, index) => selected.has(this.getRowKey(row, index)));
  });

  protected readonly someSelected = computed(() => {
    const data = this.rows();
    if (data.length === 0) {
      return false;
    }
    const selected = new Set(this.selectedKeys());
    const count = data.filter((row, index) => selected.has(this.getRowKey(row, index))).length;
    return count > 0 && count < data.length;
  });

  protected getRowKey(row: T, index: number): string {
    const record = row as Record<string, unknown>;
    const raw = record[this.rowKey()];
    return raw !== undefined && raw !== null ? String(raw) : String(index);
  }

  protected isRowSelected(row: T, index: number): boolean {
    return this.selectedKeys().includes(this.getRowKey(row, index));
  }

  protected readCellValue(row: T, key: string): string {
    const record = row as Record<string, unknown>;
    const value = record[key];
    return value === undefined || value === null ? '' : String(value);
  }

  protected getAriaSort(col: EcTableColumn): 'ascending' | 'descending' | 'none' | null {
    if (!col.sortable) {
      return null;
    }
    const active = this.sort();
    if (!active || active.key !== col.key) {
      return 'none';
    }
    return active.direction === 'asc' ? 'ascending' : 'descending';
  }

  protected toggleSort(col: EcTableColumn): void {
    const active = this.sort();
    const nextDirection: 'asc' | 'desc' =
      active && active.key === col.key && active.direction === 'asc' ? 'desc' : 'asc';
    this.sortChange.emit({ key: col.key, direction: nextDirection });
  }

  protected toggleAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (!checked) {
      this.selectionChange.emit([]);
      return;
    }
    const allKeys = this.rows().map((row, index) => this.getRowKey(row, index));
    this.selectionChange.emit(allKeys);
  }

  protected toggleRow(row: T, index: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const key = this.getRowKey(row, index);
    const current = new Set(this.selectedKeys());
    if (checked) {
      current.add(key);
    } else {
      current.delete(key);
    }
    this.selectionChange.emit(Array.from(current));
  }
}
