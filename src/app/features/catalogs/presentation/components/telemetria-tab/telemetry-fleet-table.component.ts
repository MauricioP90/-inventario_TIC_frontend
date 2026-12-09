import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Activo, EstadoActivo } from '../../../../inventory/domain/models/activo.model';
import { GetAllActivosUseCase } from '../../../../inventory/application/use-cases/get-all-activos.use-case';
import {
  ActivoTelemetryLog,
  TelemetryDeviceToken
} from '../../../../inventory/domain/models/telemetry.model';
import {
  GetFleetDeviceTokensUseCase,
  RevokeDeviceTokenUseCase
} from '../../../../inventory/application/use-cases/telemetry.use-cases';
import { TipoActivo } from '../../../domain/models/tipo-activo.model';
import { Location } from '../../../../locations/domain/models/location.model';
import { GetAllLocationsUseCase } from '../../../../locations/application/use-cases/get-all-locations.use-case';
import { RoleService } from '../../../../../core/auth/services/role.service';
import {
  TelemetryEnrollModalComponent,
  TelemetryEnrollTarget
} from '../../../../../shared/components/telemetry-enroll-modal/telemetry-enroll-modal.component';

export type FleetTokenFilter = 'ALL' | 'UNENROLLED' | 'ACTIVE' | 'REVOKED';

interface FleetRow {
  activo: Activo;
  tipoNombre: string;
  sedeNombre: string;
  tokenStatus: 'UNENROLLED' | 'ACTIVE' | 'REVOKED';
  latestToken: TelemetryDeviceToken | null;
  latestLog: ActivoTelemetryLog | null;
}

