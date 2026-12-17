import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Movement, MovementStatus } from '../../../domain/models/movement.model';
import { MovementTypePipe } from '../../../../../shared/pipes/movement-type.pipe';
import { RoleService } from '../../../../../core/auth/services/role.service';
import { getMovementStatusBadge, getMovementTypeBadgeClass } from '../../helpers/movement-ui.helpers';
import { SecureFileDirective } from '../../../../../shared/directives/secure-file.directive';

@Component({
  selector: 'app-movement-item',
  standalone: true,
  imports: [CommonModule, MovementTypePipe, SecureFileDirective],
  template: `
    <div class="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all group">
      <!-- Header: ID & Fecha -->
      <div class="flex justify-between items-start mb-4">
        <span class="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md" [ngClass]="typeBadgeClass">
          {{ movement.type | movementTypeLabel }} #{{ movement.id.slice(-6).toUpperCase() }}
        </span>
        <div class="text-right">
          <p class="text-[10px] text-slate-400 uppercase font-bold">Fecha</p>
          <p class="text-xs font-semibold text-slate-600">{{ movement.createdAt | date:'dd/MM/yyyy' }}</p>
        </div>
      </div>

      <!-- Ruta: Origen -> Destino -->
      <div class="flex items-center gap-3 mb-6">
        <div class="flex-1 min-w-0">
          <p class="text-[10px] text-slate-400 uppercase font-bold mb-1">Origen</p>
          <p class="text-sm font-bold text-slate-800 line-clamp-2 leading-tight" [title]="movement.originLocation?.nombre || 'Sede Origen'">
            {{ movement.originLocation?.nombre || 'Sede Origen' }}
          </p>
        </div>
        <div class="flex items-center justify-center">
          <svg class="h-5 w-5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-[10px] text-slate-400 uppercase font-bold mb-1">Destino</p>
          <p class="text-sm font-bold text-slate-800 line-clamp-2 leading-tight" [title]="movement.destinationLocation?.nombre || 'Sede Destino'">
            {{ movement.destinationLocation?.nombre || 'Sede Destino' }}
          </p>
        </div>
      </div>

      <!-- Info Adicional -->
      <div class="grid grid-cols-2 gap-4 mb-5 py-3 border-y border-slate-50">
        <div>
          @if (movement.type === 'SIM_TRASLADO') {
            <p class="text-[10px] text-slate-400 uppercase font-bold mb-1">
              SIM Cards ({{ movement.simCards?.length || movement.simCardIds?.length || 0 }} chips)
            </p>
            <div class="flex flex-wrap gap-1">
              @for (sim of (movement.simCards || []).slice(0, 2); track sim.id) {
                <span class="px-1.5 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 rounded font-mono text-[10px] font-bold">
                  {{ sim.numero }}
                </span>
              }
              @if ((movement.simCards?.length || 0) > 2) {
                <span class="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">
                  +{{ (movement.simCards?.length || 0) - 2 }}
                </span>
              }
            </div>
          } @else {
            <p class="text-[10px] text-slate-400 uppercase font-bold mb-1">
              Activos ({{ movement.activos?.length || movement.activoIds.length }} equipos)
            </p>
            <div class="flex flex-wrap gap-1">
              @for (act of (movement.activos || []).slice(0, 2); track act.id) {
                <span class="px-1.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-200 rounded font-mono text-[10px] font-bold">
                  {{ act.placa }}
                </span>
              }
              @if ((movement.activos?.length || 0) > 2) {
                <span class="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[10px] font-bold">
                  +{{ (movement.activos?.length || 0) - 2 }}
                </span>
              }
            </div>
          }
        </div>
        <div>
          <p class="text-[10px] text-slate-400 uppercase font-bold mb-1">Estado</p>
          <span [class]="statusClass">{{ statusLabel }}</span>
        </div>
      </div>

      <!-- Notes / Rejection Reason -->
      @if (movement.notes) {
        <div class="mb-4 p-3 bg-slate-50 rounded-xl border border-slate-100/50">
          <p class="text-[9px] text-slate-400 uppercase font-bold mb-0.5">Notas / Observaciones</p>
          <p class="text-xs text-slate-600 italic leading-relaxed">{{ movement.notes }}</p>
        </div>
      }

      <!-- Soportes / Evidencias Adjuntas -->
      @if (movement.documentUrl || movement.evidenceUrl || movement.receivedEvidenceUrl) {
        <div class="mb-4 p-3 bg-indigo-50/50 border border-indigo-100/80 rounded-xl space-y-1.5">
          <p class="text-[9px] text-indigo-500 uppercase font-bold flex items-center gap-1">
            📎 Soportes Adjuntos
          </p>
          <div class="flex flex-wrap gap-2">
            @if (movement.documentUrl) {
              <a [appSecureFile]="movement.documentUrl" title="Ver Comodato / Acta de Soporte"
                 class="text-[11px] font-bold text-violet-700 hover:text-violet-900 bg-white border border-violet-200 px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs">
                📋 Comodato/Acta ↗
              </a>
            }
            @if (movement.evidenceUrl) {
              <a [appSecureFile]="movement.evidenceUrl" title="Ver Guía/Soporte de Envío"
                 class="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-white border border-indigo-200 px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs">
                🚚 Soporte Envío ↗
              </a>
            }
            @if (movement.receivedEvidenceUrl) {
              <a [appSecureFile]="movement.receivedEvidenceUrl" title="Ver Acta/Soporte de Recepción"
                 class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 px-2 py-1 rounded-md transition-all flex items-center gap-1 shadow-2xs">
                📦 Soporte Recepción ↗
              </a>
            }
          </div>
        </div>
      }

      <!-- Alerta si fue recibido pero aún no cuenta con soporte firmado -->
      @if (movement.status === 'RECEIVED' && !movement.receivedEvidenceUrl && !movement.documentUrl) {
        <div class="mb-3 px-3 py-1.5 bg-amber-50 border border-amber-200/90 rounded-xl flex items-center justify-between text-xs shadow-2xs">
          <span class="text-[11px] text-amber-800 font-bold flex items-center gap-1.5">
            <span>⚠️</span> Sin soporte firmado
          </span>
          <button (click)="onAttachDocument.emit(movement)" class="text-[10.5px] font-bold text-amber-900 underline hover:text-amber-950 cursor-pointer">
            Adjuntar ahora
          </button>
        </div>
      }

      <!-- Acciones: 2 Niveles Ordenados (Operativa y Utilidades) -->
      <div class="space-y-2.5 pt-2 border-t border-slate-100">
        <!-- Fila 1: Acción Operativa Principal -->
        @if (movement.status === 'PENDING') {
          @if (movement.type === 'HURTO_PERDIDA') {
            @if (roleService.canApproveBaja()) {
              <button (click)="onReceive.emit(movement)"
                      class="w-full py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-rose-200/50 flex items-center justify-center gap-2 cursor-pointer">
                <span>🛡️</span> Aprobar Baja Definitiva por Hurto
              </button>
            } @else {
              <div class="w-full py-2 px-3 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1.5">
                <span>⏳</span> Pendiente Aprobación de Baja (Admin)
              </div>
            }
          } @else if (roleService.canRegisterMovement()) {
            <button (click)="onDispatch.emit(movement)"
                    class="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-indigo-200/50 flex items-center justify-center gap-2 cursor-pointer">
              <span>🚛</span> Despachar Traslado
            </button>
          }
        }
        @if (movement.status === 'EN_TRANSIT' && roleService.canRegisterMovement()) {
          <button (click)="onReceive.emit(movement)"
                  class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-emerald-200/50 flex items-center justify-center gap-2 cursor-pointer">
            <span>📦</span> Confirmar Recepción
          </button>
        }

        <!-- Barra Destacada de Link Mágico / Recepción Externa (para compartir si no llega notificación) -->
        @if (movement.magicLinkToken && movement.status !== 'RECEIVED' && movement.status !== 'CANCELLED') {
          <div class="px-3 py-2 bg-indigo-50/80 border border-indigo-200/90 rounded-xl flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-150">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-sm shrink-0">✨</span>
              <div class="truncate">
                <p class="text-[10px] font-black text-indigo-950 uppercase tracking-wider">Link de Recepción</p>
                <p class="text-[10px] text-indigo-700 truncate font-medium">Para firma y soporte externo</p>
              </div>
            </div>
            <button (click)="onCopyMagicLink.emit(movement)" title="Copiar enlace o ver QR para el receptor"
                    class="px-2.5 py-1 bg-white hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-xs font-bold rounded-lg transition-all shadow-2xs flex items-center gap-1 shrink-0 cursor-pointer">
              <span>🔗</span> Copiar Link
            </button>
          </div>
        }

        <!-- Fila 2: Utilidades y Acciones Secundarias (Grid simétrico sin desbordamiento) -->
        @if (movement.status === 'PENDING') {
          <div class="grid grid-cols-3 gap-1.5">
            <button (click)="onGenerateDocument.emit(movement)" title="Ver o Imprimir Formato Oficial (Acta, Comodato, Paz y Salvo)"
                    class="py-2 px-1 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold rounded-xl border border-indigo-200/60 transition-all flex items-center justify-center gap-1 cursor-pointer truncate">
              <span>📄</span> Formato
            </button>
            <button (click)="onViewRoute.emit(movement)" title="Ver trazabilidad de ruta"
                    class="py-2 px-1 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-1 cursor-pointer truncate">
              <span>🗺️</span> Ruta
            </button>
            @if (roleService.canCancelMovement()) {
              <button (click)="onCancel.emit(movement)" title="Anular este traslado por error de digitación"
                      class="py-2 px-1 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-semibold rounded-xl border border-rose-200/70 transition-all flex items-center justify-center gap-1 cursor-pointer truncate">
                <span>🚫</span> Anular
              </button>
            }
          </div>
        } @else {
          <div class="grid grid-cols-3 gap-1.5">
            <button (click)="onGenerateDocument.emit(movement)" title="Ver o Imprimir Formato Oficial (Acta, Comodato, Paz y Salvo)"
                    class="py-2 px-1 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold rounded-xl border border-indigo-200/60 transition-all flex items-center justify-center gap-1 cursor-pointer truncate">
              <span>📄</span> Formato
            </button>
            <button (click)="onAttachDocument.emit(movement)" title="Adjuntar o actualizar comodato o soporte firmado"
                    class="py-2 px-1 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-1 shadow-2xs cursor-pointer truncate">
              <span>📎</span> Soporte
            </button>
            <button (click)="onViewRoute.emit(movement)" title="Ver trazabilidad de ruta"
                    class="py-2 px-1 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-1 cursor-pointer truncate">
              <span>🗺️</span> Ruta
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: []
})
export class MovementItemComponent {
  public roleService = inject(RoleService);
  @Input({ required: true }) movement!: Movement;
  @Output() onDispatch = new EventEmitter<Movement>();
  @Output() onReceive = new EventEmitter<Movement>();
  @Output() onViewRoute = new EventEmitter<Movement>();
  @Output() onCopyMagicLink = new EventEmitter<Movement>();
  @Output() onGenerateDocument = new EventEmitter<Movement>();
  @Output() onCancel = new EventEmitter<Movement>();
  @Output() onAttachDocument = new EventEmitter<Movement>();

  get typeBadgeClass(): string {
    return getMovementTypeBadgeClass(this.movement.type);
  }

  get statusLabel(): string {
    return getMovementStatusBadge(this.movement).label;
  }

  get statusClass(): string {
    return 'text-[10px] font-bold px-2 py-0.5 rounded-full ' + getMovementStatusBadge(this.movement).classes;
  }
}
