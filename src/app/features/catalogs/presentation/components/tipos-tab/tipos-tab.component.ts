import {
  Component, OnInit, inject, signal, computed, effect, Output, EventEmitter
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GetAllTiposUseCase } from '../../../application/use-cases/get-all-tipos.use-case';
import { CreateTipoUseCase } from '../../../application/use-cases/create-tipo.use-case';
import { UpdateTipoUseCase } from '../../../application/use-cases/update-tipo.use-case';
import { GetAllModelosUseCase } from '../../../application/use-cases/get-all-modelos.use-case';
import { CreateModeloUseCase } from '../../../application/use-cases/create-modelo.use-case';
import { TipoActivo } from '../../../domain/models/tipo-activo.model';
import { ModeloActivo } from '../../../domain/models/modelo-activo.model';
import { TipoModelosModalComponent } from '../tipo-modelos-modal/tipo-modelos-modal.component';

@Component({
  selector: 'app-tipos-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, TipoModelosModalComponent],
  templateUrl: './tipos-tab.component.html'
})
export class TiposTabComponent implements OnInit {
  private getAllTiposUC = inject(GetAllTiposUseCase);
  private createTipoUC = inject(CreateTipoUseCase);
  private updateTipoUC = inject(UpdateTipoUseCase);
  private getAllModelosUC = inject(GetAllModelosUseCase);
  private createModeloUC = inject(CreateModeloUseCase);

  @Output() countChanged = new EventEmitter<number>();
  @Output() showToast = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  tipos = signal<TipoActivo[]>([]);
  allModelos = signal<ModeloActivo[]>([]);
  loadingTipos = signal(false);
  saving = signal(false);
  updatingTipo = signal(false);
  showForm = signal(false);
  newNombre = '';
  newMarcaInicial = '';
  newModeloInicial = '';
  newAdmiteSoftware = false;
  newAdmiteSim = false;
  formError = signal<string | null>(null);
  editingTipoId = signal<string | null>(null);
  editNombre = '';
  editError = signal<string | null>(null);
  newlyCreatedId = signal<string | null>(null);
  searchTiposTerm = signal('');

  selectedTipoParaModelos = signal<TipoActivo | null>(null);
  isModelosModalOpen = signal(false);