@Component({
  selector: 'app-telemetry-fleet-table',
  standalone: true,
  imports: [CommonModule, FormsModule, TelemetryEnrollModalComponent],
  template: `
    <div class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg">
            📱
          </div>
          <div>
            <h4 class="text-sm font-bold text-slate-800">
              Flota Monitoreada y Enrolamiento Rápido (ADR-010)
            </h4>
            <p class="text-[11px] text-slate-500">
              Administra credenciales individuales <code class="font-mono">dtv1.</code> y genera códigos QR de un solo uso sin buscar equipo por equipo.
            </p>
          </div>
        </div>

        <!-- KPIs -->
        <div class="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Total elegibles: {{ fleetRows().length }}
          </span>
          <span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            🟢 Enrolados: {{ counts().active }}
          </span>
          <span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            🟡 Sin enrolar: {{ counts().unenrolled }}
          </span>
          @if (counts().revoked > 0) {
            <span class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
              ⛔ Revocados: {{ counts().revoked }}
            </span>
          }
          <button
            type="button"
            (click)="reloadFleet()"
            [disabled]="loading()"
            class="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white cursor-pointer transition-colors">
            🔄 Actualizar
          </button>
        </div>
      </div>

      <!-- Filtros -->
      <div class="px-6 py-3 bg-slate-50/70 border-b border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          type="text"
          [ngModel]="searchTerm()"
          (ngModelChange)="onSearchChange($event)"
          placeholder="Buscar placa, serial, marca o modelo..."
          class="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />

        <select
          [ngModel]="selectedTipoId()"
          (ngModelChange)="selectedTipoId.set($event); currentPage.set(1)"
          class="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30">
          <option value="">Todos los tipos con telemetría</option>
          @for (t of telemetryTipos(); track t.id) {
            <option [value]="t.id">{{ t.nombre }}</option>
          }
        </select>

        <select
          [ngModel]="selectedLocationId()"
          (ngModelChange)="selectedLocationId.set($event); currentPage.set(1)"
          class="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30">
          <option value="">Todas las sedes</option>
          @for (loc of locations(); track loc.id) {
            <option [value]="loc.id">{{ loc.nombre }}</option>
          }
        </select>

        <select
          [ngModel]="selectedTokenStatus()"
          (ngModelChange)="selectedTokenStatus.set($event); currentPage.set(1)"
          class="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30">
          <option value="ALL">Estado Token: Todos</option>
          <option value="UNENROLLED">🟡 Sin enrolar</option>
          <option value="ACTIVE">🟢 Token Activo (dtv1.)</option>
          <option value="REVOKED">⛔ Revocado</option>
        </select>
      </div>

      <!-- Tabla -->
      @if (loading()) {
        <div class="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <div class="animate-spin h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
          <span>Cargando flota elegible y credenciales M2M...</span>
        </div>
      } @else if (filteredRows().length === 0) {
        <div class="p-8 text-center text-xs text-slate-400 italic">
          No hay dispositivos que coincidan con los filtros seleccionados.
        </div>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th class="text-left px-5 py-3">Activo</th>
                <th class="text-left px-4 py-3">Tipo & Sede</th>
                <th class="text-left px-4 py-3">Estado Token M2M</th>
                <th class="text-left px-4 py-3">Último Latido GPS</th>
                <th class="text-right px-5 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (row of paginatedRows(); track row.activo.id) {
                <tr class="hover:bg-slate-50/70 transition-colors">
                  <td class="px-5 py-3">
                    <div class="font-mono font-bold text-slate-800">{{ row.activo.placa }}</div>
                    <div class="text-[11px] text-slate-500">
                      {{ row.activo.marca }} {{ row.activo.modelo }} · <span class="font-mono">{{ row.activo.serial }}</span>
                    </div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-700">{{ row.tipoNombre }}</div>
                    <div class="text-[11px] text-slate-500">{{ row.sedeNombre }}</div>
                  </td>
                  <td class="px-4 py-3">
                    @if (row.tokenStatus === 'ACTIVE' && row.latestToken) {
                      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        🟢 {{ row.latestToken.tokenPrefix }}… ACTIVO
                      </span>
                      <div class="text-[10px] text-slate-500 mt-0.5">
                        {{ row.latestToken.lastUsedAt ? ('Último uso: ' + (row.latestToken.lastUsedAt | date:'dd/MM HH:mm')) : 'Pendiente primer latido' }}
                      </div>
                    } @else if (row.tokenStatus === 'REVOKED' && row.latestToken) {
                      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        ⛔ REVOCADO
                      </span>
                      <div class="text-[10px] text-slate-500 mt-0.5">
                        {{ row.latestToken.revokeReason || 'Token revocado' }}
                      </div>
                    } @else {
                      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        🟡 Sin enrolar
                      </span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    @if (row.latestLog; as log) {
                      <div class="font-semibold text-slate-700">
                        {{ log.status === 'CONFORME' ? '🟢 Conforme' : (log.status === 'CONTROVERSIA_UBICACION' ? '🚨 Controversia' : log.status) }}
                        @if (log.distanceKm !== null && log.distanceKm !== undefined) {
                          <span class="text-slate-500">({{ log.distanceKm }} km)</span>
                        }
                      </div>
                      <div class="text-[10px] text-slate-400">
                        {{ log.reportedAt | date:'dd/MM/yyyy HH:mm' }}
                      </div>
                    } @else {
                      <span class="text-slate-400 italic">Sin reportes</span>
                    }
                  </td>
                  <td class="px-5 py-3 text-right">
                    @if (roleService.canEnrollTelemetry()) {
                      <div class="inline-flex items-center gap-2">
                        <button
                          type="button"
                          (click)="openEnrollModal(row)"
                          class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer transition-colors">
                          {{ row.tokenStatus === 'ACTIVE' ? '🔄 Rotar QR' : '🔐 Enrolar QR' }}
                        </button>
                        @if (row.tokenStatus === 'ACTIVE' && row.latestToken) {
                          <button
                            type="button"
                            (click)="revokeRowToken(row.latestToken!)"
                            [disabled]="revokingId() === row.latestToken!.id"
                            class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer transition-colors">
                            {{ revokingId() === row.latestToken!.id ? '...' : '⛔ Revocar' }}
                          </button>
                        }
                      </div>
                    } @else {
                      <span class="text-[10px] text-slate-400">Solo lectura</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- Paginación -->
        <div class="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>
            Mostrando {{ paginatedRows().length }} de {{ filteredRows().length }} dispositivos · Página {{ currentPage() }} / {{ totalPages() }}
          </span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="prevPage()"
              [disabled]="currentPage() <= 1"
              class="px-3 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer">
              Anterior
            </button>
            <button
              type="button"
              (click)="nextPage()"
              [disabled]="currentPage() >= totalPages()"
              class="px-3 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer">
              Siguiente
            </button>
          </div>
        </div>
      }

      <app-telemetry-enroll-modal
        [target]="enrollTarget()"
        (close)="enrollTarget.set(null)"
        (tokenChanged)="loadTokensOnly()"
        (notify)="showToast.emit($event)" />
    </div>
  `
})
export class TelemetryFleetTableComponent implements OnInit {
  readonly roleService = inject(RoleService);
  private readonly getAllActivosUC = inject(GetAllActivosUseCase);
  private readonly getAllLocationsUC = inject(GetAllLocationsUseCase);
  private readonly getFleetTokensUC = inject(GetFleetDeviceTokensUseCase);
  private readonly revokeTokenUC = inject(RevokeDeviceTokenUseCase);

  @Input() tipos: TipoActivo[] = [];
  @Input() latestByActivo: Record<string, ActivoTelemetryLog> = {};
  @Output() showToast = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  activos = signal<Activo[]>([]);
  locations = signal<Location[]>([]);
  tokens = signal<TelemetryDeviceToken[]>([]);
  loading = signal(true);
  revokingId = signal<string | null>(null);
  enrollTarget = signal<TelemetryEnrollTarget | null>(null);

