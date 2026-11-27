import { Component, Input, Output, EventEmitter, signal, inject, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CreateActivoUseCase } from '../../../features/inventory/application/use-cases/create-activo.use-case';
import { GetAllResponsablesUseCase } from '../../../features/responsables/application/use-cases/get-all-responsables.use-case';
import { GetActivoMetadataUseCase } from '../../../features/inventory/application/use-cases/get-activo-metadata.use-case';
import { Responsable } from '../../../features/responsables/domain/models/responsable.model';
import { Activo, ActivoMetadata } from '../../../features/inventory/domain/models/activo.model';
import { ActivoRepository } from '../../../features/inventory/domain/repositories/activo.repository';
import { Location } from '../../../features/locations/domain/models/location.model';
import { GetAllLocationsUseCase } from '../../../features/locations/application/use-cases/get-all-locations.use-case';
import { UpdateActivoUseCase } from '../../../features/inventory/application/use-cases/update-activo.use-case';
import { MaintenanceUseCases } from '../../../features/maintenance/application/use-cases/maintenance.use-cases';
import { RoleService } from '../../../core/auth/services/role.service';
import { Area } from '../../../features/responsables/domain/models/area.model';
import { GetAllAreasUseCase } from '../../../features/responsables/application/use-cases/get-all-areas.use-case';
import { GetAllModelosUseCase } from '../../../features/catalogs/application/use-cases/get-all-modelos.use-case';
import { ModeloActivo } from '../../../features/catalogs/domain/models/modelo-activo.model';
import { InstallActivoSoftwareUseCase } from '../../../features/catalogs/application/use-cases/software.use-cases';
import { ActivoFacturaSectionComponent } from './activo-components/activo-factura-section.component';
import { ActivoMaintenanceTriggerComponent } from './activo-components/activo-maintenance-trigger.component';
import { ActivoHistorySectionComponent } from './activo-components/activo-history-section.component';
import { ActivoSoftwareSectionComponent, PreSelectedApp } from './activo-components/activo-software-section.component';

@Component({
  selector: 'app-add-activo-drawer',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ActivoFacturaSectionComponent,
    ActivoMaintenanceTriggerComponent,
    ActivoHistorySectionComponent,
    ActivoSoftwareSectionComponent
  ],
  templateUrl: './add-activo-drawer.component.html',
  styles: []
})
export class AddActivoDrawerComponent implements OnInit {
  private updateActivoUseCase = inject(UpdateActivoUseCase);
  private createActivoUseCase = inject(CreateActivoUseCase);
  private getResponsablesUC = inject(GetAllResponsablesUseCase);
  private getMetadataUC = inject(GetActivoMetadataUseCase);
  private getLocationsUC = inject(GetAllLocationsUseCase);
  private activoRepo = inject(ActivoRepository);
  private maintenanceUsecases = inject(MaintenanceUseCases);
  public roleService = inject(RoleService);
  private getAllAreasUC = inject(GetAllAreasUseCase);
  private getAllModelosUC = inject(GetAllModelosUseCase);

  isAdmin = computed(() => this.roleService.isAdmin());
  modelosDisponibles = signal<ModeloActivo[]>([]);
  selectedMarca = signal('');

  marcasDisponibles = computed<string[]>(() => {
    const list = this.modelosDisponibles().map(m => m.marca.trim());
    return Array.from(new Set(list)).sort((a, b) => a.localeCompare(b));
  });

  modelosDisponiblesParaMarca = computed<ModeloActivo[]>(() => {
    const sm = this.selectedMarca().trim().toLowerCase();
    if (!sm) return [];
    return this.modelosDisponibles().filter(
      m => m.marca.trim().toLowerCase() === sm
    );
  });

  isMarcaEnCatalogo = computed<boolean>(() => {
    if (!this.marca) return false;
    return this.marcasDisponibles().some(m => m.toLowerCase() === this.marca.toLowerCase());
  });

  isModeloEnCatalogo = computed<boolean>(() => {
    if (!this.modelo) return false;
    return this.modelosDisponiblesParaMarca().some(m => m.modelo.toLowerCase() === this.modelo.toLowerCase());
  });

