import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Activo } from '../../../../features/inventory/domain/models/activo.model';
import {
  InstalledSoftwareEvaluation,
  SoftwareHistoryDetail,
  SoftwareApp,
  SoftwareVersion
} from '../../../../features/catalogs/domain/models/software.model';
import {
  GetActivoInstalledSoftwareUseCase,
  GetActivoSoftwareHistoryUseCase,
  GetAllSoftwareAppsUseCase,
  GetAppVersionsUseCase,
  InstallActivoSoftwareUseCase,
  UpgradeActivoSoftwareUseCase,
  RetireActivoSoftwareUseCase
} from '../../../../features/catalogs/application/use-cases/software.use-cases';

export interface PreSelectedApp {
  appId: string;
  appName: string;
  versionId: string;
  versionNumber: string;
  esVigente?: boolean;
  licencia?: string;
  observaciones?: string;
}

@Component({
  selector: 'app-activo-software-section',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activo-software-section.component.html'
})
export class ActivoSoftwareSectionComponent implements OnInit, OnChanges {
  @Input() activo: Activo | null = null;
  @Input() canEdit = false;
  @Output() softwareChanged = new EventEmitter<void>();
  @Output() preSelectedAppsChange = new EventEmitter<PreSelectedApp[]>();

  private getInstalledSoftwareUC = inject(GetActivoInstalledSoftwareUseCase);
  private getHistoryUC = inject(GetActivoSoftwareHistoryUseCase);
  private getAllAppsUC = inject(GetAllSoftwareAppsUseCase);
  private getAppVersionsUC = inject(GetAppVersionsUseCase);
  private installUC = inject(InstallActivoSoftwareUseCase);
  private upgradeUC = inject(UpgradeActivoSoftwareUseCase);
  private retireUC = inject(RetireActivoSoftwareUseCase);

  isCreationMode = computed(() => !this.activo);
  preSelectedApps = signal<PreSelectedApp[]>([]);

  installedList = signal<InstalledSoftwareEvaluation[]>([]);
  historyList = signal<SoftwareHistoryDetail[]>([]);
  allApps = signal<SoftwareApp[]>([]);
  loadingInstalled = signal(false);

  showHistory = signal(false);
  localAlert = signal<{ type: 'success' | 'error', message: string } | null>(null);

  // Formulario Instalar
  showInstallForm = signal(false);
  installing = signal(false);
  selectedAppId = '';
  selectedVersionId = '';
  installLicencia = '';
  installObservaciones = '';
  availableVersions = signal<SoftwareVersion[]>([]);
  loadingVersions = signal(false);

  // Formulario Upgrade
  upgradingItem = signal<InstalledSoftwareEvaluation | null>(null);
  upgrading = signal(false);
  upgradeVersionId = '';
  upgradeLicencia = '';

  // Formulario Retirar
  retiringItem = signal<InstalledSoftwareEvaluation | null>(null);
  retiring = signal(false);
  retireMotivo = '';

  uninstalledApps = signal<SoftwareApp[]>([]);

  ngOnInit() {
    this.loadAllApps();
    if (this.activo) {
      this.refreshData();
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['activo']) {
      if (this.activo) {
        this.preSelectedApps.set([]);
        this.refreshData();
      } else {
        this.installedList.set([]);
        this.historyList.set([]);
        this.computeUninstalledApps();
      }
    }
  }

  loadAllApps() {
    this.getAllAppsUC.execute().subscribe({
      next: (apps) => {
        this.allApps.set(apps.filter(a => a.estado === 'ACTIVO'));
        this.computeUninstalledApps();
      },
      error: (err) => console.error('Error loading software apps', err)
    });
  }

  refreshData() {
    if (!this.activo) return;
    this.loadingInstalled.set(true);

    this.getInstalledSoftwareUC.execute(this.activo.id).subscribe({
      next: (items) => {
        this.installedList.set(items);
        this.loadingInstalled.set(false);
        this.computeUninstalledApps();
      },
      error: (err) => {
        this.loadingInstalled.set(false);
        console.error('Error loading installed software', err);
      }
    });

    this.getHistoryUC.execute(this.activo.id).subscribe({
      next: (history) => this.historyList.set(history),
      error: (err) => console.error('Error loading software history', err)
    });
  }

  computeUninstalledApps() {
    if (this.isCreationMode()) {
      const preSelectedIds = new Set(this.preSelectedApps().map(i => i.appId));
      this.uninstalledApps.set(this.allApps().filter(a => !preSelectedIds.has(a.id)));
      return;
    }

    const installedAppIds = new Set(this.installedList().map(i => i.appId));
    this.uninstalledApps.set(this.allApps().filter(a => !installedAppIds.has(a.id)));
  }

  openInstallForm() {
    this.selectedAppId = '';
    this.selectedVersionId = '';
    this.installLicencia = '';
    this.installObservaciones = '';
    this.availableVersions.set([]);
    this.computeUninstalledApps();
    this.showInstallForm.set(true);
    this.upgradingItem.set(null);
    this.retiringItem.set(null);
  }

