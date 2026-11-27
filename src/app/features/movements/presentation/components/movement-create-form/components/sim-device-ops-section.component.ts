import { Component, Input, Output, EventEmitter, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '../../../../../locations/domain/models/location.model';
import { Responsable } from '../../../../../responsables/domain/models/responsable.model';
import { Activo } from '../../../../../inventory/domain/models/activo.model';
import { SimCard } from '../../../../../sim-cards/domain/models/sim-card.model';
import { Movement } from '../../../../domain/models/movement.model';

@Component({
  selector: 'app-sim-device-ops-section',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sim-device-ops-section.component.html'
})
export class SimDeviceOpsSectionComponent {
  @Input() set locations(val: Location[]) { this._locations.set(val || []); }
  @Input() set responsables(val: Responsable[]) { this._responsables.set(val || []); }
  @Input() set activos(val: Activo[]) { this._activos.set(val || []); }
  @Input() set simCards(val: SimCard[]) { this._simCards.set(val || []); }
  @Input() set movements(val: Movement[]) { this._movements.set(val || []); }
  @Input() set movementType(val: string) { this._movementType.set(val || 'SIM_ASIGNACION'); }
  @Input() set originId(val: string) { this._originId.set(val || ''); }
  @Input() set responsibleId(val: string) { this._responsibleId.set(val || ''); }
  @Input() set selectedActivo(val: Activo | null) {
    this._selectedActivo.set(val);
    if (val) this.searchQuery.set(val.placa);
  }

  @Input() selectedSimForAssign: SimCard | null = null;
  @Input() selectedSimToReplace: SimCard | null = null;
  @Input() selectedSimToRemove: SimCard | null = null;
  @Input() removedSimNewState: 'BODEGA' | 'BAJA' = 'BODEGA';
  @Input() simStates: ('BODEGA' | 'BAJA')[] = ['BODEGA', 'BODEGA'];

  @Output() originIdChange = new EventEmitter<string>();
  @Output() destinationIdChange = new EventEmitter<string>();
  @Output() responsibleIdChange = new EventEmitter<string>();
  @Output() selectedActivoChange = new EventEmitter<Activo | null>();
  @Output() selectedSimForAssignChange = new EventEmitter<SimCard | null>();
  @Output() selectedSimToReplaceChange = new EventEmitter<SimCard | null>();
  @Output() selectedSimToRemoveChange = new EventEmitter<SimCard | null>();
  @Output() removedSimNewStateChange = new EventEmitter<'BODEGA' | 'BAJA'>();
  @Output() simStatesChange = new EventEmitter<('BODEGA' | 'BAJA')[]>();
  @Output() recipientAdded = new EventEmitter<string>();
  @Output() requestSimTransfer = new EventEmitter<void>();

  _locations = signal<Location[]>([]);
  _responsables = signal<Responsable[]>([]);
  _activos = signal<Activo[]>([]);
  _simCards = signal<SimCard[]>([]);
  _movements = signal<Movement[]>([]);
  _movementType = signal('SIM_ASIGNACION');
  _originId = signal('');
  _responsibleId = signal('');
  _selectedActivo = signal<Activo | null>(null);

  searchQuery = signal('');
  simSearchQuery = '';
  showSimDropdown = false;

  availableBodegaSimsInOrigin = computed(() => {
    const activeOriginId = this._originId();
    return this._simCards().filter(s => s.estado === 'BODEGA' && (!activeOriginId || s.locationId === activeOriginId));
  });

  filteredBodegaSims = computed(() => {
    const term = this.simSearchQuery.toLowerCase().trim();
    const available = this.availableBodegaSimsInOrigin();
    if (!term) return available;
    return available.filter(
      s =>
        s.numero.toLowerCase().includes(term) ||
        (s.iccid && s.iccid.toLowerCase().includes(term)) ||
        (s.operador && s.operador.toLowerCase().includes(term))
    );
  });

  otherLocationsWithAvailableSims = computed(() => {
    const activeOriginId = this._originId();
    const available = this._simCards().filter(s => s.estado === 'BODEGA' && s.locationId !== activeOriginId);
    const countsByLoc: Record<string, number> = {};
    for (const sim of available) {
      if (sim.locationId) countsByLoc[sim.locationId] = (countsByLoc[sim.locationId] || 0) + 1;
    }
    const locMap = this._locations().reduce((acc, l) => ({ ...acc, [l.id]: l.nombre }), {} as Record<string, string>);
    return Object.entries(countsByLoc).map(([locationId, count]) => ({
      locationId,
      locationName: locMap[locationId] || 'Sede sin nombre',
      count
    }));
  });

  otherLocationsWithAvailableSimsText = computed(() =>
    this.otherLocationsWithAvailableSims().map(item => `${item.locationName} (${item.count})`).join(' · ')
  );

  availableResponsiblesInOrigin = computed(() => {
    const originId = this._originId();
    const all = this._responsables().filter(r => r.estado === 'ACTIVO');
    if (!originId) return [];
    return all.filter(r => r.locationIds?.includes(originId));
  });

  filteredActivos = computed(() => {
    const term = this.searchQuery().toLowerCase().trim();
    const activeMovementActivoIds = new Set<string>();
    this._movements().forEach(m => {
      if (m.status === 'PENDING' || m.status === 'EN_TRANSIT') {
        m.activoIds.forEach((id: string) => activeMovementActivoIds.add(id));
      }
    });

    const mType = this._movementType();
    const requiresAdmiteSim = mType === 'SIM_ASIGNACION' || mType === 'SIM_CAMBIO';
    const todos = this._activos().filter(a => {
      if (a.estado === 'BAJA' || a.estado === 'RECHAZADO' || a.estado === 'EN_TRANSITO' || activeMovementActivoIds.has(a.id)) {
        return false;
      }
      if (requiresAdmiteSim) return a.tipoActivo?.admiteSim === true;
      return a.tipoActivo?.admiteSim === true || (a.simCards && a.simCards.length > 0);
    });

    if (!term) return todos;
    return todos.filter(
      a =>
        a.placa.toLowerCase().includes(term) ||
        (a.serial && a.serial.toLowerCase().includes(term)) ||
        (a.marca && a.marca.toLowerCase().includes(term)) ||
        (a.modelo && a.modelo.toLowerCase().includes(term))
    );
  });

  onSearchInput(value: string) {
    this.searchQuery.set(value);
    if (!value.trim()) this.clearSelection();
  }

  selectActivo(activo: Activo) {
    if (activo.estado === 'EN_TRANSITO' || (activo.estado as any) === 'EN_TRANSIT') {
      alert(`El equipo con placa "${activo.placa}" se encuentra actualmente EN TRÁNSITO y no puede ser seleccionado para un nuevo movimiento.`);
      return;
    }

    this._selectedActivo.set(activo);
    this.selectedActivoChange.emit(activo);
    this.searchQuery.set(activo.placa);

    const newOriginId = activo.locationId || (activo as any).location?.id || '';
    this._originId.set(newOriginId);
    this.originIdChange.emit(newOriginId);
    if (newOriginId) this.destinationIdChange.emit(newOriginId);

    const currentRespId = activo.responsibleId || (activo as any).responsible?.id || '';
    if (currentRespId) {
      this._responsibleId.set(currentRespId);
      this.responsibleIdChange.emit(currentRespId);
    }

    const currentRespEmail = activo.responsible?.email;
    if (currentRespEmail) {
      this.recipientAdded.emit(currentRespEmail);
    } else if (activo.responsibleId) {
      const resp = this._responsables().find(r => r.id === activo.responsibleId);
      if (resp?.email) this.recipientAdded.emit(resp.email);
    }
  }

  clearSelection() {
    this._selectedActivo.set(null);
    this.selectedActivoChange.emit(null);
    this.searchQuery.set('');
    this._originId.set('');
    this.originIdChange.emit('');
  }

  selectSimForAssign(sim: SimCard) {
    this.selectedSimForAssign = sim;
    this.selectedSimForAssignChange.emit(sim);
    this.simSearchQuery = `${sim.numero} | ICCID: ${sim.iccid} | ${sim.operador}`;
    this.showSimDropdown = false;
  }

  onSimToReplaceChange(sim: SimCard | null) {
    this.selectedSimToReplace = sim;
    this.selectedSimToReplaceChange.emit(sim);
  }

  onSimToRemoveChange(sim: SimCard | null) {
    this.selectedSimToRemove = sim;
    this.selectedSimToRemoveChange.emit(sim);
  }

  onRemovedSimNewStateChange(state: 'BODEGA' | 'BAJA') {
    this.removedSimNewState = state;
    this.removedSimNewStateChange.emit(state);
  }

  onSimStateItemChange(index: number, state: 'BODEGA' | 'BAJA') {
    const updated = [...this.simStates];
    updated[index] = state;
    this.simStates = updated;
    this.simStatesChange.emit(updated);
  }

  onResponsibleChange(newId: string) {
    this._responsibleId.set(newId);
    this.responsibleIdChange.emit(newId);
    if (newId) {
      const resp = this._responsables().find(r => r.id === newId);
      if (resp?.email) this.recipientAdded.emit(resp.email);
    }
  }

  reset() {
    this._selectedActivo.set(null);
    this._originId.set('');
    this._responsibleId.set('');
    this.searchQuery.set('');
    this.simSearchQuery = '';
    this.showSimDropdown = false;
    this.selectedSimForAssign = null;
    this.selectedSimToReplace = null;
    this.selectedSimToRemove = null;
    this.removedSimNewState = 'BODEGA';
    this.simStates = ['BODEGA', 'BODEGA'];
  }
}
