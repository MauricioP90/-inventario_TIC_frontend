import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ActivoTelemetryLog,
  ControversyResolutionType,
  ResolveControversyDto
} from '../../../../inventory/domain/models/telemetry.model';

export const CONTROVERSY_RESOLUTION_LABELS: Record<ControversyResolutionType, string> = {
  TRASLADO_REGULARIZADO: '🚚 Traslado regularizado en sistema',
  COORDENADA_SEDE_AJUSTADA: '📍 Coordenada de sede o tolerancia ajustada',
  FALSO_POSITIVO_GPS: '📡 Falso positivo / deriva temporal de GPS',
  SABOTAJE_ATENDIDO: '🛡️ Sabotaje o permisos atendidos por TI',
  MANTENIMIENTO_REGISTRADO: '🔧 Mantenimiento / envío a proveedor registrado',
  AUTO_NORMALIZADA: '🤖 Normalizada automáticamente (Latido conforme)',
  OTRO: '📝 Otra justificación operativa'
};

@Component({
  selector: 'app-resolve-controversy-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (targetLog) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-scale-in">
          <!-- Header -->
          <div class="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-base">
                ✓
              </div>
              <div>
                <h3 class="text-sm font-bold text-slate-900">Resolver Controversia GPS · {{ targetLog.placa }}</h3>
                <p class="text-[11px] text-slate-500">Registra la acción correctiva o justificación de auditoría</p>
              </div>
            </div>
            <button
              type="button"
              (click)="close.emit()"
              [disabled]="saving"
              class="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer">
              ✕
            </button>
          </div>

          <!-- Resumen de Desviación -->
          <div class="p-6 space-y-4">
            <div class="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80 text-xs space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-bold text-slate-700">Sede Oficial: {{ targetLog.expectedLocationName || 'Sin sede' }}</span>
                <span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                  {{ targetLog.distanceKm ?? 0 }} km
                </span>
              </div>
              <div class="text-rose-800 font-semibold">
                Detectado en: {{ targetLog.detectedLocationName || targetLog.reportedCoords }}
              </div>
              @if (targetLog.observaciones) {
                <p class="text-[11px] text-slate-600 italic pt-1">{{ targetLog.observaciones }}</p>
              }
            </div>

            <!-- Estado de Cierre -->
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                (click)="resolutionStatus.set('RESUELTA')"
                class="py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                [ngClass]="resolutionStatus() === 'RESUELTA'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'">
                ✅ Marcar como Resuelta
              </button>
              <button
                type="button"
                (click)="resolutionStatus.set('DESCARTADA')"
                class="py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                [ngClass]="resolutionStatus() === 'DESCARTADA'
                  ? 'bg-slate-800 border-slate-800 text-white shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'">
                🚫 Descartar (Falsa Alarma)
              </button>
            </div>

            <!-- Motivo Tipificado -->
            <div class="space-y-1.5">
              <label class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Causa / Acción Tomada *</label>
              <select
                [ngModel]="resolutionType()"
                (ngModelChange)="resolutionType.set($event)"
                class="w-full px-3.5 py-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20">
                <option value="TRASLADO_REGULARIZADO">🚚 Traslado regularizado en sistema</option>
                <option value="COORDENADA_SEDE_AJUSTADA">📍 Coordenada de sede o radio ajustado</option>
                <option value="FALSO_POSITIVO_GPS">📡 Falso positivo / deriva temporal de GPS</option>
                <option value="SABOTAJE_ATENDIDO">🛡️ Sabotaje o permisos atendidos por Soporte TI</option>
                <option value="MANTENIMIENTO_REGISTRADO">🔧 Mantenimiento o proveedor registrado</option>
                <option value="OTRO">📝 Otra justificación operativa</option>
              </select>
            </div>

            <!-- Notas Obligatorias -->
            <div class="space-y-1.5">
              <label class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Justificación de Auditoría (mín. 5 caracteres) *</label>
              <textarea
                rows="3"
                [ngModel]="resolutionNotes()"
                (ngModelChange)="resolutionNotes.set($event)"
                placeholder="Ej: Se registró el traslado #ABC123 hacia Terminal Villavicencio y el equipo ya reporta conforme..."
                class="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"></textarea>
            </div>

            <!-- Checkbox cerrar todas las de esta placa -->
            <label class="flex items-center gap-2.5 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 cursor-pointer select-none">
              <input
                type="checkbox"
                [ngModel]="applyToAllOpenForActivo()"
                (ngModelChange)="applyToAllOpenForActivo.set($event)"
                class="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span class="text-xs font-semibold text-indigo-950">
                Cerrar también todas las alertas abiertas repetidas de la placa <strong>{{ targetLog.placa }}</strong>
              </span>
            </label>
          </div>

          <!-- Footer -->
          <div class="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              (click)="close.emit()"
              [disabled]="saving"
              class="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer">
              Cancelar
            </button>
            <button
              type="button"
              (click)="submit()"
              [disabled]="saving || resolutionNotes().trim().length < 5"
              class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
              id="btn-confirm-resolve-controversy">
              {{ saving ? 'Guardando...' : '💾 Confirmar Cierre' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ResolveControversyModalComponent {
  @Input() set log(value: ActivoTelemetryLog | null) {
    this.targetLog = value;
    if (value) {
      this.resolutionStatus.set('RESUELTA');
      this.resolutionType.set(value.detectedLocationId ? 'TRASLADO_REGULARIZADO' : 'FALSO_POSITIVO_GPS');
      this.resolutionNotes.set('');
      this.applyToAllOpenForActivo.set(true);
    }
  }
  @Input() saving = false;

  @Output() close = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<ResolveControversyDto>();

  targetLog: ActivoTelemetryLog | null = null;
  resolutionStatus = signal<'RESUELTA' | 'DESCARTADA'>('RESUELTA');
  resolutionType = signal<ControversyResolutionType>('TRASLADO_REGULARIZADO');
  resolutionNotes = signal('');
  applyToAllOpenForActivo = signal(true);

  submit(): void {
    const notes = this.resolutionNotes().trim();
    if (notes.length < 5) return;
    this.confirm.emit({
      resolutionStatus: this.resolutionStatus(),
      resolutionType: this.resolutionType(),
      resolutionNotes: notes,
      applyToAllOpenForActivo: this.applyToAllOpenForActivo()
    });
  }
}
