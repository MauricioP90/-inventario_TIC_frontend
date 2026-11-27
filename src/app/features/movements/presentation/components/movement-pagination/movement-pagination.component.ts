import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-movement-pagination',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (totalItems > 0) {
      <div class="px-5 py-3.5 bg-slate-50/70 border border-t-0 border-slate-200/80 rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 font-medium select-none">
        <div>
          Mostrando <span class="font-bold text-slate-700">{{ startIndex }}</span> a
          <span class="font-bold text-slate-700">{{ endIndex }}</span> de
          <span class="font-bold text-slate-700">{{ totalItems }}</span> movimientos
        </div>

        <div class="flex items-center gap-4">
          <div class="flex items-center gap-1.5">
            <span>Por página:</span>
            <select
              [ngModel]="pageSize"
              (ngModelChange)="pageSizeChange.emit(+$event)"
              class="bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-semibold">
              <option [value]="10">10</option>
              <option [value]="25">25</option>
              <option [value]="50">50</option>
              <option [value]="100">100</option>
            </select>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="prevPage.emit()"
              [disabled]="currentPage <= 1"
              class="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold cursor-pointer">
              ‹
            </button>
            <span class="text-slate-700 font-bold px-1.5">Pág. {{ currentPage }} de {{ totalPages }}</span>
            <button
              type="button"
              (click)="nextPage.emit()"
              [disabled]="currentPage >= totalPages"
              class="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold cursor-pointer">
              ›
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class MovementPaginationComponent {
  @Input() startIndex = 0;
  @Input() endIndex = 0;
  @Input() totalItems = 0;
  @Input() pageSize = 15;
  @Input() currentPage = 1;
  @Input() totalPages = 1;

  @Output() pageSizeChange = new EventEmitter<number>();
  @Output() prevPage = new EventEmitter<void>();
  @Output() nextPage = new EventEmitter<void>();
}
