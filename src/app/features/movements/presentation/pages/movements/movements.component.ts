import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Location } from '../../../../locations/domain/models/location.model';
import { Responsable } from '../../../../responsables/domain/models/responsable.model';
import { GetAllLocationsUseCase } from '../../../../locations/application/use-cases/get-all-locations.use-case';
import { GetAllResponsablesUseCase } from '../../../../responsables/application/use-cases/get-all-responsables.use-case';
import { GetAllMovementsUseCase } from '../../../application/use-cases/get-all-movements.use-case';
import { DispatchMovementUseCase } from '../../../application/use-cases/dispatch-movement.use-case';
import { ReceiveMovementUseCase } from '../../../application/use-cases/receive-movement.use-case';
import { RejectMovementUseCase } from '../../../application/use-cases/reject-movement.use-case';
import { CancelMovementUseCase } from '../../../application/use-cases/cancel-movement.use-case';
import { Movement, MOVEMENT_TYPE_LABELS, MovementStatus, MovementType } from '../../../domain/models/movement.model';
import { MovementItemComponent } from '../../components/movement-item/movement-item.component';
import { MovementTableComponent } from '../../components/movement-table/movement-table.component';
import { MovementFilterBarComponent } from '../../components/movement-filter-bar/movement-filter-bar.component';
import { MovementPaginationComponent } from '../../components/movement-pagination/movement-pagination.component';
import { MovementDocumentModalComponent } from '../../components/movement-document-modal/movement-document-modal.component';
import { MovementCancelModalComponent } from '../../components/movement-cancel-modal/movement-cancel-modal.component';
import { MovementMagicLinkModalComponent } from '../../components/movement-magic-link-modal/movement-magic-link-modal.component';
import { MovementAttachDocModalComponent } from '../../components/movement-attach-doc-modal/movement-attach-doc-modal.component';
import { MovementActionModalComponent } from '../../components/movement-action-modal/movement-action-modal.component';
import { MovementCreateFormComponent } from '../../components/movement-create-form/movement-create-form.component';
import { GetAllActivosUseCase } from '../../../../inventory/application/use-cases/get-all-activos.use-case';
import { Activo } from '../../../../inventory/domain/models/activo.model';
import { GetAllSimCardsUseCase } from '../../../../sim-cards/application/use-cases/get-all-sim-cards.use-case';
import { SimCard } from '../../../../sim-cards/domain/models/sim-card.model';
import { RoleService } from '../../../../../core/auth/services/role.service';
import {
  DateRangePreset,
  filterMovements,
  isMissingSignedSupport,
  MovementTabMode,
  MovementViewMode
} from '../../helpers/movement-ui.helpers';

@Component({
  selector: 'app-movements-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MovementItemComponent,
    MovementTableComponent,
    MovementFilterBarComponent,
    MovementPaginationComponent,
    MovementDocumentModalComponent,
    MovementCancelModalComponent,
    MovementMagicLinkModalComponent,
    MovementAttachDocModalComponent,
    MovementActionModalComponent,
    MovementCreateFormComponent
  ],
  templateUrl: './movements.component.html',
  styles: []
})
export class MovementsPageComponent implements OnInit {
  public roleService = inject(RoleService);
  private getAllLocations = inject(GetAllLocationsUseCase);
  private getAllResponsables = inject(GetAllResponsablesUseCase);
  private getAllMovements = inject(GetAllMovementsUseCase);
  private getAllActivos = inject(GetAllActivosUseCase);
  private getAllSimCards = inject(GetAllSimCardsUseCase);
  private dispatchMovement = inject(DispatchMovementUseCase);
  private receiveMovement = inject(ReceiveMovementUseCase);
  private rejectMovementUC = inject(RejectMovementUseCase);
  private cancelMovementUC = inject(CancelMovementUseCase);
  private route = inject(ActivatedRoute);

