import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Activo } from '../../domain/models/activo.model';
import {
  ActivoTelemetryLog,
  TelemetryDeviceToken
} from '../../domain/models/telemetry.model';
import { RoleService } from '../../../../core/auth/services/role.service';

@Component({
  selector: 'app-activo-telemetry-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="pt-3 border-t border-slate-200/70 space-y-2.5">
      <!-- Header con estado de token y botón de enrolamiento -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <span>📡</span> Telemetría de Arranque y Geocerca (GPS)
          </h4>
          @if (activeToken) {
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono">
              🔐 {{ activeToken.tokenPrefix }}…
            </span>
          } @else {
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
              ⚠️ Token individual pendiente
            </span>
          }
        </div>

        @if (roleService.canEnrollTelemetry()) {
          <button
            type="button"
            (click)="requestEnroll.emit(activo)"
            class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer">
            🔐 {{ activeToken ? 'Enrolar / Rotar Dispositivo' : 'Enrolar Dispositivo (QR)' }}
          </button>
        }
      </div>

      @if (loading) {
        <div class="p-3 bg-white border border-slate-200 rounded-xl flex items-center gap-2 text-xs text-slate-500">
          <div class="animate-spin h-3.5 w-3.5 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
          <span>Consultando historial de telemetría del equipo...</span>
        </div>
      } @else if (latestLog) {
        <!-- Tarjeta Resumen del Último Reporte -->
        <div
          class="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
          [ngClass]="{
            'bg-emerald-50/50 border-emerald-200': latestLog.status === 'CONFORME',
            'bg-teal-50/60 border-teal-200': isResolvedControversy(latestLog),
            'bg-blue-50/50 border-blue-200': latestLog.status === 'EN_TRANSITO_AUTORIZADO',
            'bg-rose-50/70 border-rose-300': isOpenControversy(latestLog),
            'bg-white border-slate-200': latestLog.status === 'SIN_COORDENADAS_SEDE'
          }">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              @if (latestLog.status === 'CONFORME') {
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  🟢 En Sede Autorizada ({{ latestLog.distanceKm ?? 0 }} km)
                </span>
              } @else if (latestLog.status === 'EN_TRANSITO_AUTORIZADO') {
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                  🔵 En Tránsito / Taller Autorizado ({{ latestLog.distanceKm ?? 0 }} km)
                </span>
              } @else if (isResolvedControversy(latestLog)) {
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                  ✅ Controversia {{ latestLog.resolutionStatus === 'DESCARTADA' ? 'Descartada' : 'Resuelta' }} ({{ latestLog.resolutionType || 'RESUELTA' }})
                </span>
              } @else if (isOpenControversy(latestLog)) {
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 animate-pulse">
                  🚨 Controversia de Ubicación · Desviación de {{ latestLog.distanceKm }} km
                </span>
              } @else {
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  ⚪ Sede sin coordenadas GPS
                </span>
              }
              <span class="text-[10px] text-slate-400">
                Último arranque: {{ latestLog.reportedAt | date:'dd/MM/yyyy HH:mm' }}
              </span>
            </div>
            <p class="text-xs text-slate-700 font-medium">
              {{ latestLog.observaciones }}
            </p>
            @if (isResolvedControversy(latestLog)) {
              <p class="text-[11px] text-teal-700 font-medium">
                Cierre registrado{{ latestLog.resolvedBy ? ' por ' + latestLog.resolvedBy : '' }}: "{{ latestLog.resolutionNotes || 'Regularizada en sistema' }}". En espera del próximo latido GPS en sede.
              </p>
            }
            @if ((latestLog.bateriaNivel !== null && latestLog.bateriaNivel !== undefined) || latestLog.redTipo || (latestLog.precisionMetros !== null && latestLog.precisionMetros !== undefined)) {
              <div class="flex flex-wrap items-center gap-1.5 pt-1">
                @if (latestLog.bateriaNivel !== null && latestLog.bateriaNivel !== undefined) {
                  <span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                    🔋 {{ latestLog.bateriaNivel }}%{{ latestLog.bateriaCargando ? ' ⚡' : '' }}
                  </span>
                }
                @if (latestLog.redTipo) {
                  <span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                    📶 {{ latestLog.redTipo }}
                  </span>
                }
                @if (latestLog.precisionMetros !== null && latestLog.precisionMetros !== undefined) {
                  <span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                    🎯 ±{{ latestLog.precisionMetros }} m{{ latestLog.gpsProveedor ? ' (' + latestLog.gpsProveedor + ')' : '' }}
                  </span>
                }
              </div>
            }
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <a
              [href]="'https://www.google.com/maps?q=' + latestLog.reportedCoords"
              target="_blank"
              class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-2xs transition-all">
              🗺️ Mapa ({{ latestLog.reportedCoords }})
            </a>
          </div>
        </div>

        <!-- Historial Compacto Scrollable (~5 filas visibles) + Exportación CSV -->
        @if (historyLogs.length > 0) {
          <div class="space-y-1.5 pt-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-bold text-slate-500">
                📋 Historial Reciente de Arranques ({{ historyLogs.length }} registro{{ historyLogs.length !== 1 ? 's' : '' }} · vista compacta)
              </span>
              <button
                type="button"
                (click)="exportCsv()"
                class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors cursor-pointer">
                📥 Descargar Auditoría (CSV)
              </button>
            </div>

            <div class="max-h-52 overflow-y-auto border border-slate-200 rounded-xl bg-white shadow-2xs">
              <table class="w-full text-[11px]">
                <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 sticky top-0 z-10">
                  <tr>
                    <th class="text-left px-3 py-2 font-bold">Fecha / Hora</th>
                    <th class="text-left px-3 py-2 font-bold">Estado</th>
                    <th class="text-left px-3 py-2 font-bold">Desv.</th>
                    <th class="text-left px-3 py-2 font-bold">Coordenadas / IP</th>
                    <th class="text-left px-3 py-2 font-bold">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (row of historyLogs; track row.id) {
                    <tr class="hover:bg-slate-50/80">
                      <td class="px-3 py-2 whitespace-nowrap text-slate-600 font-medium">
                        {{ row.reportedAt | date:'dd/MM/yy HH:mm' }}
                      </td>
                      <td class="px-3 py-2 whitespace-nowrap">
                        @if (row.status === 'CONFORME') {
                          <span class="text-emerald-700 font-bold">🟢 Conforme</span>
                        } @else if (row.status === 'EN_TRANSITO_AUTORIZADO') {
                          <span class="text-blue-700 font-bold">🔵 Tránsito</span>
                        } @else if (isResolvedControversy(row)) {
                          <span class="text-teal-700 font-bold">✅ {{ row.resolutionStatus }}</span>
                        } @else if (isOpenControversy(row)) {
                          <span class="text-rose-700 font-bold">🚨 Controversia</span>
                        } @else {
                          <span class="text-slate-600 font-bold">⚪ Sin coord.</span>
                        }
                      </td>
                      <td class="px-3 py-2 whitespace-nowrap text-slate-600">
                        {{ row.distanceKm !== null && row.distanceKm !== undefined ? (row.distanceKm + ' km') : '—' }}
                      </td>
                      <td class="px-3 py-2 font-mono text-[10px] text-slate-500">
                        {{ row.reportedCoords || '—' }}{{ (row.ipAddress || row.reportedIp) ? (' · ' + (row.ipAddress || row.reportedIp)) : '' }}
                      </td>
                      <td class="px-3 py-2 text-slate-600">
                        {{ row.bateriaNivel !== null && row.bateriaNivel !== undefined ? ('🔋' + row.bateriaNivel + '%') : '' }}
                        {{ row.redTipo ? ('📶' + row.redTipo) : '' }}
                        {{ row.tamperingAlert ? ('⚠️ ' + row.tamperingAlert) : '' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      } @else {
        <div class="p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-400 italic">
          Este dispositivo aún no registra reportes automáticos de arranque.
        </div>
      }
    </div>
  `
})
export class ActivoTelemetryPanelComponent {
  readonly roleService = inject(RoleService);

  @Input({ required: true }) activo!: Activo;
  @Input() latestLog: ActivoTelemetryLog | null = null;
  @Input() historyLogs: ActivoTelemetryLog[] = [];
  @Input() loading = false;
  @Input() activeToken: TelemetryDeviceToken | null = null;
  @Output() requestEnroll = new EventEmitter<Activo>();

  isResolvedControversy(log: ActivoTelemetryLog): boolean {
    return (
      log.status === 'CONTROVERSIA_UBICACION' &&
      (log.resolutionStatus === 'RESUELTA' || log.resolutionStatus === 'DESCARTADA')
    );
  }

  isOpenControversy(log: ActivoTelemetryLog): boolean {
    return log.status === 'CONTROVERSIA_UBICACION' && !this.isResolvedControversy(log);
  }

  exportCsv(): void {
    if (!this.historyLogs.length) return;

    const escapeCell = (val: string | number | boolean | null | undefined): string => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Placa',
      'Fecha_Hora_ISO',
      'Estado',
      'Distancia_Km',
      'Coordenadas_Reportadas',
      'Sede_Esperada',
      'Coordenadas_Esperadas',
      'IP',
      'Bateria_Pct',
      'Cargando',
      'Red',
      'Precision_m',
      'Proveedor_GPS',
      'Is_Mock',
      'Tampering_Alert',
      'Estado_Resolucion',
      'Tipo_Resolucion',
      'Resuelto_Por',
      'Notas_Resolucion',
      'Observaciones'
    ];

    const rows = this.historyLogs.map((log) => [
      log.placa,
      log.reportedAt,
      log.status,
      log.distanceKm ?? '',
      log.reportedCoords,
      log.expectedLocationName ?? '',
      log.expectedCoords ?? '',
      log.ipAddress ?? log.reportedIp ?? '',
      log.bateriaNivel ?? '',
      log.bateriaCargando ?? '',
      log.redTipo ?? '',
      log.precisionMetros ?? '',
      log.gpsProveedor ?? '',
      log.isMock ?? false,
      log.tamperingAlert ?? '',
      log.resolutionStatus,
      log.resolutionType ?? '',
      log.resolvedBy ?? '',
      log.resolutionNotes ?? '',
      log.observaciones
    ].map(escapeCell).join(','));

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `auditoria_telemetria_${this.activo.placa}_${dateStamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
