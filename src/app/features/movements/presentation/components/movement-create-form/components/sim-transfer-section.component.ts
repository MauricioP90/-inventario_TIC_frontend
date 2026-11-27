import { Component, Input, Output, EventEmitter, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '../../../../../locations/domain/models/location.model';
import { Responsable } from '../../../../../responsables/domain/models/responsable.model';
import { SimCard } from '../../../../../sim-cards/domain/models/sim-card.model';
import { Movement } from '../../../../domain/models/movement.model';
import { Area } from '../../../../../responsables/domain/models/area.model';

@Component({
  selector: 'app-sim-transfer-section',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sim-transfer-section.component.html'
})
export class SimTransferSectionComponent {
  @Input() set locations(val: Location[]) { this._locations.set(val || []); }
  @Input() set responsables(val: Responsable[]) { this._responsables.set(val || []); }
  @Input() set simCards(val: SimCard[]) { this._simCards.set(val || []); }
  @Input() set movements(val: Movement[]) { this._movements.set(val || []); }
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
  @Input() set selectedSims(val: SimCard[]) { this._selectedSims.set(val || []); }

  @Output() originIdChange = new EventEmitter<string>();
  @Output() destinationIdChange = new EventEmitter<string>();
  @Output() destinationAreaIdChange = new EventEmitter<string>();
  @Output() responsibleIdChange = new EventEmitter<string>();
  @Output() selectedSimsChange = new EventEmitter<SimCard[]>();
  @Output() recipientAdded = new EventEmitter<string>();

  _locations = signal<Location[]>([]);
  _responsables = signal<Responsable[]>([]);
  _simCards = signal<SimCard[]>([]);
  _movements = signal<Movement[]>([]);
  _originId = signal('');
  _destinationId = signal('');
  _destinationAreaId = signal('');
  _responsibleId = signal('');
  _selectedSims = signal<SimCard[]>([]);

  simTransferSearchQuery = signal('');
  showSimTransferDropdown = signal(false);
  originSearchQuery = signal('');
  showOriginDropdown = signal(false);
  selectedOrigin = signal<Location | null>(null);
  destinationSearchQuery = signal('');
  showDestinationDropdown = signal(false);
  selectedDestination = signal<Location | null>(null);

  hasLockedSimOrigin = computed(() => this._selectedSims().some(s => !!s.locationId));

  filteredSimsForTransfer = computed(() => {
    const term = this.simTransferSearchQuery().toLowerCase().trim();
    const activeMovementSimIds = new Set<string>();
    this._movements().forEach(m => {
      if (m.status === 'PENDING' || m.status === 'EN_TRANSIT') {
        m.simCardIds?.forEach((id: string) => activeMovementSimIds.add(id));
      }
    });
    const selectedIds = new Set(this._selectedSims().map(s => s.id));
    const available = this._simCards().filter(
      s => s.estado === 'BODEGA' && !activeMovementSimIds.has(s.id) && !selectedIds.has(s.id)
    );
    if (!term) return available;
    return available.filter(
      s =>
        s.numero.toLowerCase().includes(term) ||
        (s.iccid && s.iccid.toLowerCase().includes(term)) ||
        (s.operador && s.operador.toLowerCase().includes(term))
    );
  });

  filteredOrigins = computed(() => {
    const term = this.originSearchQuery().toLowerCase().trim();
    const todos = this._locations().filter(loc => loc.estado === 'ACTIVO');
    if (!term) return todos;
    return todos.filter(loc => loc.nombre.toLowerCase().includes(term) || loc.code.toLowerCase().includes(term));
  });

  filteredDestinations = computed(() => {
    const term = this.destinationSearchQuery().toLowerCase().trim();
    const originId = this._originId();
    const todos = this._locations().filter(loc => loc.estado === 'ACTIVO' && (!originId || loc.id !== originId));
    if (!term) return todos;
    return todos.filter(loc => loc.nombre.toLowerCase().includes(term) || loc.code.toLowerCase().includes(term));
  });

  filteredResponsiblesForDestination = computed(() => {
    const dest = this.selectedDestination();
    const all = this._responsables().filter(r => r.estado === 'ACTIVO');
    if (!dest) return [];
    let assigned = all.filter(r => r.locationIds?.includes(dest.id));
    const areaId = this._destinationAreaId();
    if (areaId && areaId !== '8b8b9c8c-1e2a-43cf-8a27-024848bb0000') {
      assigned = assigned.filter(r => r.area?.id === areaId);
    }
    return assigned;
  });

  selectSimForTransfer(sim: SimCard) {
    const currentList = this._selectedSims();
    if (currentList.some(s => s.id === sim.id)) {
      this.simTransferSearchQuery.set('');
      this.showSimTransferDropdown.set(false);
      return;
    }

    const currentOriginId = this._originId();
    if (currentList.length > 0 && currentOriginId && sim.locationId && currentOriginId !== sim.locationId) {
      const originLoc = this._locations().find(l => l.id === currentOriginId);
      const originName = originLoc?.nombre || 'la sede de origen seleccionada';
      const newName = sim.location?.nombre || 'otra sede';
      alert(`⚠️ No se puede agregar esta SIM Card:\n\nTodas las SIMs del traslado deben pertenecer a la misma sede de origen ("${originName}").\n\nLa SIM #${sim.numero} está registrada en "${newName}".`);
      return;
    }

    const updated = [...currentList, sim];
    this._selectedSims.set(updated);
    this.selectedSimsChange.emit(updated);
    this.simTransferSearchQuery.set('');
    this.showSimTransferDropdown.set(false);

    if (sim.locationId && !this._originId()) {
      this._originId.set(sim.locationId);
      this.originIdChange.emit(sim.locationId);
      this.originSearchQuery.set(sim.location?.nombre || 'Bodega');
      const foundLoc = this._locations().find(l => l.id === sim.locationId);
      this.selectedOrigin.set(
        foundLoc || ({ id: sim.locationId, nombre: sim.location?.nombre || 'Bodega', code: '', estado: 'ACTIVO' } as any)
      );
      if (this.selectedDestination()?.id === sim.locationId) {
        this.clearDestinationSelection();
      }
    }
  }

  removeSimFromTransfer(simId: string) {
    const updated = this._selectedSims().filter(s => s.id !== simId);
    this._selectedSims.set(updated);
    this.selectedSimsChange.emit(updated);

    if (updated.length === 0) {
      this.clearOriginSelection();
    } else if (!this._originId()) {
      const simWithLoc = updated.find(s => !!s.locationId);
      if (simWithLoc?.locationId) {
        this._originId.set(simWithLoc.locationId);
        this.originIdChange.emit(simWithLoc.locationId);
        this.originSearchQuery.set(simWithLoc.location?.nombre || 'Bodega');
      }
    }
  }

  clearSimTransferSelection() {
    this._selectedSims.set([]);
    this.selectedSimsChange.emit([]);
    this.simTransferSearchQuery.set('');
    this.showSimTransferDropdown.set(false);
    this.clearOriginSelection();
  }

  selectOrigin(loc: Location) {
    this.selectedOrigin.set(loc);
    this._originId.set(loc.id);
    this.originIdChange.emit(loc.id);
    this.originSearchQuery.set(loc.nombre);
    this.showOriginDropdown.set(false);
    if (this.selectedDestination()?.id === loc.id) {
      this.clearDestinationSelection();
    }
  }

  clearOriginSelection() {
    this.selectedOrigin.set(null);
    this._originId.set('');
    this.originIdChange.emit('');
    this.originSearchQuery.set('');
    this.showOriginDropdown.set(false);
  }

  selectDestination(loc: Location) {
    this.selectedDestination.set(loc);
    this._destinationId.set(loc.id);
    this.destinationIdChange.emit(loc.id);
    this.destinationSearchQuery.set(loc.nombre);
    this.showDestinationDropdown.set(false);
    this._destinationAreaId.set('');
    this.destinationAreaIdChange.emit('');
    this._responsibleId.set('');
    this.responsibleIdChange.emit('');
  }

  clearDestinationSelection() {
    this.selectedDestination.set(null);
    this._destinationId.set('');
    this.destinationIdChange.emit('');
    this.destinationSearchQuery.set('');
    this.showDestinationDropdown.set(false);
    this._destinationAreaId.set('');
    this.destinationAreaIdChange.emit('');
    this._responsibleId.set('');
    this.responsibleIdChange.emit('');
  }

  getAvailableDestinationAreas(): Area[] {
    return this.selectedDestination()?.areas || [];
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
      if (resp?.email) this.recipientAdded.emit(resp.email);
    }
  }

  getSimCardBrandClasses(carrier?: string): string {
    if (!carrier) return 'bg-white border-slate-200 text-slate-700';
    switch (carrier.toLowerCase()) {
      case 'claro': return 'bg-red-50/50 border-red-200 text-red-900 shadow-red-50/20';
      case 'movistar': return 'bg-emerald-50/50 border-emerald-200 text-emerald-900 shadow-emerald-50/20';
      case 'tigo': return 'bg-blue-50/50 border-blue-200 text-blue-900 shadow-blue-50/20';
      case 'wom': return 'bg-purple-50/50 border-purple-200 text-purple-900 shadow-purple-50/20';
      default: return 'bg-slate-50 border-slate-200 text-slate-900';
    }
  }

  reset() {
    this._selectedSims.set([]);
    this._originId.set('');
    this._destinationId.set('');
    this._destinationAreaId.set('');
    this._responsibleId.set('');
    this.simTransferSearchQuery.set('');
    this.originSearchQuery.set('');
    this.destinationSearchQuery.set('');
    this.showSimTransferDropdown.set(false);
    this.showOriginDropdown.set(false);
    this.showDestinationDropdown.set(false);
    this.selectedOrigin.set(null);
    this.selectedDestination.set(null);
  }
}
