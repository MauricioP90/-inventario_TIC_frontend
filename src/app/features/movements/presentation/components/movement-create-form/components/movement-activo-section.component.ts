import { Component, Input, Output, EventEmitter, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '../../../../../locations/domain/models/location.model';
import { Responsable } from '../../../../../responsables/domain/models/responsable.model';
import { Activo } from '../../../../../inventory/domain/models/activo.model';
import { Movement, MOVEMENT_TYPE_LABELS } from '../../../../domain/models/movement.model';
import { Area } from '../../../../../responsables/domain/models/area.model';
import { RoleService } from '../../../../../../core/auth/services/role.service';

@Component({
  selector: 'app-movement-activo-section',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './movement-activo-section.component.html'
})
export class MovementActivoSectionComponent {
  private roleService = inject(RoleService);

  @Input() set locations(val: Location[]) { this._locations.set(val || []); }
  @Input() set responsables(val: Responsable[]) { this._responsables.set(val || []); }
  @Input() set activos(val: Activo[]) { this._activos.set(val || []); }
  @Input() set movements(val: Movement[]) { this._movements.set(val || []); }

  @Input() set movementType(val: string) { this._movementType.set(val || ''); }
  @Input() set selectedActivos(val: Activo[]) { this._selectedActivos.set(val || []); }
  @Input() set originId(val: string) { this._originId.set(val || ''); }
  @Input() set destinationId(val: string) { 
    this._destinationId.set(val || '');
    if (val) {
      const loc = this._locations().find(l => l.id === val);
      if (loc) {
        this.selectedDestination.set(loc);
        this.destinationSearchQuery.set(loc.nombre);
      }
    } else {
      this.selectedDestination.set(null);
      this.destinationSearchQuery.set('');
    }
  }
  @Input() set destinationAreaId(val: string) { this._destinationAreaId.set(val || ''); }
  @Input() set responsibleId(val: string) { this._responsibleId.set(val || ''); }

  @Output() movementTypeChange = new EventEmitter<string>();
  @Output() selectedActivosChange = new EventEmitter<Activo[]>();
  @Output() originIdChange = new EventEmitter<string>();
  @Output() destinationIdChange = new EventEmitter<string>();
  @Output() destinationAreaIdChange = new EventEmitter<string>();
  @Output() responsibleIdChange = new EventEmitter<string>();
  @Output() recipientAdded = new EventEmitter<string>();

  _locations = signal<Location[]>([]);
  _responsables = signal<Responsable[]>([]);
  _activos = signal<Activo[]>([]);
  _movements = signal<Movement[]>([]);

  _movementType = signal('');
  _selectedActivos = signal<Activo[]>([]);
  _originId = signal('');
  _destinationId = signal('');
  _destinationAreaId = signal('');
  _responsibleId = signal('');

  searchQuery = signal('');
  destinationSearchQuery = signal('');
  showDestinationDropdown = signal(false);
  selectedDestination = signal<Location | null>(null);
  isLoadingPlaca = signal(false);

  readonly movementTypes = Object.entries(MOVEMENT_TYPE_LABELS);
  readonly singleAssetMovementTypes = ['HURTO_PERDIDA'];

  isSingleAssetMode = computed(() => {
    return this.singleAssetMovementTypes.includes(this._movementType());
  });

  maxAllowedActivos = computed(() => {
    return this.isSingleAssetMode() ? 1 : 10;
  });

  originLocationName = computed(() => {
    const list = this._selectedActivos();
    if (list.length > 0) {
      return list[0]?.location?.nombre || 'Sede N/A';
    }
    return 'Se cargará automáticamente...';
  });

  originResponsibleName = computed(() => {
    const list = this._selectedActivos();
    if (list.length > 0) {
      const names = Array.from(new Set(list.map(a => a.responsible?.nombre).filter(Boolean)));
      if (names.length === 0) return 'Sin custodio asignado';
      if (names.length === 1) return names[0] as string;
      return `${names[0]} (+${names.length - 1} más)`;
    }
    return 'Sin custodio asignado';
  });

  hasEquipmentInMaintenance = computed(() => {
    return this._selectedActivos().some(a => a.estado === 'MANTENIMIENTO');
  });

  filteredDestinations = computed(() => {
    const term = this.destinationSearchQuery().toLowerCase().trim();
    const origin = this._originId();
    const isMaintenance = this.hasEquipmentInMaintenance();
    const mType = this._movementType();

    let todos = this._locations().filter(loc => loc.estado === 'ACTIVO');
    const isBodegaType = (tipo?: string) => tipo === 'PUNTO_TI' || tipo === 'BODEGA';

    if (mType === 'ENVIO_PROVEEDOR') {
      todos = todos.filter(loc => loc.tipo === 'PROVEEDOR');
    } else if (mType === 'RETORNO_PROVEEDOR') {
      todos = todos.filter(loc => isBodegaType(loc.tipo));
    } else if (mType === 'TRASLADO_REGIONAL' && isMaintenance) {
      todos = todos.filter(loc => isBodegaType(loc.tipo));
    } else if (isMaintenance) {
      const originType = this._locations().find(loc => loc.id === origin)?.tipo;
      if (originType === 'PROVEEDOR') {
        todos = todos.filter(loc => isBodegaType(loc.tipo));
      } else {
        todos = todos.filter(loc => isBodegaType(loc.tipo) || loc.tipo === 'PROVEEDOR');
      }
    }

    if (!term) return todos;
    return todos.filter(loc =>
      loc.nombre.toLowerCase().includes(term) ||
      loc.code.toLowerCase().includes(term)
    );
  });

  filteredResponsiblesForDestination = computed(() => {
    const dest = this.selectedDestination();
    const all = this._responsables().filter(r => r.estado === 'ACTIVO');
    if (!dest) return [];

    let assigned = all.filter(r => r.locationIds?.includes(dest.id));
    const areaId = this._destinationAreaId();
    if (areaId && areaId !== '8b8b9c8c-1e2a-43cf-8a27-024848bb0000' && this._movementType() !== 'TRASLADO_AREA') {
      assigned = assigned.filter(r => r.area?.id === areaId);
    }
    return assigned;
  });

  filteredActivos = computed(() => {
    const term = this.searchQuery().toLowerCase().trim();
    const activeMovementActivoIds = new Set<string>();
    this._movements().forEach(m => {
      if (m.status === 'PENDING' || m.status === 'EN_TRANSIT') {
        m.activoIds.forEach((id: string) => activeMovementActivoIds.add(id));
      }
    });

    const selectedIds = new Set(this._selectedActivos().map(a => a.id));

    const todos = this._activos().filter(a =>
      a.estado !== 'BAJA' &&
      a.estado !== 'RECHAZADO' &&
      a.estado !== 'EN_TRANSITO' &&
      !activeMovementActivoIds.has(a.id) &&
      !selectedIds.has(a.id)
    );

    if (!term) return todos;
    return todos.filter(a =>
      a.placa.toLowerCase().includes(term) ||
      (a.serial && a.serial.toLowerCase().includes(term)) ||
      (a.marca && a.marca.toLowerCase().includes(term)) ||
      (a.modelo && a.modelo.toLowerCase().includes(term))
    );
  });

  filteredMovementTypes = computed(() => {
    const list = this._selectedActivos();
    const activo = list.length > 0 ? list[0] : null;
    const canHurto = this.roleService.canRegisterHurto();
    const canApproveBaja = this.roleService.canApproveBaja();

    let types = this.movementTypes.filter(([key]) =>
      !['SIM_TRASLADO', 'SIM_ASIGNACION', 'SIM_CAMBIO', 'SIM_RETIRO', 'SIM_RETIRO_TOTAL', 'REINGRESO_SOPORTE', 'RETORNO_POR_RECHAZO'].includes(key)
    );

    if (!canHurto) {
      types = types.filter(([key]) => key !== 'HURTO_PERDIDA');
    }
    if (!canApproveBaja) {
      types = types.filter(([key]) => key !== 'BAJA_ACTIVO');
    }

    if (activo) {
      if (activo.estado === 'MANTENIMIENTO') {
        const loc = this._locations().find(l => l.id === activo.locationId);
        const originType = loc?.tipo;
        const isOriginBodega = originType === 'PUNTO_TI' || originType === 'BODEGA';

        if (originType === 'PROVEEDOR') {
          types = types.filter(([key]) => key === 'RETORNO_PROVEEDOR');
        } else if (isOriginBodega) {
          types = types.filter(([key]) => ['ENVIO_PROVEEDOR', 'TRASLADO_REGIONAL'].includes(key));
        } else {
          types = types.filter(([key]) => key === 'TRASLADO_REGIONAL');
        }
      } else {
        const loc = this._locations().find(l => l.id === activo.locationId);
        const originType = loc?.tipo;
        const isOriginBodega = originType === 'PUNTO_TI' || originType === 'BODEGA';
        if (isOriginBodega) {
          types = types.filter(([key]) => key !== 'RETORNO_PROVEEDOR');
        } else {
          types = types.filter(([key]) => key !== 'RETORNO_PROVEEDOR' && key !== 'ENVIO_PROVEEDOR');
        }
      }
    } else {
      types = types.filter(([key]) => !['RETORNO_PROVEEDOR', 'ENVIO_PROVEEDOR'].includes(key));
    }

    return types;
  });

  onMovementTypeChange(newType: string) {
    this._movementType.set(newType);
    this.movementTypeChange.emit(newType);

    this._destinationAreaId.set('');
    this.destinationAreaIdChange.emit('');

    if (newType === 'HURTO_PERDIDA' && this._selectedActivos().length > 1) {
      const firstOnly = this._selectedActivos().slice(0, 1);
      this._selectedActivos.set(firstOnly);
      this.selectedActivosChange.emit(firstOnly);
      alert('ℹ️ Se ajustó la lista al primer equipo: El reporte de Hurto o Pérdida requiere un denuncio policial individual por equipo.');
    }

    if (newType === 'TRASLADO_AREA' || newType === 'HURTO_PERDIDA') {
      const activo = this._selectedActivos()[0];
      if (activo) {
        const loc = activo.location || this._locations().find(l => l.id === (activo.locationId || (activo as any).location?.id));
        if (loc) {
          this.selectedDestination.set(loc);
          this.destinationSearchQuery.set(loc.nombre);
          this._destinationId.set(loc.id);
          this.destinationIdChange.emit(loc.id);
        }
        if (newType === 'HURTO_PERDIDA') {
          const currentRespId = activo.responsibleId || (activo as any).responsible?.id;
          if (currentRespId) {
            this._responsibleId.set(currentRespId);
            this.responsibleIdChange.emit(currentRespId);
          }
        }
      } else {
        this.clearDestinationSelection();
      }
    } else {
      this.clearDestinationSelection();
    }
  }

  onSearchInput(value: string) {
    this.searchQuery.set(value);
  }

  selectActivo(activo: Activo) {
    if (activo.estado === 'EN_TRANSITO' || (activo.estado as any) === 'EN_TRANSIT') {
      alert(`El equipo con placa "${activo.placa}" se encuentra actualmente EN TRÁNSITO y no puede ser seleccionado para un nuevo movimiento.`);
      return;
    }

    const newOriginId = activo.locationId || (activo as any).location?.id || '';
    const maxAllowed = this.maxAllowedActivos();

    if (this._selectedActivos().length >= maxAllowed) {
      if (maxAllowed === 1) {
        alert('⚠️ El reporte de Hurto o Pérdida solo permite 1 activo por denuncio policial.');
      } else {
        alert(`⚠️ Límite estricto de formato alcanzado:\n\nUn envío permite un máximo de ${maxAllowed} activos para garantizar que el Acta Oficial (GF-FO-29) quepa en una sola hoja carta.\n\nPara enviar más equipos, por favor genere una remesa adicional.`);
      }
      return;
    }

    if (this._selectedActivos().length > 0) {
      const currentOrigin = this._originId();
      if (currentOrigin && newOriginId && currentOrigin !== newOriginId) {
        const originLoc = this._locations().find(l => l.id === currentOrigin);
        const originName = originLoc?.nombre || 'la sede de origen seleccionada';
        const newName = activo.location?.nombre || (activo as any).location?.nombre || 'otra sede';
        alert(`⚠️ No se puede agregar este equipo:\n\nTodos los dispositivos del traslado deben pertenecer a la misma sede de origen ("${originName}").\n\nEl equipo con placa "${activo.placa}" está registrado en "${newName}".`);
        return;
      }

      if (this._selectedActivos().some(a => a.id === activo.id)) {
        return;
      }
    }

    const updatedList = [...this._selectedActivos(), activo];
    this._selectedActivos.set(updatedList);
    this.selectedActivosChange.emit(updatedList);
    this.searchQuery.set('');

    if (!this._originId()) {
      this._originId.set(newOriginId);
      this.originIdChange.emit(newOriginId);
    }

    const allowedKeys = this.filteredMovementTypes().map(([key]) => key);
    if (this._movementType() && !allowedKeys.includes(this._movementType())) {
      this._movementType.set('');
      this.movementTypeChange.emit('');
    }

    const mType = this._movementType();
    if ((mType === 'TRASLADO_AREA' || mType === 'HURTO_PERDIDA') && (activo.location || (activo as any).location || this._locations().find(l => l.id === newOriginId))) {
      const loc = activo.location || (activo as any).location || this._locations().find(l => l.id === newOriginId);
      if (loc) {
        this.selectedDestination.set(loc);
        this.destinationSearchQuery.set(loc.nombre);
        this._destinationId.set(loc.id);
        this.destinationIdChange.emit(loc.id);
      }
      if (mType === 'HURTO_PERDIDA') {
        const currentRespId = activo.responsibleId || (activo as any).responsible?.id || '';
        if (currentRespId) {
          this._responsibleId.set(currentRespId);
          this.responsibleIdChange.emit(currentRespId);
        }
      }
    } else {
      const dest = this.selectedDestination();
      if (dest) {
        const isSameAsOrigin = dest.id === newOriginId;
        const originType = this._locations().find(loc => loc.id === newOriginId)?.tipo;
        const isMaintenance = activo.estado === 'MANTENIMIENTO';
        let isInvalidForMaintenance = false;
        const isDestBodega = dest.tipo === 'PUNTO_TI' || dest.tipo === 'BODEGA';
        if (mType === 'ENVIO_PROVEEDOR') {
          isInvalidForMaintenance = dest.tipo !== 'PROVEEDOR';
        } else if (mType === 'RETORNO_PROVEEDOR') {
          isInvalidForMaintenance = !isDestBodega;
        } else if (mType === 'TRASLADO_REGIONAL' && isMaintenance) {
          isInvalidForMaintenance = !isDestBodega;
        } else if (isMaintenance) {
          isInvalidForMaintenance = (!isDestBodega && dest.tipo !== 'PROVEEDOR') ||
            (dest.tipo === 'PROVEEDOR' && originType === 'PROVEEDOR');
        }

        if (isSameAsOrigin || isInvalidForMaintenance) {
          this.clearDestinationSelection();
        }
      }
    }

    const currentRespEmail = activo.responsible?.email;
    if (currentRespEmail) {
      this.recipientAdded.emit(currentRespEmail);
    } else if (activo.responsibleId) {
      const resp = this._responsables().find(r => r.id === activo.responsibleId);
      if (resp && resp.email) {
        this.recipientAdded.emit(resp.email);
      }
    }
  }

  removeActivoFromRelacion(activoId: string) {
    const updated = this._selectedActivos().filter(a => a.id !== activoId);
    this._selectedActivos.set(updated);
    this.selectedActivosChange.emit(updated);

    if (updated.length === 0) {
      this._originId.set('');
      this.originIdChange.emit('');
      this.searchQuery.set('');
    } else {
      const newOrigin = updated[0].locationId || '';
      this._originId.set(newOrigin);
      this.originIdChange.emit(newOrigin);
    }
  }

  clearAllActivos() {
    this._selectedActivos.set([]);
    this.selectedActivosChange.emit([]);
    this._originId.set('');
    this.originIdChange.emit('');
    this.searchQuery.set('');
  }

  selectDestination(loc: Location) {
    this.selectedDestination.set(loc);
    this.destinationSearchQuery.set(loc.nombre);
    this.showDestinationDropdown.set(false);
    this._destinationId.set(loc.id);
    this.destinationIdChange.emit(loc.id);

    this._destinationAreaId.set('');
    this.destinationAreaIdChange.emit('');
    this._responsibleId.set('');
    this.responsibleIdChange.emit('');
  }

  clearDestinationSelection() {
    this.selectedDestination.set(null);
    this.destinationSearchQuery.set('');
    this.showDestinationDropdown.set(false);
    this._destinationId.set('');
    this.destinationIdChange.emit('');

    this._destinationAreaId.set('');
    this.destinationAreaIdChange.emit('');
    this._responsibleId.set('');
    this.responsibleIdChange.emit('');
  }

  getAvailableDestinationAreas(): Area[] {
    const dest = this.selectedDestination();
    return dest?.areas || [];
  }

  onDestinationAreaChange(areaId: string) {
    this._destinationAreaId.set(areaId);
    this.destinationAreaIdChange.emit(areaId);
    this._responsibleId.set('');
    this.responsibleIdChange.emit('');
  }

  onResponsibleChange(newId: string) {
    this._responsibleId.set(newId);
    this.responsibleIdChange.emit(newId);
    if (newId) {
      const resp = this._responsables().find(r => r.id === newId);
      if (resp && resp.email) {
        this.recipientAdded.emit(resp.email);
      }
    }
  }

  reset() {
    this._selectedActivos.set([]);
    this._originId.set('');
    this._destinationId.set('');
    this._destinationAreaId.set('');
    this._responsibleId.set('');
    this.searchQuery.set('');
    this.destinationSearchQuery.set('');
    this.showDestinationDropdown.set(false);
    this.selectedDestination.set(null);
  }
}