  selectedTipoId = signal<string>('');

  admiteSoftware = computed<boolean>(() => {
    if (this.activo?.tipoActivo?.admiteSoftware !== undefined) {
      return !!this.activo.tipoActivo.admiteSoftware;
    }
    const currentTipoId = this.selectedTipoId() || this.tipo || this.activo?.tipoActivoId;
    if (!currentTipoId) return false;
    const match = this.metadata()?.types.find(t => t.id === currentTipoId);
    return !!match?.admiteSoftware;
  });

  // Maintenance fields for auto-creating a report
  maintModalidad = 'INTERNO';
  maintTipo = 'PREVENTIVO';
  maintCostoEstimado?: number;
  maintTecnicoResponsable = '';

  // Maintenance history
  maintHistory = signal<any[]>([]);

  // Audit history & justification
  justification = '';
  auditHistory = signal<any[]>([]);

  @Input() open = false;
  @Input() set activo(val: Activo | null) {
    this._activo = val;
    if (val) {
      this.populateForm(val);
      this.loadMaintHistory(val.id);
      this.loadAuditHistory(val.id);
    } else {
      this.resetForm();
      this.maintHistory.set([]);
      this.auditHistory.set([]);
    }
  }
  get activo() { return this._activo; }
  private _activo: Activo | null = null;

  loadMaintHistory(activoId: string) {
    this.maintenanceUsecases.getHistory(activoId).subscribe({
      next: (history) => this.maintHistory.set(history || []),
      error: (err) => console.error("Error loading maintenance history", err)
    });
  }

  loadAuditHistory(activoId: string) {
    this.activoRepo.getAuditHistory(activoId).subscribe({
      next: (history) => this.auditHistory.set(history || []),
      error: (err) => console.error("Error loading audit history", err)
    });
  }

  @Output() openChange = new EventEmitter<boolean>();
  @Output() saved = new EventEmitter<string>();

  responsibles = signal<Responsable[]>([]);
  locations = signal<Location[]>([]);
  areas = signal<Area[]>([]);
  metadata = signal<ActivoMetadata | null>(null);

  locationMap = computed(() => {
    return this.locations().reduce((acc, curr) => ({ ...acc, [curr.id]: curr }), {} as Record<string, any>);
  });

  saving = signal(false);
  facturaUrl = signal<string | null>(null);

  private installSoftwareUC = inject(InstallActivoSoftwareUseCase);
  preSelectedSoftware: PreSelectedApp[] = [];

  tipo = '';
  marca = '';
  modelo = '';
  serial = '';
  placa = '';
  estado = '';
  locationId = '';
  responsibleId = '';
  areaId = '';
  fechaIngreso = '';
  precioCompra: number | null = null;
  fileName = '';
  toast = signal<{ type: 'success' | 'error', message: string } | null>(null);

  ngOnInit() {
    this.loadData();
  }

  private loadData() {
    this.getResponsablesUC.execute().subscribe(resps => this.responsibles.set(resps));
    this.getMetadataUC.execute().subscribe(meta => this.metadata.set(meta));
    this.getLocationsUC.execute().subscribe(locs => this.locations.set(locs));
    this.getAllAreasUC.execute().subscribe(areas => this.areas.set(areas));
  }

  getAvailableAreas(): Area[] {
    const loc = this.locations().find(l => l.id === this.locationId);
    return loc?.areas || [];
  }

  onLocationChange() {
    const available = this.getAvailableAreas();
    if (available.length > 0) {
      const isValid = available.some(a => a.id === this.areaId);
      if (!isValid) {
        this.areaId = available[0].id;
      }
    } else {
      this.areaId = '8b8b9c8c-1e2a-43cf-8a27-024848bb0000'; // NO APLICA
    }
  }

