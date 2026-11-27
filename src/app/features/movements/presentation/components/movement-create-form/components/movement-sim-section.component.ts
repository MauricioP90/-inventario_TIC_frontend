import { Component, Input, Output, EventEmitter, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '../../../../../locations/domain/models/location.model';
import { Responsable } from '../../../../../responsables/domain/models/responsable.model';
import { Activo } from '../../../../../inventory/domain/models/activo.model';
import { SimCard } from '../../../../../sim-cards/domain/models/sim-card.model';
import { Movement } from '../../../../domain/models/movement.model';
import { SimTransferSectionComponent } from './sim-transfer-section.component';
import { SimDeviceOpsSectionComponent } from './sim-device-ops-section.component';

@Component({
  selector: 'app-movement-sim-section',
  standalone: true,
  imports: [CommonModule, FormsModule, SimTransferSectionComponent, SimDeviceOpsSectionComponent],
  template: `
    <div class="space-y-6">
      <!-- 1. Selector de Operación SIM -->
      <div class="space-y-1.5">
        <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">Tipo de Operación de SIM *</label>
        <select [ngModel]="_movementType()"
                (ngModelChange)="onMovementTypeChange($event)"
                class="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none appearance-none text-sm transition-all font-medium text-slate-700">
          @for (type of simMovementTypes; track type[0]) {
            <option [value]="type[0]">{{ type[1] }}</option>
          }
        </select>
      </div>

      @if (_movementType() === 'SIM_TRASLADO') {
        <app-sim-transfer-section
          [locations]="_locations()"
          [responsables]="_responsables()"
          [simCards]="_simCards()"
          [movements]="_movements()"
          [originId]="_originId()"
          [destinationId]="_destinationId()"
          [destinationAreaId]="_destinationAreaId()"
          [responsibleId]="_responsibleId()"
          [selectedSims]="_selectedSimsForTransfer()"
          (originIdChange)="onOriginIdForwarded($event)"
          (destinationIdChange)="onDestinationIdForwarded($event)"
          (destinationAreaIdChange)="onDestinationAreaIdForwarded($event)"
          (responsibleIdChange)="onResponsibleIdForwarded($event)"
          (selectedSimsChange)="onSelectedSimsForwarded($event)"
          (recipientAdded)="recipientAdded.emit($event)" />
      } @else if (['SIM_ASIGNACION', 'SIM_CAMBIO', 'SIM_RETIRO', 'SIM_RETIRO_TOTAL'].includes(_movementType())) {
        <app-sim-device-ops-section
          [locations]="_locations()"
          [responsables]="_responsables()"
          [activos]="_activos()"
          [simCards]="_simCards()"
          [movements]="_movements()"
          [movementType]="_movementType()"
          [originId]="_originId()"
          [responsibleId]="_responsibleId()"
          [selectedActivo]="_selectedActivo()"
          [selectedSimForAssign]="selectedSimForAssign"
          [selectedSimToReplace]="selectedSimToReplace"
          [selectedSimToRemove]="selectedSimToRemove"
          [removedSimNewState]="removedSimNewState"
          [simStates]="simStates"
          (originIdChange)="onOriginIdForwarded($event)"
          (destinationIdChange)="onDestinationIdForwarded($event)"
          (responsibleIdChange)="onResponsibleIdForwarded($event)"
          (selectedActivoChange)="onSelectedActivoForwarded($event)"
          (selectedSimForAssignChange)="selectedSimForAssign = $event; selectedSimForAssignChange.emit($event)"
          (selectedSimToReplaceChange)="selectedSimToReplace = $event; selectedSimToReplaceChange.emit($event)"
          (selectedSimToRemoveChange)="selectedSimToRemove = $event; selectedSimToRemoveChange.emit($event)"
          (removedSimNewStateChange)="removedSimNewState = $event; removedSimNewStateChange.emit($event)"
          (simStatesChange)="simStates = $event; simStatesChange.emit($event)"
          (recipientAdded)="recipientAdded.emit($event)"
          (requestSimTransfer)="requestSimTransferToCurrentLocation()" />
      }
    </div>
  `
})
export class MovementSimSectionComponent {
  @ViewChild(SimTransferSectionComponent) transferSection?: SimTransferSectionComponent;
  @ViewChild(SimDeviceOpsSectionComponent) deviceOpsSection?: SimDeviceOpsSectionComponent;

  @Input() set locations(val: Location[]) { this._locations.set(val || []); }
  @Input() set responsables(val: Responsable[]) { this._responsables.set(val || []); }
  @Input() set activos(val: Activo[]) { this._activos.set(val || []); }
  @Input() set simCards(val: SimCard[]) { this._simCards.set(val || []); }
  @Input() set movements(val: Movement[]) { this._movements.set(val || []); }
  @Input() set movementType(val: string) { this._movementType.set(val || 'SIM_TRASLADO'); }
  @Input() set originId(val: string) { this._originId.set(val || ''); }
  @Input() set destinationId(val: string) { this._destinationId.set(val || ''); }
  @Input() set destinationAreaId(val: string) { this._destinationAreaId.set(val || ''); }
  @Input() set responsibleId(val: string) { this._responsibleId.set(val || ''); }
  @Input() set selectedActivo(val: Activo | null) { this._selectedActivo.set(val); }
  @Input() set selectedSimsForTransfer(val: SimCard[]) { this._selectedSimsForTransfer.set(val || []); }

  @Input() selectedSimForAssign: SimCard | null = null;
  @Input() selectedSimToReplace: SimCard | null = null;
  @Input() selectedSimToRemove: SimCard | null = null;
  @Input() removedSimNewState: 'BODEGA' | 'BAJA' = 'BODEGA';
  @Input() simStates: ('BODEGA' | 'BAJA')[] = ['BODEGA', 'BODEGA'];

  @Output() movementTypeChange = new EventEmitter<string>();
  @Output() originIdChange = new EventEmitter<string>();
  @Output() destinationIdChange = new EventEmitter<string>();
  @Output() destinationAreaIdChange = new EventEmitter<string>();
  @Output() responsibleIdChange = new EventEmitter<string>();
  @Output() selectedActivoChange = new EventEmitter<Activo | null>();
  @Output() selectedSimsForTransferChange = new EventEmitter<SimCard[]>();
  @Output() selectedSimForAssignChange = new EventEmitter<SimCard | null>();
  @Output() selectedSimToReplaceChange = new EventEmitter<SimCard | null>();
  @Output() selectedSimToRemoveChange = new EventEmitter<SimCard | null>();
  @Output() removedSimNewStateChange = new EventEmitter<'BODEGA' | 'BAJA'>();
  @Output() simStatesChange = new EventEmitter<('BODEGA' | 'BAJA')[]>();
  @Output() recipientAdded = new EventEmitter<string>();
  @Output() requestSimTransfer = new EventEmitter<Location>();

  _locations = signal<Location[]>([]);
  _responsables = signal<Responsable[]>([]);
  _activos = signal<Activo[]>([]);
  _simCards = signal<SimCard[]>([]);
  _movements = signal<Movement[]>([]);
  _movementType = signal('SIM_TRASLADO');
  _originId = signal('');
  _destinationId = signal('');
  _destinationAreaId = signal('');
  _responsibleId = signal('');
  _selectedActivo = signal<Activo | null>(null);
  _selectedSimsForTransfer = signal<SimCard[]>([]);

  readonly simMovementTypes = [
    ['SIM_TRASLADO', '🚚 Traslado de SIM en Bodega (Entre Sedes)'],
    ['SIM_ASIGNACION', '📲 Asignación de SIM a Celular / Equipo'],
    ['SIM_CAMBIO', '🔄 Cambio / Reemplazo de SIM en Celular'],
    ['SIM_RETIRO', '📤 Retiro Individual de SIM a Bodega'],
    ['SIM_RETIRO_TOTAL', '📦 Retiro Total de SIMs a Bodega']
  ];

  onOriginIdForwarded(id: string) {
    this._originId.set(id);
    this.originIdChange.emit(id);
  }

  onDestinationIdForwarded(id: string) {
    this._destinationId.set(id);
    this.destinationIdChange.emit(id);
  }

  onDestinationAreaIdForwarded(id: string) {
    this._destinationAreaId.set(id);
    this.destinationAreaIdChange.emit(id);
  }

  onResponsibleIdForwarded(id: string) {
    this._responsibleId.set(id);
    this.responsibleIdChange.emit(id);
  }

  onSelectedSimsForwarded(list: SimCard[]) {
    this._selectedSimsForTransfer.set(list);
    this.selectedSimsForTransferChange.emit(list);
  }

  onSelectedActivoForwarded(activo: Activo | null) {
    this._selectedActivo.set(activo);
    this.selectedActivoChange.emit(activo);
  }

  onMovementTypeChange(newType: string) {
    this._movementType.set(newType);
    this.movementTypeChange.emit(newType);
    this.onDestinationAreaIdForwarded('');

    this.selectedSimForAssign = null;
    this.selectedSimForAssignChange.emit(null);
    this.selectedSimToReplace = null;
    this.selectedSimToReplaceChange.emit(null);
    this.selectedSimToRemove = null;
    this.selectedSimToRemoveChange.emit(null);

    if (newType === 'SIM_TRASLADO') {
      this.onSelectedActivoForwarded(null);
      this.onOriginIdForwarded('');
      this.onDestinationIdForwarded('');
    } else {
      this.onSelectedSimsForwarded([]);
      const currentActivo = this._selectedActivo();
      if (currentActivo && (newType === 'SIM_ASIGNACION' || newType === 'SIM_CAMBIO') && !currentActivo.tipoActivo?.admiteSim) {
        this.onSelectedActivoForwarded(null);
        this.onOriginIdForwarded('');
      } else if (currentActivo) {
        const locId = currentActivo.locationId || (currentActivo as any).location?.id || '';
        this.onOriginIdForwarded(locId);
        this.onDestinationIdForwarded(locId);
        const respId = currentActivo.responsibleId || (currentActivo as any).responsible?.id || '';
        if (respId) this.onResponsibleIdForwarded(respId);
      }
    }
  }

  requestSimTransferToCurrentLocation() {
    const activo = this._selectedActivo();
    const currentLoc = activo?.location || this._locations().find(l => l.id === this._originId());
    this.onMovementTypeChange('SIM_TRASLADO');
    if (currentLoc) {
      this.onDestinationIdForwarded(currentLoc.id);
      this.requestSimTransfer.emit(currentLoc);
    }
  }

  reset() {
    this._selectedActivo.set(null);
    this._selectedSimsForTransfer.set([]);
    this._originId.set('');
    this._destinationId.set('');
    this._destinationAreaId.set('');
    this._responsibleId.set('');
    this.selectedSimForAssign = null;
    this.selectedSimToReplace = null;
    this.selectedSimToRemove = null;
    this.removedSimNewState = 'BODEGA';
    this.simStates = ['BODEGA', 'BODEGA'];
    this.transferSection?.reset();
    this.deviceOpsSection?.reset();
  }
}
