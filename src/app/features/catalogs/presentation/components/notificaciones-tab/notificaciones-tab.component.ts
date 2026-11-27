import {
  Component, OnInit, inject, signal, computed, Output, EventEmitter
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  NotificationRecipient,
  NOTIFICATION_EVENTS_CATALOG,
  NotificationEventDefinition
} from '../../../domain/models/notification-recipient.model';
import { GetAllNotificationRecipientsUseCase } from '../../../application/use-cases/get-all-notification-recipients.use-case';
import { CreateNotificationRecipientUseCase } from '../../../application/use-cases/create-notification-recipient.use-case';
import { UpdateNotificationRecipientUseCase } from '../../../application/use-cases/update-notification-recipient.use-case';
import { DeleteNotificationRecipientUseCase } from '../../../application/use-cases/delete-notification-recipient.use-case';
import { ToggleNotificationRecipientUseCase } from '../../../application/use-cases/toggle-notification-recipient.use-case';

@Component({
  selector: 'app-notificaciones-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notificaciones-tab.component.html'
})
export class NotificacionesTabComponent implements OnInit {
  private getAllRecipientsUC = inject(GetAllNotificationRecipientsUseCase);
  private createRecipientUC = inject(CreateNotificationRecipientUseCase);
  private updateRecipientUC = inject(UpdateNotificationRecipientUseCase);
  private deleteRecipientUC = inject(DeleteNotificationRecipientUseCase);
  private toggleRecipientUC = inject(ToggleNotificationRecipientUseCase);

  @Output() countChanged = new EventEmitter<number>();
  @Output() showToast = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  availableEvents: NotificationEventDefinition[] = NOTIFICATION_EVENTS_CATALOG;

  recipients = signal<NotificationRecipient[]>([]);
  loadingRecipients = signal(false);
  savingRecipient = signal(false);
  searchRecipientsTerm = '';
  showRecipientModal = signal(false);
  editingRecipientId = signal<string | null>(null);
  recipientFormError = signal<string | null>(null);

  recipientForm = {
    nombre: '',
    email: '',
    area: '',
    tipoCopia: 'CC' as 'CC' | 'BCC',
    isActive: true,
    eventos: ['DESPACHO_TRASLADO', 'RECEPCION_TRASLADO'] as string[]
  };

  filteredRecipients = computed(() => {
    const term = this.searchRecipientsTerm.toLowerCase().trim();
    return this.recipients().filter(r =>
      !term ||
      r.nombre.toLowerCase().includes(term) ||
      r.email.toLowerCase().includes(term) ||
      r.area.toLowerCase().includes(term) ||
      (r.eventos && r.eventos.some(e => e.toLowerCase().includes(term)))
    );
  });

  activeRecipientsCount = computed(() => {
    return this.recipients().filter(r => r.isActive).length;
  });

  ngOnInit() {
    this.loadRecipients();
  }

  loadRecipients() {
    this.loadingRecipients.set(true);
    this.getAllRecipientsUC.execute().subscribe({
      next: (data) => {
        this.recipients.set(data);
        this.loadingRecipients.set(false);
        this.countChanged.emit(data.length);
      },
      error: () => {
        this.loadingRecipients.set(false);
      }
    });
  }

  openRecipientModal(recipient?: NotificationRecipient) {
    this.recipientFormError.set(null);
    if (recipient) {
      this.editingRecipientId.set(recipient.id || null);
      this.recipientForm = {
        nombre: recipient.nombre,
        email: recipient.email,
        area: recipient.area,
        tipoCopia: recipient.tipoCopia || 'CC',
        isActive: recipient.isActive !== false,
        eventos: recipient.eventos && recipient.eventos.length > 0
          ? [...recipient.eventos]
          : ['DESPACHO_TRASLADO', 'RECEPCION_TRASLADO']
      };
    } else {
      this.editingRecipientId.set(null);
      this.recipientForm = {
        nombre: '',
        email: '',
        area: '',
        tipoCopia: 'CC',
        isActive: true,
        eventos: ['DESPACHO_TRASLADO', 'RECEPCION_TRASLADO']
      };
    }
    this.showRecipientModal.set(true);
  }

  closeRecipientModal() {
    this.showRecipientModal.set(false);
    this.editingRecipientId.set(null);
    this.recipientFormError.set(null);
  }