  private populateForm(a: Activo) {
    this.tipo = a.tipoActivoId;
    this.selectedTipoId.set(a.tipoActivoId);
    this.marca = a.marca;
    this.modelo = a.modelo;
    this.serial = a.serial;
    this.placa = a.placa;
    this.estado = a.estado;
    this.locationId = a.locationId;
    this.responsibleId = a.responsibleId;
    this.areaId = a.areaId || '8b8b9c8c-1e2a-43cf-8a27-024848bb0000';
    this.precioCompra = a.precioCompra ?? null;
    if (a.fechaIngreso) {
      const d = new Date(a.fechaIngreso);
      this.fechaIngreso = d.toISOString().split('T')[0];
    }
    this.facturaUrl.set(a.facturaUrl || null);
    this.fileName = a.facturaUrl ? 'Factura cargada' : '';
    this.onTipoChange();
  }

  onTipoChange() {
    this.selectedTipoId.set(this.tipo);
    this.selectedMarca.set('');
    this.marca = '';
    this.modelo = '';
    if (!this.admiteSoftware()) {
      this.preSelectedSoftware = [];
    }
    if (this.tipo) {
      this.getAllModelosUC.execute(this.tipo).subscribe({
        next: (mods) => {
          const activos = mods.filter(m => m.estado === 'ACTIVO');
          this.modelosDisponibles.set(activos);
          if (this.activo) {
            this.marca = this.activo.marca || '';
            this.selectedMarca.set(this.activo.marca || '');
            this.modelo = this.activo.modelo || '';
          } else {
            const marcas = Array.from(new Set(activos.map(m => m.marca.trim()))).sort();
            if (marcas.length === 1) {
              this.onMarcaSelected(marcas[0]);
            }
          }
        },
        error: () => this.modelosDisponibles.set([])
      });
    } else {
      this.modelosDisponibles.set([]);
    }
  }

  onMarcaSelected(nuevaMarca: string) {
    this.marca = nuevaMarca;
    this.selectedMarca.set(nuevaMarca);
    const disponibles = this.modelosDisponiblesParaMarca();
    if (disponibles.length === 1 && !this.activo) {
      this.modelo = disponibles[0].modelo;
    } else if (!disponibles.some(m => m.modelo.toLowerCase() === (this.modelo || '').toLowerCase())) {
      this.modelo = '';
    }
  }

  close() {
    this.openChange.emit(false);
    this.toast.set(null);
    if (!this.activo) {
      this.resetForm();
    }
  }

