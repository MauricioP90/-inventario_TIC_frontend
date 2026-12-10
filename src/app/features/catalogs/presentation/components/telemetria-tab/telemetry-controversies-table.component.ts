import {
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ActivoTelemetryLog,
  ControversyResolutionType
} from '../../../../inventory/domain/models/telemetry.model';
import { CONTROVERSY_RESOLUTION_LABELS } from './resolve-controversy-modal.component';

@Component({
  selector: 'app-telemetry-controversies-table',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between px-6 py-4 border-b border-slate-100 gap-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-base">
            🚨
          </div>
          <div>
            <h4 class="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span>Bandeja de Controversias de Ubicación Detectadas</span>
              <span class="px-2 py-0.5 text-[11px] rounded-full bg-rose-100 text-rose-700 font-black">
                {{ openControversiesCount() }} abiertas
              </span>
            </h4>
            <p class="text-xs text-slate-400">
              Equipos que reportaron encendido fuera del radio de geocerca ({{ toleranceKm }} km) sin orden de traslado ni mantenimiento activo
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/70">
            <button
              type="button"
              (click)="onTabChange('PENDIENTE')"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              [ngClass]="controversyTab() === 'PENDIENTE' ? 'bg-white text-rose-700 shadow-2xs' : 'text-slate-500 hover:text-slate-700'"
              id="tab-controversies-pending">
              <span>⏳ Pendientes ({{ openControversiesCount() }})</span>
            </button>
            <button
              type="button"
              (click)="onTabChange('HISTORIAL')"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              [ngClass]="controversyTab() === 'HISTORIAL' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-500 hover:text-slate-700'"
              id="tab-controversies-history">
              <span>✅ Resueltas ({{ resolvedControversiesCount() }})</span>
            </button>
          </div>

          <input
            type="text"
            [ngModel]="controversySearchTerm()"
            (ngModelChange)="onSearchChange($event)"
            placeholder="Filtrar placa o sede..."
            class="px-3 py-1.5 text-xs bg-slate-50 focus:bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 w-44 sm:w-48"
          />
          <button
            type="button"
            (click)="refresh.emit()"
            class="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer whitespace-nowrap">
            ↻ Actualizar
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="text-xs text-slate-500 uppercase bg-slate-50/80 border-b border-slate-100">
            <tr>
              <th class="px-5 py-3 font-semibold">Placa</th>
              <th class="px-5 py-3 font-semibold">Sede Oficial (Inventario)</th>
              <th class="px-5 py-3 font-semibold">Ubicación Detectada</th>
              <th class="px-5 py-3 font-semibold text-center">Desviación</th>
              <th class="px-5 py-3 font-semibold text-center">{{ controversyTab() === 'PENDIENTE' ? 'Alerta Correo' : 'Resolución / Auditoría' }}</th>
              <th class="px-5 py-3 font-semibold">Fecha / Hora</th>
              <th class="px-5 py-3 font-semibold text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @if (paginatedControversies().length === 0) {
              <tr>
                <td colspan="7" class="px-6 py-10 text-center text-slate-400 text-xs">
                  @if (controversySearchTerm()) {
                    No se encontraron controversias que coincidan con "{{ controversySearchTerm() }}".
                  } @else if (controversyTab() === 'PENDIENTE') {
                    ✅ No existen controversias pendientes por gestionar. Todos los equipos monitoreados están conformes o resueltos.
                  } @else {
                    No hay controversias cerradas o resueltas en el histórico reciente.
                  }
                </td>
              </tr>
            } @else {
              @for (item of paginatedControversies(); track item.id) {
                <tr class="hover:bg-rose-50/30 transition-colors">
                  <td class="px-5 py-3.5 font-mono font-bold text-xs text-slate-800 whitespace-nowrap">
                    {{ item.placa }}
                  </td>
                  <td class="px-5 py-3.5 text-xs text-slate-600 font-medium">
                    📍 {{ item.expectedLocationName || 'Sin sede' }}
                  </td>
                  <td class="px-5 py-3.5 text-xs text-rose-700 font-bold">
                    📡 {{ item.detectedLocationName || item.reportedCoords }}
                    @if ((item.precisionMetros !== null && item.precisionMetros !== undefined) || (item.bateriaNivel !== null && item.bateriaNivel !== undefined) || item.redTipo) {
                      <div class="flex flex-wrap items-center gap-1 mt-1 font-normal">
                        @if (item.precisionMetros !== null && item.precisionMetros !== undefined) {
                          <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            🎯 ±{{ item.precisionMetros }}m{{ item.gpsProveedor ? ' (' + item.gpsProveedor + ')' : '' }}
                          </span>
                        }
                        @if (item.bateriaNivel !== null && item.bateriaNivel !== undefined) {
                          <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            🔋 {{ item.bateriaNivel }}%{{ item.bateriaCargando ? '⚡' : '' }}
                          </span>
                        }
                        @if (item.redTipo) {
                          <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            📶 {{ item.redTipo }}
                          </span>
                        }
                      </div>
                    }
                  </td>
                  <td class="px-5 py-3.5 text-center whitespace-nowrap">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                      {{ item.distanceKm }} km
                    </span>
                  </td>
                  <td class="px-5 py-3.5 text-center">
                    @if (controversyTab() === 'PENDIENTE') {
                      @if (item.alertSent) {
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          📧 Enviada
                        </span>
                      } @else {
                        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500" title="Omitida por ventana anti-spam o alertas pausadas">
                          ⏳ Cooldown
                        </span>
                      }
                    } @else {
                      <div class="text-left max-w-[240px] mx-auto space-y-0.5">
                        <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full"
                              [ngClass]="item.resolutionStatus === 'DESCARTADA' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-800'">
                          {{ getResolutionLabel(item.resolutionType) }}
                        </span>
                        @if (item.resolutionNotes) {
                          <p class="text-[11px] text-slate-600 italic truncate" [title]="item.resolutionNotes">{{ item.resolutionNotes }}</p>
                        }
                        <p class="text-[10px] text-slate-400">
                          Por: {{ item.resolvedBy || 'Admin' }} · {{ item.resolvedAt | date:'dd/MM/yyyy HH:mm' }}
                        </p>
                      </div>
                    }
                  </td>
                  <td class="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                    {{ item.reportedAt | date:'dd/MM/yyyy HH:mm' }}
                  </td>
                  <td class="px-5 py-3.5 text-right whitespace-nowrap">
                    <div class="flex items-center justify-end gap-1.5">
                      @if (controversyTab() === 'PENDIENTE') {
                        <button
                          type="button"
                          (click)="resolve.emit(item)"
                          class="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg transition-all cursor-pointer shadow-2xs">
                          ✓ Resolver
                        </button>
                        <button
                          type="button"
                          (click)="regularize.emit(item)"
                          title="Ir a Movimientos para regularizar traslado de este equipo"
                          class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold rounded-lg transition-all cursor-pointer">
                          🚚
                        </button>
                      }
                      <a
                        [href]="'https://www.google.com/maps?q=' + item.reportedCoords"
                        target="_blank"
                        title="Ver coordenada exacta en Google Maps"
                        class="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold">
                        🗺️
                      </a>
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      @if (filteredControversies().length > 0) {
        <div class="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 font-medium select-none">
          <div>
            Mostrando <span class="font-bold text-slate-700">{{ controversyStartIndex() }}</span> a
            <span class="font-bold text-slate-700">{{ controversyEndIndex() }}</span> de
            <span class="font-bold text-slate-700">{{ filteredControversies().length }}</span> controversias
          </div>
          <div class="flex items-center gap-4">
            <div class="flex items-center gap-1.5">
              <span>Filas por página:</span>
              <select
                [ngModel]="controversyPageSize()"
                (ngModelChange)="onPageSizeChange(+$event)"
                class="bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-semibold">
                <option [value]="5">5</option>
                <option [value]="10">10</option>
                <option [value]="25">25</option>
                <option [value]="50">50</option>
              </select>
            </div>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="controversyCurrentPage() <= 1"
                class="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold cursor-pointer">
                ‹
              </button>
              <span class="text-slate-700 font-bold px-1.5">Pág. {{ controversyCurrentPage() }} de {{ controversyTotalPages() }}</span>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="controversyCurrentPage() >= controversyTotalPages()"
                class="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold cursor-pointer">
                ›
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class TelemetryControversiesTableComponent {
  private readonly itemsSignal = signal<ActivoTelemetryLog[]>([]);

  @Input() toleranceKm = 1.5;
  @Input() set controversies(value: ActivoTelemetryLog[]) {
    this.itemsSignal.set(value || []);
  }

  @Output() refresh = new EventEmitter<void>();
  @Output() resolve = new EventEmitter<ActivoTelemetryLog>();
  @Output() regularize = new EventEmitter<ActivoTelemetryLog>();

  controversyTab = signal<'PENDIENTE' | 'HISTORIAL'>('PENDIENTE');
  controversySearchTerm = signal('');
  controversyPageSize = signal(10);
  controversyCurrentPage = signal(1);

  openControversiesCount = computed(() =>
    this.itemsSignal().filter(c => !c.resolutionStatus || c.resolutionStatus === 'PENDIENTE').length
  );

  resolvedControversiesCount = computed(() =>
    this.itemsSignal().filter(c => c.resolutionStatus === 'RESUELTA' || c.resolutionStatus === 'DESCARTADA').length
  );

  filteredControversies = computed(() => {
    const tab = this.controversyTab();
    const term = this.controversySearchTerm().toLowerCase().trim();
    const list = this.itemsSignal().filter(item => {
      const isClosed = item.resolutionStatus === 'RESUELTA' || item.resolutionStatus === 'DESCARTADA';
      return tab === 'PENDIENTE' ? !isClosed : isClosed;
    });
    if (!term) return list;
    return list.filter(item =>
      (item.placa || '').toLowerCase().includes(term) ||
      (item.expectedLocationName || '').toLowerCase().includes(term) ||
      (item.detectedLocationName || '').toLowerCase().includes(term) ||
      (item.reportedCoords || '').toLowerCase().includes(term)
    );
  });

  controversyTotalPages = computed(() =>
    Math.max(Math.ceil(this.filteredControversies().length / this.controversyPageSize()), 1)
  );

  controversyStartIndex = computed(() => {
    if (this.filteredControversies().length === 0) return 0;
    return (this.controversyCurrentPage() - 1) * this.controversyPageSize() + 1;
  });

  controversyEndIndex = computed(() =>
    Math.min(this.controversyCurrentPage() * this.controversyPageSize(), this.filteredControversies().length)
  );

  paginatedControversies = computed(() => {
    const safePage = Math.min(this.controversyCurrentPage(), this.controversyTotalPages());
    const start = (safePage - 1) * this.controversyPageSize();
    return this.filteredControversies().slice(start, start + this.controversyPageSize());
  });

  onSearchChange(term: string): void {
    this.controversySearchTerm.set(term);
    this.controversyCurrentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.controversyPageSize.set(size);
    this.controversyCurrentPage.set(1);
  }

  prevPage(): void {
    if (this.controversyCurrentPage() > 1) {
      this.controversyCurrentPage.update(p => p - 1);
    }
  }

  nextPage(): void {
    if (this.controversyCurrentPage() < this.controversyTotalPages()) {
      this.controversyCurrentPage.update(p => p + 1);
    }
  }

  onTabChange(tab: 'PENDIENTE' | 'HISTORIAL'): void {
    this.controversyTab.set(tab);
    this.controversyCurrentPage.set(1);
  }

  getResolutionLabel(type?: ControversyResolutionType | null): string {
    if (!type) return 'Resuelta';
    return CONTROVERSY_RESOLUTION_LABELS[type] || type;
  }
}