  locations = signal<Location[]>([]);
  responsables = signal<Responsable[]>([]);
  movements = signal<Movement[]>([]);
  activos = signal<Activo[]>([]);
  simCards = signal<SimCard[]>([]);
  loading = signal(false);

  // Estado UI: Formulario Colapsable, Vista, Tabs, Filtros y Paginación
  showCreateForm = signal(false);
  activeTab = signal<MovementTabMode>('PENDING');
  viewMode = signal<MovementViewMode>('TABLE');
  searchMovementQuery = signal('');
  selectedTypeFilter = signal('');
  selectedStatusFilter = signal('');
  selectedLocationFilter = signal('');
  dateRangeFilter = signal<DateRangePreset>('ALL');
  onlyMissingSupport = signal(false);

  currentPage = signal(1);
  pageSize = signal(25);

  // Estado Modales
  selectedMovementForAction: Movement | null = null;
  actionType: 'dispatch' | 'receive' | 'route' | null = null;
  magicLinkUrl = signal<string | null>(null);
  cancelMovementTarget = signal<Movement | null>(null);
  cancelReason = signal<string>('');
  isCancelling = signal<boolean>(false);
  cancelToastMessage = signal<string | null>(null);
  showAttachDocModal = signal(false);
  selectedMovementForDoc = signal<Movement | null>(null);
  attachSuccessMessage = signal<string | null>(null);

  pendingCount = computed(() =>
    this.movements().filter(m => m.status === MovementStatus.PENDING || m.status === MovementStatus.EN_TRANSIT).length
  );

  historyCount = computed(() =>
    this.movements().filter(m => m.status === MovementStatus.RECEIVED || m.status === MovementStatus.CANCELLED).length
  );

  pendingHurtoCount = computed(() =>
    this.movements().filter(m => m.status === MovementStatus.PENDING && m.type === MovementType.THEFT_LOSS).length
  );

  missingSupportCount = computed(() =>
    this.movements().filter(m => isMissingSignedSupport(m)).length
  );

  filteredMovements = computed(() =>
    filterMovements(this.movements(), {
      tab: this.activeTab(),
      query: this.searchMovementQuery(),
      typeFilter: this.selectedTypeFilter(),
      statusFilter: this.selectedStatusFilter(),
      locationFilter: this.selectedLocationFilter(),
      datePreset: this.dateRangeFilter(),
      onlyMissingSupport: this.onlyMissingSupport()
    })
  );

  totalPages = computed(() => Math.max(Math.ceil(this.filteredMovements().length / this.pageSize()), 1));