  handleSave() {
    this.toast.set(null);
    if (this.getAvailableAreas().length === 0) {
      this.areaId = '8b8b9c8c-1e2a-43cf-8a27-024848bb0000';
    }

    if (!this.tipo || !this.marca || !this.modelo || !this.serial || !this.placa || !this.estado || !this.locationId || !this.responsibleId || !this.areaId || !this.fechaIngreso) {
      this.toast.set({ type: 'error', message: 'Por favor completa todos los campos obligatorios.' });
      return;
    }

    const placaRegex = /^\d{4}-\d{6}$/;
    if (!placaRegex.test(this.placa)) {
      this.toast.set({ type: 'error', message: 'La placa debe cumplir el formato 0000-000000 (4 números - 6 números).' });
      return;
    }

    // Validación de Inactivación con SIM Cards vinculadas
    if (this.activo && this.estado === 'BAJA' && this.activo.simCards && this.activo.simCards.length > 0) {
      const numeros = this.activo.simCards.map(s => s.numero || s.iccid).join(', ');
      this.toast.set({
        type: 'error',
        message: `No se puede inactivar o dar de baja el activo porque tiene ${this.activo.simCards.length} tarjeta(s) SIM vinculada(s) (${numeros}). Primero debes desvincular las tarjetas SIM.`
      });
      return;
    }

    // Validación de Auditoría Obligatoria
    if (this.activo) {
      const facturaChanged = this.facturaUrl() !== (this.activo.facturaUrl || null);
      const precioChanged = (this.precioCompra ?? null) !== (this.activo.precioCompra ?? null);
      if ((facturaChanged || precioChanged) && !this.justification.trim()) {
        this.toast.set({ type: 'error', message: 'Se requiere ingresar una justificación de auditoría obligatoria para modificar la factura o precio.' });
        return;
      }
    }

    this.saving.set(true);
    const payload = {
      tipoActivoId: this.tipo,
      marca: this.marca,
      modelo: this.modelo,
      serial: this.serial,
      placa: this.placa,
      estado: this.estado as any,
      locationId: this.locationId,
      responsibleId: this.responsibleId,
      areaId: this.areaId,
      fechaIngreso: this.fechaIngreso,
      facturaUrl: this.facturaUrl() ?? undefined,
      precioCompra: this.precioCompra ?? undefined,
      justification: this.justification || undefined,
      changedByUser: this.roleService.userName() || 'Usuario Autenticado',
      ...(this.estado === 'MANTENIMIENTO' && {
        maintenanceModalidad: this.maintModalidad,
        maintenanceTipo: this.maintTipo,
        maintenanceCostoEstimado: this.maintCostoEstimado,
        maintenanceTecnicoResponsable: this.maintTecnicoResponsable
      })
    };
    const current = this.activo;
    const request$ = current
      ? this.updateActivoUseCase.execute(current.placa, payload)
      : this.createActivoUseCase.execute(payload);
    request$.subscribe({
      next: (savedActivo: Activo) => {
        // Si fue una creación y se pre-seleccionaron aplicativos de software
        if (!current && this.preSelectedSoftware.length > 0 && savedActivo?.id) {
          const installObservables = this.preSelectedSoftware.map(app =>
            this.installSoftwareUC.execute(savedActivo.id, {
              softwareVersionId: app.versionId,
              licencia: app.licencia,
              observaciones: app.observaciones || 'Instalación inicial en registro de activo'
            })
          );

          forkJoin(installObservables).subscribe({
            next: () => {
              this.finishSave(savedActivo.placa, `${this.preSelectedSoftware.length} aplicativo(s) instalado(s)`);
            },
            error: (err) => {
              console.error('Error al vincular aplicativos iniciales:', err);
              this.finishSave(savedActivo.placa, 'Activo creado, pero hubo un detalle al vincular algunos aplicativos');
            }
          });
          return;
        }

        this.finishSave(savedActivo?.placa || this.placa);
      },
      error: (err: any) => {
        this.saving.set(false);
        const msg = err.error?.message || 'Error inesperado.';
        this.toast.set({ type: 'error', message: msg });
      }
    });
  }

  private finishSave(savedPlaca: string, extraNote?: string) {
    this.saving.set(false);
    const baseMsg = `Activo "${savedPlaca}" ${this.activo ? 'actualizado' : 'guardado'} exitosamente.`;
    const fullMsg = extraNote ? `${baseMsg} (${extraNote})` : baseMsg;
    this.toast.set({ type: 'success', message: fullMsg });
    const saved = savedPlaca;
    this.justification = '';
    this.preSelectedSoftware = [];
    if (!this.activo) this.resetForm();
    setTimeout(() => {
      this.toast.set(null);
      this.close();
      this.saved.emit(saved);
    }, 1500);
  }

  onPlacaInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    this.placa = digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
    input.value = this.placa;
  }

  private resetForm() {
    this.tipo = '';
    this.selectedTipoId.set('');
    this.preSelectedSoftware = [];
    this.marca = '';
    this.modelo = '';
    this.serial = '';
    this.placa = '';
    this.estado = 'DISPONIBLE';
    this.locationId = '';
    this.responsibleId = '';
    this.areaId = '';
    this.fechaIngreso = '';
    this.precioCompra = null;
    this.fileName = '';
    this.facturaUrl.set(null);
    this.justification = '';
    this.toast.set(null);
    this.maintModalidad = 'INTERNO';
    this.maintTipo = 'PREVENTIVO';
    this.maintCostoEstimado = undefined;
    this.maintTecnicoResponsable = '';
    this.maintHistory.set([]);
    this.auditHistory.set([]);
    this.modelosDisponibles.set([]);
    this.selectedMarca.set('');
  }
}
