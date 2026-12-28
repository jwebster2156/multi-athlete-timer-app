import { Component, ElementRef, EventEmitter, Input, Output } from '@angular/core';
import {
  AthleteSortField,
  SORT_FIELD_LABELS,
  SortRule
} from '../../utils/athlete-filter-sort';

@Component({
  selector: 'app-sort-panel',
  template: `
    <div class="card p-2 mb-2 bg-dark border-secondary shadow-sm">
      <div class="d-flex flex-column gap-1 mb-2 sort-rules-list">
        @for (rule of sortRules; track rule.field; let i = $index) {
          <div class="sort-rule-row d-flex justify-content-between align-items-center bg-secondary bg-opacity-10 rounded px-2 py-1"
               [class.border]="draggingIndex === i"
               [class.border-info]="draggingIndex === i"
               [class.opacity-75]="draggingIndex === i">
            <div class="d-flex align-items-center gap-2">
              <span class="drag-handle text-white-50 px-1"
                    title="Drag to reorder"
                    (pointerdown)="onDragStart($event, i)"
                    (pointermove)="onDragMove($event)"
                    (pointerup)="onDragEnd()"
                    (pointercancel)="onDragEnd()">
                ⋮⋮
              </span>
              <span class="small text-light">
                <span class="text-white-50 me-1">{{ i + 1 }}.</span>
                {{ sortFieldLabels[rule.field] }}
              </span>
            </div>
            <div class="d-flex gap-1">
              <button type="button"
                      (click)="toggleDirection(i)"
                      class="btn btn-sm btn-outline-secondary py-0 px-2 text-light"
                      [attr.aria-label]="'Toggle direction for ' + sortFieldLabels[rule.field]">
                {{ rule.direction === 'asc' ? '↑' : '↓' }}
              </button>
              <button type="button"
                      (click)="removeRule(i)"
                      [disabled]="sortRules.length <= 1"
                      class="btn btn-sm btn-outline-danger py-0 px-2"
                      [attr.aria-label]="'Remove ' + sortFieldLabels[rule.field]">
                ×
              </button>
            </div>
          </div>
        }
      </div>

      @if (availableFields.length > 0) {
        <div class="d-flex flex-wrap gap-1">
          @for (field of availableFields; track field) {
            <button type="button"
                    (click)="addRule(field)"
                    class="btn btn-sm btn-outline-info py-0 px-2">
              + {{ sortFieldLabels[field] }}
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .drag-handle {
      cursor: grab;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      font-size: 1rem;
      line-height: 1;
      letter-spacing: -1px;
    }

    .drag-handle:active {
      cursor: grabbing;
    }

    .sort-rule-row {
      transition: background-color 0.1s ease;
    }
  `]
})
export class SortPanel {
  @Input() sortRules: SortRule[] = [];
  @Input() allFields: AthleteSortField[] = [];
  @Output() sortRulesChange = new EventEmitter<SortRule[]>();

  readonly sortFieldLabels = SORT_FIELD_LABELS;
  draggingIndex: number | null = null;

  constructor(private hostRef: ElementRef<HTMLElement>) {}

  get availableFields(): AthleteSortField[] {
    const used = new Set(this.sortRules.map(r => r.field));
    return this.allFields.filter(f => !used.has(f));
  }

  addRule(field: AthleteSortField): void {
    if (!this.sortRules.some(r => r.field === field)) {
      this.sortRulesChange.emit([...this.sortRules, { field, direction: 'asc' }]);
    }
  }

  toggleDirection(index: number): void {
    const updated = this.sortRules.map((rule, i) =>
      i === index
        ? { ...rule, direction: (rule.direction === 'asc' ? 'desc' : 'asc') as 'asc' | 'desc' }
        : rule
    );
    this.sortRulesChange.emit(updated);
  }

  removeRule(index: number): void {
    if (this.sortRules.length <= 1) {
      return;
    }
    this.sortRulesChange.emit(this.sortRules.filter((_, i) => i !== index));
  }

  onDragStart(event: PointerEvent, index: number): void {
    if (this.sortRules.length <= 1) {
      return;
    }
    event.preventDefault();
    this.draggingIndex = index;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  onDragMove(event: PointerEvent): void {
    if (this.draggingIndex === null) {
      return;
    }

    const rows = Array.from(
      this.hostRef.nativeElement.querySelectorAll('.sort-rule-row')
    ) as HTMLElement[];

    let targetIndex = this.draggingIndex;
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
        targetIndex = i;
        break;
      }
      if (i === 0 && event.clientY < midpoint) {
        targetIndex = 0;
        break;
      }
      if (i === rows.length - 1 && event.clientY > midpoint) {
        targetIndex = rows.length - 1;
      }
    }

    if (targetIndex !== this.draggingIndex) {
      const reordered = [...this.sortRules];
      const [moved] = reordered.splice(this.draggingIndex, 1);
      reordered.splice(targetIndex, 0, moved);
      this.draggingIndex = targetIndex;
      this.sortRulesChange.emit(reordered);
    }
  }

  onDragEnd(): void {
    this.draggingIndex = null;
  }
}