  startIndex = computed(() => {
    if (this.filteredMovements().length === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  endIndex = computed(() => Math.min(this.currentPage() * this.pageSize(), this.filteredMovements().length));

  paginatedMovements = computed(() => {
    const safePage = Math.min(this.currentPage(), this.totalPages());
    const start = (safePage - 1) * this.pageSize();
    return this.filteredMovements().slice(start, start + this.pageSize());
  });

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['tab']) {
        const tab = (params['tab'] as string).toUpperCase();
        if (tab === 'PENDING' || tab === 'HISTORY') {
          this.activeTab.set(tab as MovementTabMode);
        }
      }
      if (params['search']) this.searchMovementQuery.set(params['search']);
      if (params['new'] === '1') this.showCreateForm.set(true);
    });
    this.fetchData();
  }

  toggleCreateForm() {
    this.showCreateForm.update(v => !v);
  }

  onTabChange(tab: MovementTabMode) {
    this.activeTab.set(tab);
    this.selectedStatusFilter.set('');
    if (tab === 'PENDING') this.onlyMissingSupport.set(false);
    this.currentPage.set(1);
  }

  onSearchChange(query: string) {
    this.searchMovementQuery.set(query);
    this.currentPage.set(1);
  }

  onTypeFilterChange(type: string) {
    this.selectedTypeFilter.set(type);
    this.currentPage.set(1);
  }

  onStatusFilterChange(status: string) {
    this.selectedStatusFilter.set(status);
    this.currentPage.set(1);
  }

  onLocationFilterChange(locationId: string) {
    this.selectedLocationFilter.set(locationId);
    this.currentPage.set(1);
  }

  onDateRangeChange(range: DateRangePreset) {
    this.dateRangeFilter.set(range);
    this.currentPage.set(1);
  }

  applyQuickHurtoFilter() {
    this.activeTab.set('PENDING');
    this.selectedTypeFilter.set(
      this.selectedTypeFilter() === MovementType.THEFT_LOSS ? '' : MovementType.THEFT_LOSS
    );
    this.selectedStatusFilter.set('');
    this.onlyMissingSupport.set(false);
    this.currentPage.set(1);
  }

  toggleMissingSupportFilter() {
    const nextVal = !this.onlyMissingSupport();
    this.onlyMissingSupport.set(nextVal);
    if (nextVal) this.activeTab.set('HISTORY');
    this.currentPage.set(1);
  }

  clearAllFilters() {
    this.searchMovementQuery.set('');
    this.selectedTypeFilter.set('');
    this.selectedStatusFilter.set('');
    this.selectedLocationFilter.set('');
    this.dateRangeFilter.set('ALL');
    this.onlyMissingSupport.set(false);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number) {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  prevPage() {
    if (this.currentPage() > 1) this.currentPage.update(p => p - 1);
  }

  nextPage() {
    if (this.currentPage() < this.totalPages()) this.currentPage.update(p => p + 1);
  }

  fetchData() {
    this.loading.set(true);
    this.getAllLocations.execute().subscribe(locs => this.locations.set(locs));
    this.getAllResponsables.execute().subscribe(resps => this.responsables.set(resps));
    this.getAllActivos.execute().subscribe(acts => this.activos.set(acts));
    this.getAllSimCards.execute().subscribe(sims => this.simCards.set(sims));
    this.loadMovements();
  }

  loadMovements() {
    this.getAllMovements.execute().subscribe({
      next: (movs) => {
        this.movements.set(movs);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error al cargar movimientos:', err);
        this.loading.set(false);
      }
    });
  }

  handleMovementCreated() {
    this.fetchData();
  }

  getMovementTypeLabel(type: string): string {
    return MOVEMENT_TYPE_LABELS[type] || type;
  }

  openDocumentModal(mov: Movement, modal: MovementDocumentModalComponent) {
    const dest = this.locations().find(l => l.id === mov.destinationLocationId) || mov.destinationLocation;
    modal.open(mov, dest);
  }

  handleMovementUpdated(updated: Movement) {
    this.movements.update(list => list.map(m => m.id === updated.id ? { ...m, notes: updated.notes } : m));
  }

  openDispatchModal(movement: Movement) {
    this.selectedMovementForAction = movement;
    this.actionType = 'dispatch';
  }

  openReceiveModal(movement: Movement) {
    if (movement.type === 'HURTO_PERDIDA' && movement.status === 'PENDING') {
      const confirmed = confirm(
        '¿Confirma la APROBACIÓN DE BAJA DEFINITIVA por Hurto/Pérdida?\n\n' +
        'El equipo pasará a estado BAJA y cualquier SIM Card vinculada pasará a POR_REPOSICION.'
      );
      if (!confirmed) return;
      this.receiveMovement.execute(
        movement.id,
        movement.responsibleId,
        movement.documentUrl || movement.evidenceUrl || 'APROBACION_ADMIN_HURTO',
        movement.destinationLocationId
      ).subscribe({
        next: () => this.fetchData(),
        error: (err) => alert(err.error?.message || err.message || 'Error al aprobar la baja por hurto')
      });
      return;
    }
    this.selectedMovementForAction = movement;
    this.actionType = 'receive';
  }

  openRouteModal(movement: Movement) {
    this.selectedMovementForAction = movement;
    this.actionType = 'route';
  }

  closeModal() {
    this.selectedMovementForAction = null;
    this.actionType = null;
  }

  handleConfirmDispatch(event: { evidenceUrl?: string; documentUrl?: string; notifyWhatsApp: boolean }) {
    if (!this.selectedMovementForAction) return;
    this.dispatchMovement.execute(
      this.selectedMovementForAction.id,
      event.evidenceUrl,
      event.documentUrl,
      undefined,
      event.notifyWhatsApp
    ).subscribe({
      next: () => { this.loadMovements(); this.closeModal(); },
      error: (err) => alert(err.error?.message || err.message || 'Error al procesar el despacho')
    });
  }

  handleConfirmReceive(event: { receiverId: string; destinationId: string; evidenceUrl: string }) {
    if (!this.selectedMovementForAction) return;
    this.receiveMovement.execute(
      this.selectedMovementForAction.id,
      event.receiverId,
      event.evidenceUrl,
      event.destinationId
    ).subscribe({
      next: () => { this.loadMovements(); this.closeModal(); },
      error: (err) => alert(err.error?.message || err.message || 'Error al procesar la recepción')
    });
  }

  handleConfirmReject(event: { reason: string }) {
    if (!this.selectedMovementForAction) return;
    this.rejectMovementUC.execute(this.selectedMovementForAction.id, event.reason).subscribe({
      next: () => { this.fetchData(); this.closeModal(); },
      error: (err) => alert(err.error?.message || err.message || 'Error al rechazar el traslado')
    });
  }

  openCancelModal(movement: Movement) {
    this.cancelMovementTarget.set(movement);
    this.cancelReason.set('');
  }

  closeCancelModal() {
    this.cancelMovementTarget.set(null);
    this.cancelReason.set('');
    this.isCancelling.set(false);
  }

  confirmCancelMovementWithReason(reason: string) {
    this.cancelReason.set(reason);
    const target = this.cancelMovementTarget();
    const trimmed = reason.trim();
    if (!target || !trimmed) {
      alert('Por favor, ingresa el motivo de la anulación.');
      return;
    }

    this.isCancelling.set(true);
    this.cancelMovementUC.execute(target.id, trimmed).subscribe({
      next: () => {
        this.isCancelling.set(false);
        this.closeCancelModal();
        this.cancelToastMessage.set(`El traslado #${target.id.slice(-6).toUpperCase()} ha sido ANULADO correctamente y los equipos han sido liberados.`);
        setTimeout(() => this.cancelToastMessage.set(null), 6000);
        this.loadMovements();
      },
      error: (err) => {
        this.isCancelling.set(false);
        alert(err.error?.message || err.message || 'Error al anular el traslado');
      }
    });
  }

  copyMagicLink(movement: any) {
    if (!movement.magicLinkToken) {
      alert('Este movimiento no tiene un enlace de autenticación única.');
      return;
    }
    this.magicLinkUrl.set(`${window.location.origin}/public/receive/${movement.magicLinkToken}`);
  }

  closeMagicLinkModal() {
    this.magicLinkUrl.set(null);
  }

  openAttachDocumentModal(mov: Movement) {
    this.selectedMovementForDoc.set(mov);
    this.showAttachDocModal.set(true);
  }

  closeAttachDocModal() {
    this.showAttachDocModal.set(false);
    this.selectedMovementForDoc.set(null);
  }

  handleDocumentsAttached(updatedMov: Movement) {
    this.movements.update(list => list.map(m => m.id === updatedMov.id ? {
      ...m,
      documentUrl: updatedMov.documentUrl ?? m.documentUrl,
      receivedEvidenceUrl: updatedMov.receivedEvidenceUrl ?? m.receivedEvidenceUrl,
      notes: updatedMov.notes ?? m.notes
    } : m));
    this.loadMovements();
    this.showAttachDocModal.set(false);
    this.selectedMovementForDoc.set(null);
    this.attachSuccessMessage.set('Soportes actualizados correctamente con registro de auditoría.');
    setTimeout(() => this.attachSuccessMessage.set(null), 4000);
  }
}