  isEventSelected(eventId: string): boolean {
    return this.recipientForm.eventos.includes(eventId);
  }

  toggleEventSelection(eventId: string) {
    if (eventId === 'TODOS') {
      if (this.recipientForm.eventos.includes('TODOS')) {
        this.recipientForm.eventos = ['DESPACHO_TRASLADO', 'RECEPCION_TRASLADO'];
      } else {
        this.recipientForm.eventos = ['TODOS'];
      }
      return;
    }

    let list = this.recipientForm.eventos.filter(e => e !== 'TODOS');

    if (list.includes(eventId)) {
      list = list.filter(e => e !== eventId);
    } else {
      list.push(eventId);
    }

    if (list.length === 0) {
      list = [eventId];
    }

    this.recipientForm.eventos = list;
  }

  getEventShortLabel(eventId: string): string {
    const found = this.availableEvents.find(e => e.id === eventId);
    return found ? found.shortLabel : eventId;
  }

  getEventBadgeClass(eventId: string): string {
    const found = this.availableEvents.find(e => e.id === eventId);
    return found ? found.badgeClass : 'bg-slate-100 text-slate-700 border-slate-200';
  }

  saveRecipient() {
    const { nombre, email, area, tipoCopia, isActive, eventos } = this.recipientForm;

    if (!nombre.trim()) {
      this.recipientFormError.set('El nombre del destinatario es obligatorio.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      this.recipientFormError.set('Ingresa un correo electrónico válido.');
      return;
    }
    if (!area.trim()) {
      this.recipientFormError.set('El área o departamento es obligatorio.');
      return;
    }
    if (!eventos || eventos.length === 0) {
      this.recipientFormError.set('Debes seleccionar al menos un evento para notificar.');
      return;
    }

    this.recipientFormError.set(null);
    this.savingRecipient.set(true);

    const editId = this.editingRecipientId();

    if (editId) {
      this.updateRecipientUC.execute(editId, { nombre, email, area, tipoCopia, isActive, eventos }).subscribe({
        next: () => {
          this.savingRecipient.set(false);
          this.closeRecipientModal();
          this.loadRecipients();
          this.showToast.emit({ type: 'success', message: `Destinatario "${nombre}" actualizado correctamente.` });
        },
        error: (err) => {
          this.savingRecipient.set(false);
          this.recipientFormError.set(err.error?.error || 'Error al actualizar el destinatario.');
        }
      });
    } else {
      this.createRecipientUC.execute({ nombre, email, area, tipoCopia, isActive, eventos }).subscribe({
        next: () => {
          this.savingRecipient.set(false);
          this.closeRecipientModal();
          this.loadRecipients();
          this.showToast.emit({ type: 'success', message: `Destinatario "${nombre}" registrado en la matriz de notificaciones.` });
        },
        error: (err) => {
          this.savingRecipient.set(false);
          this.recipientFormError.set(err.error?.error || 'Error al registrar el destinatario.');
        }
      });
    }
  }

  toggleRecipientStatus(rec: NotificationRecipient) {
    if (!rec.id) return;
    this.toggleRecipientUC.execute(rec.id).subscribe({
      next: (updated) => {
        this.loadRecipients();
        this.showToast.emit({ type: 'success', message: `Destinatario "${rec.nombre}" marcado como ${updated.isActive ? 'Activo' : 'Inactivo'}.` });
      },
      error: (err) => {
        this.showToast.emit({ type: 'error', message: err.error?.error || 'Error al cambiar estado.' });
      }
    });
  }

  deleteRecipient(rec: NotificationRecipient) {
    if (!rec.id) return;
    const confirm = window.confirm(`¿Estás seguro de eliminar a "${rec.nombre}" (${rec.email}) de las notificaciones automáticas?`);
    if (!confirm) return;

    this.deleteRecipientUC.execute(rec.id).subscribe({
      next: () => {
        this.loadRecipients();
        this.showToast.emit({ type: 'success', message: `Destinatario "${rec.nombre}" eliminado del catálogo.` });
      },
      error: (err) => {
        this.showToast.emit({ type: 'error', message: err.error?.error || 'Error al eliminar destinatario.' });
      }
    });
  }

  getInitials(name: string): string {
    if (!name) return 'DN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
}