  searchTerm = signal('');
  selectedTipoId = signal('');
  selectedLocationId = signal('');
  selectedTokenStatus = signal<FleetTokenFilter>('ALL');
  currentPage = signal(1);
  readonly pageSize = 15;

  telemetryTipos = computed(() =>
    this.tipos.filter((t) => t.admiteTelemetria === true)
  );

  fleetRows = computed<FleetRow[]>(() => {
    const tipoById = new Map(this.tipos.map((t) => [t.id, t]));
    const locById = new Map(this.locations().map((l) => [l.id, l]));

    const tokensByActivo = new Map<string, TelemetryDeviceToken[]>();
    for (const tok of this.tokens()) {
      const arr = tokensByActivo.get(tok.activoId) || [];
      arr.push(tok);
      tokensByActivo.set(tok.activoId, arr);
    }

    return this.activos()
      .filter((a) => {
        if (a.estado === EstadoActivo.BAJA) return false;
        const tipo = tipoById.get(a.tipoActivoId);
        return a.tipoActivo?.admiteTelemetria === true || tipo?.admiteTelemetria === true;
      })
      .map((activo) => {
        const list = tokensByActivo.get(activo.id) || [];
        const activeTok = list.find((t) => t.status === 'ACTIVE') || null;
        const latestTok = activeTok || list[0] || null;
        const tokenStatus: FleetRow['tokenStatus'] = activeTok
          ? 'ACTIVE'
          : latestTok
          ? 'REVOKED'
          : 'UNENROLLED';

        const tipoNombre = activo.tipoActivo?.nombre || tipoById.get(activo.tipoActivoId)?.nombre || 'Sin tipo';
        const sedeNombre = activo.location?.nombre || locById.get(activo.locationId)?.nombre || 'Sin sede';

        return {
          activo,
          tipoNombre,
          sedeNombre,
          tokenStatus,
          latestToken: latestTok,
          latestLog: this.latestByActivo[activo.id] || null
        };
      });
  });

  counts = computed(() => {
    const rows = this.fleetRows();
    return {
      active: rows.filter((r) => r.tokenStatus === 'ACTIVE').length,
      unenrolled: rows.filter((r) => r.tokenStatus === 'UNENROLLED').length,
      revoked: rows.filter((r) => r.tokenStatus === 'REVOKED').length
    };
  });

  filteredRows = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const tipoId = this.selectedTipoId();
    const locId = this.selectedLocationId();
    const tokFilter = this.selectedTokenStatus();

    return this.fleetRows().filter((r) => {
      if (tipoId && r.activo.tipoActivoId !== tipoId) return false;
      if (locId && r.activo.locationId !== locId) return false;
      if (tokFilter !== 'ALL' && r.tokenStatus !== tokFilter) return false;
      if (q) {
        const hay = `${r.activo.placa} ${r.activo.serial} ${r.activo.marca} ${r.activo.modelo} ${r.sedeNombre}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize)));

  paginatedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredRows().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.reloadFleet();
  }

  reloadFleet(): void {
    this.loading.set(true);
    let pending = 3;
    const done = () => {
      pending--;
      if (pending <= 0) this.loading.set(false);
    };

    this.getAllActivosUC.execute().subscribe({
      next: (list) => { this.activos.set(list); done(); },
      error: () => done()
    });
    this.getAllLocationsUC.execute().subscribe({
      next: (list) => { this.locations.set(list); done(); },
      error: () => done()
    });
    this.getFleetTokensUC.execute().subscribe({
      next: (list) => { this.tokens.set(list); done(); },
      error: () => done()
    });
  }

  loadTokensOnly(): void {
    this.getFleetTokensUC.execute().subscribe({
      next: (list) => this.tokens.set(list)
    });
  }

  onSearchChange(val: string): void {
    this.searchTerm.set(val);
    this.currentPage.set(1);
  }

  prevPage(): void {
    if (this.currentPage() > 1) this.currentPage.update((p) => p - 1);
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) this.currentPage.update((p) => p + 1);
  }

  openEnrollModal(row: FleetRow): void {
    this.enrollTarget.set({
      id: row.activo.id,
      placa: row.activo.placa,
      tipoNombre: row.tipoNombre,
      sedeNombre: row.sedeNombre
    });
  }

  revokeRowToken(tok: TelemetryDeviceToken): void {
    this.revokingId.set(tok.id);
    this.revokeTokenUC.execute(tok.id, 'REVOCADO_DESDE_FLOTA').subscribe({
      next: () => {
        this.revokingId.set(null);
        this.showToast.emit({
          type: 'success',
          message: `Token ${tok.tokenPrefix}… de ${tok.placa} revocado.`
        });
        this.loadTokensOnly();
      },
      error: (err) => {
        this.revokingId.set(null);
        this.showToast.emit({
          type: 'error',
          message: err?.error?.message || 'Error revocando el token.'
        });
      }
    });
  }
}
