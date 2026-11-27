import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '../../../../locations/domain/models/location.model';
import { MOVEMENT_TYPE_LABELS } from '../../../domain/models/movement.model';
import { DateRangePreset, MovementTabMode, MovementViewMode } from '../../helpers/movement-ui.helpers';

export type { DateRangePreset, MovementTabMode, MovementViewMode } from '../../helpers/movement-ui.helpers';

@Component({
  selector: 'app-movement-filter-bar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-4">
      <!-- Fila 1: Tabs con Contadores + KPIs Rápidos + Selector de Vista -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <!-- Pestañas -->
        <div class="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            (click)="tabChange.emit('PENDING')"
            [class]="activeTab === 'PENDING'
              ? 'bg-white shadow-xs text-indigo-700 px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 cursor-pointer'
              : 'text-slate-500 hover:text-slate-800 px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 cursor-pointer'"
            id="tab-movements-pending">
            <span class="w-2 h-2 rounded-full bg-amber-400"></span>
            <span>En Curso</span>
            <span class="px-2 py-0.5 text-[11px] rounded-full font-black"
                  [ngClass]="activeTab === 'PENDING' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'">
              {{ pendingCount }}
            </span>
          </button>

          <button
            type="button"
            (click)="tabChange.emit('HISTORY')"
            [class]="activeTab === 'HISTORY'
              ? 'bg-white shadow-xs text-indigo-700 px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 cursor-pointer'
              : 'text-slate-500 hover:text-slate-800 px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 cursor-pointer'"
            id="tab-movements-history">
            <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Histórico</span>
            <span class="px-2 py-0.5 text-[11px] rounded-full font-black"
                  [ngClass]="activeTab === 'HISTORY' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'">
              {{ historyCount }}
            </span>
          </button>
        </div>

        <!-- Accesos Rápidos (Pills Interactivos) + Switch Tabla/Tarjetas -->
        <div class="flex flex-wrap items-center gap-2">
          @if (pendingHurtoCount > 0) {
            <button
              type="button"
              (click)="quickFilterHurtoPending.emit()"
              class="px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer"
              [ngClass]="selectedType === 'HURTO_PERDIDA' && activeTab === 'PENDING'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'">
              <span>🛡️</span>
              <span>Hurtos por aprobar ({{ pendingHurtoCount }})</span>
            </button>
          }

          @if (missingSupportCount > 0) {
            <button
              type="button"
              (click)="toggleMissingSupport.emit()"
              class="px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer"
              [ngClass]="onlyMissingSupport
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'">
              <span>⚠️</span>
              <span>Sin soporte ({{ missingSupportCount }})</span>
            </button>
          }

          <!-- Selector de Vista -->
          <div class="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/70 ml-auto">
            <button
              type="button"
              (click)="viewModeChange.emit('TABLE')"
              title="Vista Tabla Compacta (Recomendada para alto volumen)"
              class="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              [ngClass]="viewMode === 'TABLE' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-700'">
              <span>☰</span>
              <span class="hidden sm:inline">Tabla</span>
            </button>
            <button
              type="button"
              (click)="viewModeChange.emit('CARDS')"
              title="Vista Tarjetas"
              class="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              [ngClass]="viewMode === 'CARDS' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-700'">
              <span>⊞</span>
              <span class="hidden sm:inline">Tarjetas</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Fila 2: Filtros Facetados -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <!-- Búsqueda Libre -->
        <div class="relative lg:col-span-4">
          <input
            type="text"
            [ngModel]="searchQuery"
            (ngModelChange)="searchQueryChange.emit($event)"
            placeholder="Buscar placa, sede, responsable..."
            class="w-full pl-9 pr-8 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-xs font-medium transition-all">
          <svg class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          @if (searchQuery) {
            <button
              type="button"
              (click)="searchQueryChange.emit('')"
              class="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer text-xs font-bold">
              ✕
            </button>
          }
        </div>

        <!-- Filtro por Tipo -->
        <div class="lg:col-span-3">
          <select
            [ngModel]="selectedType"
            (ngModelChange)="typeChange.emit($event)"
            class="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20">
            <option value="">Todos los tipos</option>
            @for (entry of movementTypeOptions; track entry[0]) {
              <option [value]="entry[0]">{{ entry[1] }}</option>
            }
          </select>
        </div>

        <!-- Filtro por Estado Específico -->
        <div class="lg:col-span-2">
          <select
            [ngModel]="selectedStatus"
            (ngModelChange)="statusChange.emit($event)"
            class="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20">
            <option value="">Todos los estados</option>
            @if (activeTab === 'PENDING') {
              <option value="PENDING">Pendiente</option>
              <option value="EN_TRANSIT">En Tránsito</option>
            } @else {
              <option value="RECEIVED">Recibido</option>
              <option value="CANCELLED">Anulado</option>
            }
          </select>
        </div>

        <!-- Filtro por Sede (Origen o Destino) -->
        <div class="lg:col-span-2">
          <select
            [ngModel]="selectedLocationId"
            (ngModelChange)="locationChange.emit($event)"
            class="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20">
            <option value="">Todas las sedes</option>
            @for (loc of locations; track loc.id) {
              <option [value]="loc.id">{{ loc.nombre }}</option>
            }
          </select>
        </div>

        <!-- Filtro por Rango de Fechas -->
        <div class="lg:col-span-1">
          <select
            [ngModel]="dateRange"
            (ngModelChange)="dateRangeChange.emit($event)"
            title="Rango de fechas"
            class="w-full px-2.5 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20">
            <option value="ALL">Todo</option>
            <option value="TODAY">Hoy</option>
            <option value="7D">7 días</option>
            <option value="30D">30 días</option>
          </select>
        </div>
      </div>

      <!-- Indicador de filtros activos -->
      @if (hasActiveFilters) {
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <span class="text-slate-500 font-medium">
            Mostrando <strong class="text-slate-800">{{ filteredCount }}</strong> resultado(s) con los filtros aplicados
          </span>
          <button
            type="button"
            (click)="clearFilters.emit()"
            class="text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer">
            Limpiar filtros
          </button>
        </div>
      }
    </div>
  `
})
export class MovementFilterBarComponent {
  @Input() activeTab: MovementTabMode = 'PENDING';
  @Input() viewMode: MovementViewMode = 'TABLE';
  @Input() searchQuery = '';
  @Input() selectedType = '';
  @Input() selectedStatus = '';
  @Input() selectedLocationId = '';
  @Input() dateRange: DateRangePreset = 'ALL';
  @Input() onlyMissingSupport = false;
  @Input() locations: Location[] = [];
  @Input() pendingCount = 0;
  @Input() historyCount = 0;
  @Input() filteredCount = 0;
  @Input() pendingHurtoCount = 0;
  @Input() missingSupportCount = 0;

  @Output() tabChange = new EventEmitter<MovementTabMode>();
  @Output() viewModeChange = new EventEmitter<MovementViewMode>();
  @Output() searchQueryChange = new EventEmitter<string>();
  @Output() typeChange = new EventEmitter<string>();
  @Output() statusChange = new EventEmitter<string>();
  @Output() locationChange = new EventEmitter<string>();
  @Output() dateRangeChange = new EventEmitter<DateRangePreset>();
  @Output() quickFilterHurtoPending = new EventEmitter<void>();
  @Output() toggleMissingSupport = new EventEmitter<void>();
  @Output() clearFilters = new EventEmitter<void>();

  readonly movementTypeOptions = Object.entries(MOVEMENT_TYPE_LABELS);

  get hasActiveFilters(): boolean {
    return Boolean(
      this.searchQuery.trim() ||
      this.selectedType ||
      this.selectedStatus ||
      this.selectedLocationId ||
      this.dateRange !== 'ALL' ||
      this.onlyMissingSupport
    );
  }
}
