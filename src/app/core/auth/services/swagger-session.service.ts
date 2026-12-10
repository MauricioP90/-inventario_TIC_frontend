import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface SwaggerSessionResponse {
  launchPath: string;
}

@Injectable({ providedIn: 'root' })
export class SwaggerSessionService {
  private readonly http = inject(HttpClient);

  createSession(): Observable<SwaggerSessionResponse> {
    return this.http.post<SwaggerSessionResponse>(`${environment.apiUrl}/docs/session`, {});
  }
}
