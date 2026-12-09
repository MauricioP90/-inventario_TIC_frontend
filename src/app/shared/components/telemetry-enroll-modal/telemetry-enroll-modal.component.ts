import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as QRCode from 'qrcode';
import {
  DeviceEnrollmentTicket,
  TelemetryDeviceToken
} from '../../../features/inventory/domain/models/telemetry.model';
import {
  GetActivoDeviceTokensUseCase,
  IssueDeviceEnrollmentTicketUseCase,
  RevokeDeviceTokenUseCase
} from '../../../features/inventory/application/use-cases/telemetry.use-cases';
import { RoleService } from '../../../core/auth/services/role.service';

export interface TelemetryEnrollTarget {
  id: string;
  placa: string;
  tipoNombre?: string;
  sedeNombre?: string;
}

@Component({
  selector: 'app-telemetry-enroll-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (target) {
      <div
        class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        (click)="onBackdropClick()">
        <div
          class="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          (click)="$event.stopPropagation()">
          <!-- Header -->
          <div class="px-6 py-4 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-white flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lg">
                🔐
              </div>
              <div>
                <h3 class="text-sm font-bold tracking-tight">
                  Enrolamiento M2M de Telemetría ({{ target.placa }})
                </h3>
                <p class="text-[11px] text-indigo-200">
                  {{ target.tipoNombre || 'Dispositivo Móvil' }}{{ target.sedeNombre ? ' · ' + target.sedeNombre : '' }}
                </p>
              </div>
            </div>
            <button
              type="button"
              (click)="close.emit()"
              class="text-white/70 hover:text-white text-lg font-bold px-2 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer">
              ✕
            </button>
          </div>

          <!-- Body -->
          <div class="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            @if (roleService.canEnrollTelemetry()) {
              <!-- Ticket QR + Código Corto -->
              <div class="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Ticket QR de Un Solo Uso (ADR-010)
                    </h4>
                    <p class="text-[11px] text-slate-600 mt-0.5">
                      Escanea desde la app móvil en el menú <strong>Administración TI ➔ Escanear QR de Enrolamiento</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="generateTicket()"
                    [disabled]="issuing()"
                    class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer">
                    {{ issuing() ? 'Generando...' : (ticket() ? '🔄 Regenerar QR' : '📱 Generar Ticket QR') }}
                  </button>
                </div>

                @if (issuing()) {
                  <div class="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                    <div class="animate-spin h-6 w-6 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
                    <span>Emitiendo ticket criptográfico de 10 minutos...</span>
                  </div>
                } @else if (ticket(); as t) {
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-white rounded-xl p-4 border border-indigo-100 shadow-2xs">
                    <div class="flex flex-col items-center justify-center gap-2">
                      @if (qrDataUrl()) {
                        <img
                          [src]="qrDataUrl()!"
                          alt="Código QR de Enrolamiento"
                          class="w-44 h-44 rounded-xl border border-slate-200 p-1.5 bg-white shadow-xs"
                        />
                      }
                      <button
                        type="button"
                        (click)="copyText(t.qrPayload, 'Payload JSON QR copiado al portapapeles.')"
                        class="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer">
                        📋 Copiar JSON QR
                      </button>
                    </div>

                    <div class="space-y-3">
                      <div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Código Corto Manual
                        </span>
                        <div class="mt-1 flex items-center gap-2">
                          <code class="px-3 py-2 rounded-xl bg-slate-900 text-emerald-300 font-mono text-base font-black tracking-widest select-all">
                            {{ t.enrollmentCode }}
                          </code>
                          <button
                            type="button"
                            (click)="copyText(t.enrollmentCode, 'Código de enrolamiento copiado.')"
                            class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            title="Copiar código">
                            📋
                          </button>
                        </div>
                      </div>

                      <div class="flex items-center gap-2">
                        @if (remainingSeconds() > 0) {
                          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            ⏱️ Expira en {{ formatCountdown(remainingSeconds()) }}
                          </span>
                        } @else {
                          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            ⌛ Ticket Expirado · Regenera uno nuevo
                          </span>
                        }
                      </div>

                      <p class="text-[11px] text-slate-500 leading-relaxed">
                        Al completarse el canje en la tablet/celular, el servidor revocará automáticamente cualquier token anterior de esta placa.
                      </p>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Tu rol actual no tiene permiso para emitir tickets QR ni revocar tokens (<code class="font-mono">telemetry:enroll</code>).
              </div>
            }

            <!-- Historial / Estado de Token Individual del Activo -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Credenciales M2M Emitidas ({{ tokens().length }})
                </h4>
                <button
                  type="button"
                  (click)="loadTokens()"
                  [disabled]="loadingTokens()"
                  class="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer">
                  🔄 Actualizar
                </button>
              </div>

              @if (loadingTokens()) {
                <div class="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  Consultando credenciales del dispositivo...
                </div>
              } @else if (tokens().length === 0) {
                <div class="p-4 text-xs text-slate-400 italic bg-slate-50 rounded-xl border border-slate-200 text-center">
                  Este activo aún no tiene un token M2M individual (<code class="font-mono">dtv1.</code>) asignado.
                </div>
              } @else {
                <div class="space-y-2 max-h-52 overflow-y-auto pr-1">
                  @for (tok of tokens(); track tok.id) {
                    <div
                      class="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      [class.bg-emerald-50]="tok.status === 'ACTIVE'"
                      [class.border-emerald-200]="tok.status === 'ACTIVE'"
                      [class.bg-slate-50]="tok.status !== 'ACTIVE'"
                      [class.border-slate-200]="tok.status !== 'ACTIVE'">
                      <div class="space-y-0.5 text-xs">
                        <div class="flex items-center gap-2">
                          <code class="font-mono font-bold text-slate-800">{{ tok.tokenPrefix }}…</code>
                          @if (tok.status === 'ACTIVE') {
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              🟢 ACTIVO
                            </span>
                          } @else {
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              ⛔ {{ tok.status }}
                            </span>
                          }
                        </div>
                        <div class="text-[11px] text-slate-500">
                          Emitido: {{ tok.issuedAt | date:'dd/MM/yyyy HH:mm' }}
                          @if (tok.lastUsedAt) {
                            · Último latido: <strong>{{ tok.lastUsedAt | date:'dd/MM/yyyy HH:mm' }}</strong>
                          } @else {
                            · Sin latidos aún
                          }
                        </div>
                        @if (tok.deviceFingerprint) {
                          <div class="text-[10px] font-mono text-slate-400">
                            Equipo: {{ tok.deviceFingerprint }}
                          </div>
                        }
                        @if (tok.revokeReason) {
                          <div class="text-[10px] text-rose-700">
                            Motivo revocación: {{ tok.revokeReason }}{{ tok.revokedBy ? ' (' + tok.revokedBy + ')' : '' }}
                          </div>
                        }
                      </div>

                      @if (tok.status === 'ACTIVE' && roleService.canEnrollTelemetry()) {
                        <button
                          type="button"
                          (click)="revokeToken(tok)"
                          [disabled]="revokingTokenId() === tok.id"
                          class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-bold shrink-0 cursor-pointer transition-colors">
                          {{ revokingTokenId() === tok.id ? 'Revocando...' : '⛔ Revocar Token' }}
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class TelemetryEnrollModalComponent implements OnChanges, OnDestroy {
  readonly roleService = inject(RoleService);
  private readonly issueTicketUC = inject(IssueDeviceEnrollmentTicketUseCase);
  private readonly getTokensUC = inject(GetActivoDeviceTokensUseCase);
  private readonly revokeTokenUC = inject(RevokeDeviceTokenUseCase);

  @Input() target: TelemetryEnrollTarget | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() tokenChanged = new EventEmitter<void>();
  @Output() notify = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  ticket = signal<DeviceEnrollmentTicket | null>(null);
  qrDataUrl = signal<string | null>(null);
  tokens = signal<TelemetryDeviceToken[]>([]);
  issuing = signal(false);
  loadingTokens = signal(false);
  revokingTokenId = signal<string | null>(null);
  remainingSeconds = signal(0);

  private countdownHandle: ReturnType<typeof setInterval> | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['target']) {
      this.clearCountdown();
      this.ticket.set(null);
      this.qrDataUrl.set(null);
      this.tokens.set([]);
      this.remainingSeconds.set(0);

      if (this.target) {
        this.loadTokens();
        if (this.roleService.canEnrollTelemetry()) {
          this.generateTicket();
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.clearCountdown();
  }

  onBackdropClick(): void {
    this.close.emit();
  }

  loadTokens(): void {
    if (!this.target) return;
    this.loadingTokens.set(true);
    this.getTokensUC.execute(this.target.id).subscribe({
      next: (list) => {
        this.tokens.set(list);
        this.loadingTokens.set(false);
      },
      error: () => {
        this.loadingTokens.set(false);
      }
    });
  }

  generateTicket(): void {
    if (!this.target) return;
    this.issuing.set(true);
    this.clearCountdown();

    this.issueTicketUC.execute(this.target.id).subscribe({
      next: async (issued) => {
        this.ticket.set(issued);
        try {
          const url = await QRCode.toDataURL(issued.qrPayload, { width: 220, margin: 1 });
          this.qrDataUrl.set(url);
        } catch {
          this.qrDataUrl.set(null);
        }
        this.startCountdown(issued.expiresAt);
        this.issuing.set(false);
      },
      error: (err) => {
        this.issuing.set(false);
        this.notify.emit({
          type: 'error',
          message: err?.error?.message || 'No fue posible generar el ticket QR de enrolamiento.'
        });
      }
    });
  }

  revokeToken(tok: TelemetryDeviceToken): void {
    this.revokingTokenId.set(tok.id);
    this.revokeTokenUC.execute(tok.id, 'REVOCADO_DESDE_PORTAL').subscribe({
      next: () => {
        this.revokingTokenId.set(null);
        this.notify.emit({
          type: 'success',
          message: `Token ${tok.tokenPrefix}… revocado correctamente.`
        });
        this.loadTokens();
        this.tokenChanged.emit();
      },
      error: (err) => {
        this.revokingTokenId.set(null);
        this.notify.emit({
          type: 'error',
          message: err?.error?.message || 'Error al revocar token.'
        });
      }
    });
  }

  copyText(text: string, successMessage: string): void {
    if (!navigator?.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      this.notify.emit({ type: 'success', message: successMessage });
    });
  }

  formatCountdown(totalSec: number): string {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  private startCountdown(expiresAtIso: string): void {
    const targetMs = new Date(expiresAtIso).getTime();
    const tick = () => {
      const diff = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      this.remainingSeconds.set(diff);
      if (diff <= 0) {
        this.clearCountdown();
      }
    };
    tick();
    this.countdownHandle = setInterval(tick, 1000);
  }

  private clearCountdown(): void {
    if (this.countdownHandle !== null) {
      clearInterval(this.countdownHandle);
      this.countdownHandle = null;
    }
  }
}