  onAppSelected() {
    if (!this.selectedAppId) return;
    this.loadingVersions.set(true);
    this.getAppVersionsUC.execute(this.selectedAppId).subscribe({
      next: (versions) => {
        this.availableVersions.set(versions);
        // Pre-seleccionar la versión vigente si existe
        const vigente = versions.find(v => v.esVigente);
        if (vigente) {
          this.selectedVersionId = vigente.id;
        } else if (versions.length > 0) {
          this.selectedVersionId = versions[0].id;
        }
        this.loadingVersions.set(false);
      },
      error: () => {
        this.loadingVersions.set(false);
        this.showAlert('error', 'Error al consultar versiones de la aplicación.');
      }
    });
  }

  submitInstall() {
    if (!this.selectedVersionId) return;

    if (this.isCreationMode()) {
      const app = this.allApps().find(a => a.id === this.selectedAppId);
      const version = this.availableVersions().find(v => v.id === this.selectedVersionId);
      if (!app || !version) return;

      const newItem: PreSelectedApp = {
        appId: app.id,
        appName: app.nombre,
        versionId: version.id,
        versionNumber: version.version,
        esVigente: version.esVigente,
        licencia: this.installLicencia.trim() || undefined,
        observaciones: this.installObservaciones.trim() || undefined
      };

      this.preSelectedApps.update(list => [...list, newItem]);
      this.preSelectedAppsChange.emit(this.preSelectedApps());
      this.computeUninstalledApps();
      this.showInstallForm.set(false);
      this.selectedAppId = '';
      this.selectedVersionId = '';
      this.installLicencia = '';
      this.installObservaciones = '';
      this.showAlert('success', `Aplicativo "${app.nombre}" agregado para instalación inicial.`);
      return;
    }

    if (!this.activo) return;
    this.installing.set(true);
    this.installUC.execute(this.activo.id, {
      softwareVersionId: this.selectedVersionId,
      licencia: this.installLicencia.trim() || undefined,
      observaciones: this.installObservaciones.trim() || undefined
    }).subscribe({
      next: () => {
        this.showAlert('success', 'Software instalado correctamente.');
        this.showInstallForm.set(false);
        this.installing.set(false);
        this.refreshData();
        this.softwareChanged.emit();
      },
      error: (err) => {
        this.showAlert('error', err.error?.message || err.message || 'Error al instalar software.');
        this.installing.set(false);
      }
    });
  }

  removePreSelected(appId: string) {
    this.preSelectedApps.update(list => list.filter(i => i.appId !== appId));
    this.preSelectedAppsChange.emit(this.preSelectedApps());
    this.computeUninstalledApps();
  }

  openUpgrade(item: InstalledSoftwareEvaluation) {
    this.upgradingItem.set(item);
    this.upgradeLicencia = item.licencia || '';
    this.showInstallForm.set(false);
    this.retiringItem.set(null);

    this.getAppVersionsUC.execute(item.appId).subscribe({
      next: (versions) => {
        this.availableVersions.set(versions);
        const vigente = versions.find(v => v.esVigente);
        if (vigente) {
          this.upgradeVersionId = vigente.id;
        } else if (versions.length > 0) {
          this.upgradeVersionId = versions[0].id;
        }
      }
    });
  }

  submitUpgrade() {
    const item = this.upgradingItem();
    if (!this.activo || !item || !this.upgradeVersionId) return;

    this.upgrading.set(true);
    this.upgradeUC.execute(this.activo.id, {
      newSoftwareVersionId: this.upgradeVersionId,
      licencia: this.upgradeLicencia.trim() || undefined
    }).subscribe({
      next: () => {
        this.showAlert('success', `Software ${item.appName} actualizado con éxito.`);
        this.upgradingItem.set(null);
        this.upgrading.set(false);
        this.refreshData();
        this.softwareChanged.emit();
      },
      error: (err) => {
        this.showAlert('error', err.error?.message || err.message || 'Error al actualizar software.');
        this.upgrading.set(false);
      }
    });
  }

  openRetire(item: InstalledSoftwareEvaluation) {
    this.retiringItem.set(item);
    this.retireMotivo = '';
    this.showInstallForm.set(false);
    this.upgradingItem.set(null);
  }

  submitRetire() {
    const item = this.retiringItem();
    if (!item) return;

    this.retiring.set(true);
    this.retireUC.execute(item.historyId, {
      motivoRetiro: this.retireMotivo.trim() || undefined
    }).subscribe({
      next: () => {
        this.showAlert('success', `Software ${item.appName} retirado.`);
        this.retiringItem.set(null);
        this.retiring.set(false);
        this.refreshData();
        this.softwareChanged.emit();
      },
      error: (err) => {
        this.showAlert('error', err.error?.message || err.message || 'Error al retirar software.');
        this.retiring.set(false);
      }
    });
  }

  private showAlert(type: 'success' | 'error', message: string) {
    this.localAlert.set({ type, message });
    setTimeout(() => {
      if (this.localAlert()?.message === message) {
        this.localAlert.set(null);
      }
    }, 4500);
  }
}
