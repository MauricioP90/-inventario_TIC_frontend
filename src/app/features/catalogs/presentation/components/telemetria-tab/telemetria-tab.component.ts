import { Component, OnInit, inject, signal, computed, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TipoActivo } from '../../../domain/models/tipo-activo.model';
import { GetAllTiposUseCase } from '../../../application/use-cases/get-all-tipos.use-case';
import { UpdateTipoUseCase } from '../../../application/use-cases/update-tipo.use-case';
import {
  ActivoTelemetryLog,
  ControversyResolutionType,
  ResolveControversyDto
} from '../../../../inventory/domain/models/telemetry.model';
import {
  GetTelemetryOverviewUseCase,
  ResolveTelemetryControversyUseCase,
  UpdateTelemetrySettingsUseCase
} from '../../../../inventory/application/use-cases/telemetry.use-cases';
import { Cargo } from '../../../../responsables/domain/models/cargo.model';
import { GetAllCargosUseCase } from '../../../../responsables/application/use-cases/get-all-cargos.use-case';
import {
  CONTROVERSY_RESOLUTION_LABELS,
  ResolveControversyModalComponent
} from './resolve-controversy-modal.component';
import { TelemetryFleetTableComponent } from './telemetry-fleet-table.component';

@Component({
  selector: 'app-telemetria-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, ResolveControversyModalComponent, TelemetryFleetTableComponent],
  templateUrl: './telemetria-tab.component.html'
})
export class TelemetriaTabComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly getAllTiposUC = inject(GetAllTiposUseCase);
  private readonly updateTipoUC = inject(UpdateTipoUseCase);
  private readonly getTelemetryOverviewUC = inject(GetTelemetryOverviewUseCase);
  private readonly updateTelemetrySettingsUC = inject(UpdateTelemetrySettingsUseCase);
  private readonly resolveControversyUC = inject(ResolveTelemetryControversyUseCase);
  private readonly getAllCargosUC = inject(GetAllCargosUseCase);

  @Output() showToast = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  tipos = signal<TipoActivo[]>([]);
  cargos = signal<Cargo[]>([]);
  controversies = signal<ActivoTelemetryLog[]>([]);
  latestByActivo = signal<Record<string, ActivoTelemetryLog>>({});
  loading = signal(true);
  savingSettings = signal(false);
  togglingTipoId = signal<string | null>(null);

  // Modal y Filtro de Cargos
  showCargoModal = signal(false);
  searchCargoTerm = signal('');

  // Paginación, Sub-tabs y Resolución de Controversias de Ubicación
  controversyTab = signal<'PENDIENTE' | 'HISTORIAL'>('PENDIENTE');
  controversySearchTerm = signal('');
  controversyPageSize = signal(10);
  controversyCurrentPage = signal(1);
  controversyToResolve = signal<ActivoTelemetryLog | null>(null);
  resolvingControversy = signal(false);

  toleranceKm = 1.5;
  cooldownHours = 12;
  alertsEnabled = true;
  whatsappEnabled = true;
  whatsappNotifyCustodian = true;
  whatsappCargoIds = signal<string[]>([]);
  adminPassword = '';
  confirmAdminPassword = '';
  hasAdminPassword = signal(true);
  showAdminPassword = signal(false);

  monitoredTypesCount = computed(() => this.tipos().filter(t => t.admiteTelemetria).length);
  selectedCargosCount = computed(() => this.whatsappCargoIds().length);
  filteredCargos = computed(() => {
    const term = this.searchCargoTerm().toLowerCase().trim();
    return this.cargos().filter(c => !term || c.nombre.toLowerCase().includes(term));
  });

  openControversiesCount = computed(() =>
    this.controversies().filter(c => !c.resolutionStatus || c.resolutionStatus === 'PENDIENTE').length
  );

  resolvedControversiesCount = computed(() =>
    this.controversies().filter(c => c.resolutionStatus === 'RESUELTA' || c.resolutionStatus === 'DESCARTADA').length
  );

  filteredControversies = computed(() => {
    const tab = this.controversyTab();
    const term = this.controversySearchTerm().toLowerCase().trim();
    const list = this.controversies().filter(item => {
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

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.getAllTiposUC.execute().subscribe({
      next: (tipos) => {
        this.tipos.set(tipos);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });

    this.getAllCargosUC.execute().subscribe({
      next: (cargos) => {
        this.cargos.set(cargos.filter(c => c.estado === 'ACTIVO'));
      },
      error: () => {}
    });

    this.getTelemetryOverviewUC.execute().subscribe({
      next: (overview) => {
        if (overview.settings) {
          this.toleranceKm = overview.settings.toleranceKm;
          this.cooldownHours = overview.settings.cooldownHours;
          this.alertsEnabled = overview.settings.alertsEnabled;
          this.whatsappEnabled = overview.settings.whatsappEnabled !== undefined ? overview.settings.whatsappEnabled : true;
          this.whatsappNotifyCustodian = overview.settings.whatsappNotifyCustodian !== undefined ? overview.settings.whatsappNotifyCustodian : true;
          this.whatsappCargoIds.set(overview.settings.whatsappCargoIds || []);
          this.hasAdminPassword.set(overview.settings.hasAdminPassword ?? true);
          this.adminPassword = '';
          this.confirmAdminPassword = '';
        }
        this.controversies.set(overview.recentControversies || []);
        this.latestByActivo.set(overview.latestByActivo || {});
      }
    });
  }

  saveSettings(): void {
    const newPass = this.adminPassword.trim();
    if (newPass.length > 0 && newPass !== this.confirmAdminPassword.trim()) {
      this.showToast.emit({
        type: 'error',
        message: 'La nueva clave de administración TI y su confirmación no coinciden.'
      });
      return;
    }

    this.savingSettings.set(true);
    const payload: any = {
      toleranceKm: Number(this.toleranceKm),
      cooldownHours: Number(this.cooldownHours),
      alertsEnabled: Boolean(this.alertsEnabled),
      whatsappEnabled: Boolean(this.whatsappEnabled),
      whatsappNotifyCustodian: Boolean(this.whatsappNotifyCustodian),
      whatsappCargoIds: this.whatsappCargoIds()
    };

    if (newPass.length > 0) {
      payload.adminPassword = newPass;
    }

    this.updateTelemetrySettingsUC.execute(payload).subscribe({
      next: (updated) => {
        this.toleranceKm = updated.toleranceKm;
        this.cooldownHours = updated.cooldownHours;
        this.alertsEnabled = updated.alertsEnabled;
        this.whatsappEnabled = updated.whatsappEnabled ?? true;
        this.whatsappNotifyCustodian = updated.whatsappNotifyCustodian ?? true;
        this.whatsappCargoIds.set(updated.whatsappCargoIds || []);
        this.hasAdminPassword.set(updated.hasAdminPassword ?? true);
        this.adminPassword = '';
        this.confirmAdminPassword = '';
        this.savingSettings.set(false);
        this.showToast.emit({
          type: 'success',
          message: `Configuración de geocerca, alertas y clave técnica guardada con éxito.`
        });
      },
      error: (err) => {
        this.savingSettings.set(false);
        this.showToast.emit({
          type: 'error',
          message: err?.error?.message || 'Error al guardar los parámetros de geocerca'
        });
      }
    });
  }

  isCargoSelected(cargoId: string): boolean {
    return this.whatsappCargoIds().includes(cargoId);
  }

  toggleCargo(cargoId: string): void {
    this.whatsappCargoIds.update(current => {
      if (current.includes(cargoId)) {
        return current.filter(id => id !== cargoId);
      } else {
        return [...current, cargoId];
      }
    });
  }

  selectAllCargos(): void {
    this.whatsappCargoIds.set(this.cargos().map(c => c.id));
  }

  clearCargos(): void {
    this.whatsappCargoIds.set([]);
  }

  toggleTipoTelemetria(tipo: TipoActivo): void {
    const newValue = !tipo.admiteTelemetria;
    this.togglingTipoId.set(tipo.id);

    this.updateTipoUC.execute(tipo.id, { admiteTelemetria: newValue }).subscribe({
      next: (updated) => {
        this.tipos.update(list => list.map(t => (t.id === tipo.id ? updated : t)));
        this.togglingTipoId.set(null);
        this.showToast.emit({
          type: 'success',
          message: `Telemetría GPS ${newValue ? 'habilitada' : 'deshabilitada'} para "${tipo.nombre}"`
        });
      },
      error: (err) => {
        this.togglingTipoId.set(null);
        this.showToast.emit({
          type: 'error',
          message: err?.error?.message || 'Error al actualizar el soporte de telemetría'
        });
      }
    });
  }

  onControversySearchChange(term: string): void {
    this.controversySearchTerm.set(term);
    this.controversyCurrentPage.set(1);
  }

  onControversyPageSizeChange(size: number): void {
    this.controversyPageSize.set(size);
    this.controversyCurrentPage.set(1);
  }

  prevControversyPage(): void {
    if (this.controversyCurrentPage() > 1) {
      this.controversyCurrentPage.update(p => p - 1);
    }
  }

  nextControversyPage(): void {
    if (this.controversyCurrentPage() < this.controversyTotalPages()) {
      this.controversyCurrentPage.update(p => p + 1);
    }
  }

  onControversyTabChange(tab: 'PENDIENTE' | 'HISTORIAL'): void {
    this.controversyTab.set(tab);
    this.controversyCurrentPage.set(1);
  }

  openResolveModal(item: ActivoTelemetryLog): void {
    this.controversyToResolve.set(item);
  }

  confirmResolveControversy(dto: ResolveControversyDto): void {
    const target = this.controversyToResolve();
    if (!target) return;
    this.resolvingControversy.set(true);
    this.resolveControversyUC.execute(target.id, dto).subscribe({
      next: (res) => {
        this.resolvingControversy.set(false);
        this.controversyToResolve.set(null);
        const closedMsg =
          res.additionalClosedCount > 1
            ? `Se cerraron ${res.additionalClosedCount} alerta(s) abierta(s) de ${target.placa}.`
            : `Controversia de ${target.placa} marcada como ${dto.resolutionStatus || 'RESUELTA'}.`;
        this.showToast.emit({ type: 'success', message: closedMsg });
        this.loadData();
      },
      error: (err) => {
        this.resolvingControversy.set(false);
        this.showToast.emit({
          type: 'error',
          message: err?.error?.message || 'Error al cerrar la controversia GPS.'
        });
      }
    });
  }

  goToRegularizeMovement(item: ActivoTelemetryLog): void {
    this.router.navigate(['/movements'], { queryParams: { new: '1', search: item.placa } });
  }

  getResolutionLabel(type?: ControversyResolutionType | null): string {
    if (!type) return 'Resuelta';
    return CONTROVERSY_RESOLUTION_LABELS[type] || type;
  }
}