  modelosCountByTipo = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const m of this.allModelos()) {
      if (m.estado === 'ACTIVO') {
        counts[m.tipoActivoId] = (counts[m.tipoActivoId] || 0) + 1;
      }
    }
    return counts;
  });

  currentTiposPage = signal(1);
  pageSize = 10;

  filteredTipos = computed(() => {
    const term = this.searchTiposTerm().toLowerCase().trim();
    return this.tipos().filter(t =>
      !term || t.nombre.toLowerCase().includes(term)
    );
  });

  paginatedTipos = computed(() => {
    const list = this.filteredTipos();
    const start = (this.currentTiposPage() - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  startTiposIndex = computed(() => {
    if (this.filteredTipos().length === 0) return 0;
    return (this.currentTiposPage() - 1) * this.pageSize + 1;
  });

  endTiposIndex = computed(() => {
    const end = this.currentTiposPage() * this.pageSize;
    const total = this.filteredTipos().length;
    return end > total ? total : end;
  });

  totalTiposPages = computed(() => Math.max(1, Math.ceil(this.filteredTipos().length / this.pageSize)));

  constructor() {
    effect(() => {
      this.filteredTipos();
      setTimeout(() => this.currentTiposPage.set(1), 0);
    });
  }

  ngOnInit() {
    this.loadTipos();
    this.loadModelos();
  }

  loadTipos() {
    this.loadingTipos.set(true);
    this.getAllTiposUC.execute().subscribe({
      next: (tipos) => { 
        this.tipos.set(tipos); 
        this.loadingTipos.set(false);
        this.countChanged.emit(tipos.length);
      },
      error: () => { this.loadingTipos.set(false); }
    });
  }

  loadModelos() {
    this.getAllModelosUC.execute().subscribe({
      next: (modelos) => this.allModelos.set(modelos),
      error: () => {}
    });
  }

  openNewForm() {
    this.showForm.set(true);
    this.newNombre = '';
    this.newMarcaInicial = '';
    this.newModeloInicial = '';
    this.newAdmiteSoftware = false;
    this.newAdmiteSim = false;
    this.formError.set(null);
  }

  cancelNew() {
    this.showForm.set(false);
    this.newNombre = '';
    this.newMarcaInicial = '';
    this.newModeloInicial = '';
    this.newAdmiteSoftware = false;
    this.newAdmiteSim = false;
    this.formError.set(null);
  }

  saveNew() {
    const nombre = this.newNombre.trim();
    const marcaIni = this.newMarcaInicial.trim();
    const modeloIni = this.newModeloInicial.trim();
    if (!nombre) { this.formError.set('El nombre es obligatorio.'); return; }
    if (nombre.length < 3) { this.formError.set('Mínimo 3 caracteres.'); return; }
    if ((marcaIni && !modeloIni) || (!marcaIni && modeloIni)) {
      this.formError.set('Si indicas una marca o modelo inicial, debes completar ambos campos.');
      return;
    }
    this.formError.set(null);
    this.saving.set(true);
    this.createTipoUC.execute({ nombre, admiteSoftware: this.newAdmiteSoftware, admiteSim: this.newAdmiteSim }).subscribe({
      next: (created) => {
        const finalizeCreation = (extraMsg = '') => {
          this.saving.set(false);
          this.showForm.set(false);
          this.newNombre = '';
          this.newMarcaInicial = '';
          this.newModeloInicial = '';
          this.newAdmiteSoftware = false;
          this.newAdmiteSim = false;
          this.loadTipos();
          this.loadModelos();
          this.newlyCreatedId.set(created.id);
          this.showToast.emit({
            type: 'success',
            message: `Tipo "${created.nombre}" creado exitosamente.${extraMsg}`
          });
          setTimeout(() => this.newlyCreatedId.set(null), 3000);
          this.openModelosModal(created);
        };

        if (marcaIni && modeloIni) {
          this.createModeloUC.execute({
            tipoActivoId: created.id,
            marca: marcaIni,
            modelo: modeloIni
          }).subscribe({
            next: () => finalizeCreation(` Se registró el modelo inicial ${marcaIni} ${modeloIni}.`),
            error: () => finalizeCreation()
          });
        } else {
          finalizeCreation();
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err.error?.message || 'Error al crear el tipo.');
      }
    });
  }

  startEdit(tipo: TipoActivo) {
    this.editingTipoId.set(tipo.id);
    this.editNombre = tipo.nombre;
    this.editError.set(null);
  }

  cancelEdit() {
    this.editingTipoId.set(null);
    this.editNombre = '';
    this.editError.set(null);
  }

  saveEdit(tipo: TipoActivo) {
    const nombre = this.editNombre.trim();
    if (!nombre) { this.editError.set('El nombre es obligatorio.'); return; }
    if (nombre.length < 3) { this.editError.set('Mínimo 3 caracteres.'); return; }
    this.editError.set(null);
    this.updatingTipo.set(true);
    this.updateTipoUC.execute(tipo.id, { nombre }).subscribe({
      next: (updated) => {
        this.updatingTipo.set(false);
        this.editingTipoId.set(null);
        this.loadTipos();
        this.showToast.emit({ type: 'success', message: `Tipo actualizado a "${updated.nombre}".` });
      },
      error: (err) => {
        this.updatingTipo.set(false);
        this.editError.set(err.error?.message || 'Error al actualizar.');
      }
    });
  }

  toggleEstadoTipo(tipo: TipoActivo) {
    const newEstado = tipo.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.updatingTipo.set(true);
    this.updateTipoUC.execute(tipo.id, { estado: newEstado }).subscribe({
      next: () => {
        this.updatingTipo.set(false);
        this.loadTipos();
        this.showToast.emit({ type: 'success', message: `"${tipo.nombre}" marcado como ${newEstado}.` });
      },
      error: (err) => {
        this.updatingTipo.set(false);
        this.showToast.emit({ type: 'error', message: err.error?.message || 'Error al cambiar estado.' });
      }
    });
  }

  toggleAdmiteSoftware(tipo: TipoActivo) {
    const newAdmite = !tipo.admiteSoftware;
    this.updatingTipo.set(true);
    this.updateTipoUC.execute(tipo.id, { admiteSoftware: newAdmite }).subscribe({
      next: () => {
        this.updatingTipo.set(false);
        this.loadTipos();
        this.showToast.emit({
          type: 'success',
          message: `"${tipo.nombre}" ahora ${newAdmite ? 'admite aplicativos' : 'no admite aplicativos'}.`
        });
      },
      error: (err) => {
        this.updatingTipo.set(false);
        this.showToast.emit({ type: 'error', message: err.error?.message || 'Error al actualizar soporte de software.' });
      }
    });
  }

  toggleAdmiteSim(tipo: TipoActivo) {
    const newAdmite = !tipo.admiteSim;
    this.updatingTipo.set(true);
    this.updateTipoUC.execute(tipo.id, { admiteSim: newAdmite }).subscribe({
      next: () => {
        this.updatingTipo.set(false);
        this.loadTipos();
        this.showToast.emit({
          type: 'success',
          message: `"${tipo.nombre}" ahora ${newAdmite ? 'admite tarjetas SIM' : 'no admite tarjetas SIM'}.`
        });
      },
      error: (err) => {
        this.updatingTipo.set(false);
        this.showToast.emit({ type: 'error', message: err.error?.message || 'Error al actualizar soporte de SIM.' });
      }
    });
  }

  prevTiposPage() { if (this.currentTiposPage() > 1) this.currentTiposPage.update(p => p - 1); }
  nextTiposPage() { if (this.currentTiposPage() < this.totalTiposPages()) this.currentTiposPage.update(p => p + 1); }

  openModelosModal(tipo: TipoActivo) {
    this.selectedTipoParaModelos.set(tipo);
    this.isModelosModalOpen.set(true);
  }

  closeModelosModal() {
    this.isModelosModalOpen.set(false);
    this.selectedTipoParaModelos.set(null);
  }

  onModelosChanged() {
    this.loadModelos();
  }
}
