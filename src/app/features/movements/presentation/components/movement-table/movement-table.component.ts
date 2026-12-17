import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Movement, MovementStatus, MovementType } from '../../../domain/models/movement.model';
import { RoleService } from '../../../../../core/auth/services/role.service';
import {
  getMovementStatusBadge,
  getMovementTypeBadgeClass,
  getMovementTypeLabel,
  isMissingSignedSupport
} from '../../helpers/movement-ui.helpers';
import { SecureFileDirective } from '../../../../../shared/directives/secure-file.directive';

@Component({
  selector: 'app-movement-table',
  standalone: true,
  imports: [CommonModule, SecureFileDirective],
  template: `
    <div class="bg-white rounded-t-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
              <th class="py-3 px-4 whitespace-nowrap">Movimiento / Fecha</th>
              <th class="py-3 px-4 whitespace-nowrap">Tipo y Estado</th>
              <th class="py-3 px-4 whitespace-nowrap">Equipos / SIMs</th>
              <th class="py-3 px-4 whitespace-nowrap">Ruta (Origen ➔ Destino)</th>
              <th class="py-3 px-4 whitespace-nowrap">Soportes</th>
              <th class="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 text-xs">
            @for (mov of movements; track mov.id) {
              <tr class="hover:bg-indigo-50/30 transition-colors group">
                <!-- ID + Fecha -->
                <td class="py-3 px-4 align-top whitespace-nowrap">
                  <div class="font-mono font-black text-slate-800">#{{ mov.id.slice(-6).toUpperCase() }}</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">{{ mov.createdAt | date:'dd/MM/yyyy HH:mm' }}</div>
                </td>

                <!-- Tipo + Estado -->
                <td class="py-3 px-4 align-top space-y-1.5">
                  <div>
                    <span class="inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md"
                          [ngClass]="typeBadgeClass(mov.type)">
                      {{ typeLabel(mov.type) }}
                    </span>
                  </div>
                  <div>
                    <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full"
                          [ngClass]="statusBadge(mov).classes">
                      {{ statusBadge(mov).label }}
                    </span>
                  </div>
                </td>

                <!-- Activos / SIMs visibles en pills -->
                <td class="py-3 px-4 align-top max-w-[230px]">
                  @if (mov.type === 'SIM_TRASLADO') {
                    <div class="flex flex-wrap gap-1">
                      @for (sim of (mov.simCards || []).slice(0, 2); track sim.id) {
                        <span class="px-1.5 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 rounded font-mono text-[10px] font-bold">
                          📱 {{ sim.numero }}
                        </span>
                      }
                      @if ((mov.simCards?.length || 0) > 2) {
                        <span class="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold"
                              [title]="allSimNumbersTooltip(mov)">
                          +{{ (mov.simCards?.length || 0) - 2 }} más
                        </span>
                      }
                      @if (!mov.simCards?.length) {
                        <span class="text-slate-600 font-semibold">{{ mov.simCardIds?.length || 0 }} chip(s)</span>
                      }
                    </div>
                  } @else {
                    <div class="flex flex-wrap gap-1">
                      @for (act of (mov.activos || []).slice(0, 2); track act.id) {
                        <span class="px-1.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-200 rounded font-mono text-[10px] font-bold"
                              [title]="(act.marca || '') + ' ' + (act.modelo || '') + ' | Serial: ' + (act.serial || 'N/A')">
                          {{ act.placa }}
                        </span>
                      }
                      @if ((mov.activos?.length || 0) > 2) {
                        <span class="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[10px] font-bold"
                              [title]="allPlacasTooltip(mov)">
                          +{{ (mov.activos?.length || 0) - 2 }} más
                        </span>
                      }
                      @if (!mov.activos?.length) {
                        <span class="text-slate-600 font-semibold">{{ mov.activoIds.length }} equipo(s)</span>
                      }
                    </div>
                  }
                  @if (mov.notes) {
                    <p class="text-[11px] text-slate-500 truncate mt-1 max-w-[210px]" [title]="mov.notes">
                      {{ mov.notes }}
                    </p>
                  }
                </td>

                <!-- Ruta + Responsable -->
                <td class="py-3 px-4 align-top max-w-[260px]">
                  <div class="flex items-center gap-1.5 font-bold text-slate-800 leading-snug">
                    <span class="truncate max-w-[115px]" [title]="mov.originLocation?.nombre || 'Sede Origen'">
                      {{ mov.originLocation?.nombre || 'Origen' }}
                    </span>
                    <span class="text-slate-400 shrink-0">➔</span>
                    <span class="truncate max-w-[115px]" [title]="mov.destinationLocation?.nombre || 'Sede Destino'">
                      {{ mov.destinationLocation?.nombre || 'Destino' }}
                    </span>
                  </div>
                  <div class="text-[11px] text-slate-500 mt-1 truncate" [title]="mov.responsible?.nombre || ''">
                    👤 {{ mov.responsible?.nombre || 'Sin responsable' }}
                    @if (mov.physicalReceiverName || mov.receiver?.nombre) {
                      <span class="text-emerald-700 font-semibold"> • Recibió: {{ mov.physicalReceiverName || mov.receiver?.nombre }}</span>
                    }
                  </div>
                </td>

                <!-- Soportes -->
                <td class="py-3 px-4 align-top whitespace-nowrap">
                  <div class="flex flex-wrap items-center gap-1">
                    @if (mov.documentUrl) {
                      <a [appSecureFile]="mov.documentUrl" title="Ver Comodato / Acta / Denuncio"
                         class="px-1.5 py-1 bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 rounded-md text-[10px] font-bold">
                        📋 Acta
                      </a>
                    }
                    @if (mov.evidenceUrl) {
                      <a [appSecureFile]="mov.evidenceUrl" title="Ver Soporte de Envío"
                         class="px-1.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md text-[10px] font-bold">
                        🚚 Guía
                      </a>
                    }
                    @if (mov.receivedEvidenceUrl) {
                      <a [appSecureFile]="mov.receivedEvidenceUrl" title="Ver Soporte de Recepción"
                         class="px-1.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold">
                        📦 Rec.
                      </a>
                    }
                    @if (missingSupport(mov)) {
                      <button type="button" (click)="onAttachDocument.emit(mov)"
                              class="px-1.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md text-[10px] font-bold cursor-pointer"
                              title="Sin soporte firmado - clic para adjuntar">
                        ⚠️ Adjuntar
                      </button>
                    }
                  </div>
                </td>

                <!-- Acciones -->
                <td class="py-3 px-4 align-top text-right whitespace-nowrap">
                  <div class="flex items-center justify-end gap-1.5">
                    @if (mov.status === MovementStatus.PENDING) {
                      @if (mov.type === 'HURTO_PERDIDA') {
                        @if (roleService.canApproveBaja()) {
                          <button type="button" (click)="onReceive.emit(mov)"
                                  class="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-all cursor-pointer">
                            🛡️ Aprobar Baja
                          </button>
                        } @else {
                          <span class="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold rounded-lg">
                            ⏳ Espera Admin
                          </span>
                        }
                      } @else if (roleService.canRegisterMovement()) {
                        <button type="button" (click)="onDispatch.emit(mov)"
                                class="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-all cursor-pointer">
                          🚛 Despachar
                        </button>
                      }
                    }

                    @if (mov.status === MovementStatus.EN_TRANSIT && roleService.canRegisterMovement()) {
                      <button type="button" (click)="onReceive.emit(mov)"
                              class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-all cursor-pointer">
                        📦 Recibir
                      </button>
                    }

                    @if (mov.magicLinkToken && mov.status !== MovementStatus.RECEIVED && mov.status !== MovementStatus.CANCELLED) {
                      <button type="button" (click)="onCopyMagicLink.emit(mov)" title="Copiar Link Mágico / QR"
                              class="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition-all cursor-pointer">
                        🔗
                      </button>
                    }

                    <button type="button" (click)="onGenerateDocument.emit(mov)" title="Ver / Imprimir Formato Oficial"
                            class="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-all cursor-pointer">
                      📄
                    </button>

                    <button type="button" (click)="onViewRoute.emit(mov)" title="Ver Trazabilidad de Ruta"
                            class="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-all cursor-pointer">
                      🗺️
                    </button>

                    @if (mov.status !== MovementStatus.PENDING && roleService.canRegisterMovement()) {
                      <button type="button" (click)="onAttachDocument.emit(mov)" title="Adjuntar o Actualizar Soporte"
                              class="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-all cursor-pointer">
                        📎
                      </button>
                    }

                    @if (mov.status === MovementStatus.PENDING && roleService.canCancelMovement()) {
                      <button type="button" (click)="onCancel.emit(mov)" title="Anular Movimiento"
                              class="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg transition-all cursor-pointer">
                        🚫
                      </button>
                    }
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class MovementTableComponent {
  public roleService = inject(RoleService);
  protected readonly MovementStatus = MovementStatus;
  protected readonly MovementType = MovementType;

  @Input({ required: true }) movements: Movement[] = [];

  @Output() onDispatch = new EventEmitter<Movement>();
  @Output() onReceive = new EventEmitter<Movement>();
  @Output() onViewRoute = new EventEmitter<Movement>();
  @Output() onCopyMagicLink = new EventEmitter<Movement>();
  @Output() onGenerateDocument = new EventEmitter<Movement>();
  @Output() onCancel = new EventEmitter<Movement>();
  @Output() onAttachDocument = new EventEmitter<Movement>();

  statusBadge(mov: Movement) {
    return getMovementStatusBadge(mov);
  }

  typeBadgeClass(type: string): string {
    return getMovementTypeBadgeClass(type);
  }

  typeLabel(type: string): string {
    return getMovementTypeLabel(type);
  }

  missingSupport(mov: Movement): boolean {
    return isMissingSignedSupport(mov);
  }

  allPlacasTooltip(mov: Movement): string {
    return (mov.activos || []).map(a => a.placa).join(', ');
  }

  allSimNumbersTooltip(mov: Movement): string {
    return (mov.simCards || []).map(s => s.numero).join(', ');
  }
}
