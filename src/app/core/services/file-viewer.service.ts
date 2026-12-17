import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class FileViewerService {
  private readonly http = inject(HttpClient);
  private readonly viewEndpoint = `${environment.apiUrl}/files/view`;

  /**
   * Descarga de forma autenticada (Bearer JWT) el archivo desde el backend
   * y lo abre en una nueva pestaña mediante Blob URL sin exponer el bucket S3.
   */
  open(fileRef: string | null | undefined): void {
    const ref = (fileRef || '').trim();
    if (!ref) return;

    // Abrir ventana síncronamente dentro del gesto de clic para evitar bloqueos de pop-up
    const popup = window.open('', '_blank');
    if (popup) {
      try {
        popup.opener = null;
      } catch {
        // Ignorar navegadores que restringen reasignar opener
      }
    }

    this.http.get(this.viewEndpoint, {
      params: { ref },
      responseType: 'blob'
    }).subscribe({
      next: (blob) => {
        const objectUrl = URL.createObjectURL(blob);
        if (popup && !popup.closed) {
          popup.location.href = objectUrl;
        } else {
          const anchor = document.createElement('a');
          anchor.href = objectUrl;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.click();
        }
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      },
      error: (err) => {
        if (popup && !popup.closed) {
          popup.close();
        }
        const status = err?.status ? ` (HTTP ${err.status})` : '';
        alert(`No se pudo cargar el documento desde el servidor${status}. Verifique que el archivo exista en el almacenamiento activo.`);
      }
    });
  }
}
