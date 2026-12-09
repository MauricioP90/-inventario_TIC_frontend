import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { TelemetryRepository } from '../../domain/repositories/telemetry.repository';
import {
  ActivoTelemetryLog,
  DeviceEnrollmentTicket,
  TelemetryDeviceToken,
  TelemetryOverviewResponse,
  TelemetrySettings,
  RegisterHeartbeatDto,
  ResolveControversyDto,
  ResolveControversyResponse
} from '../../domain/models/telemetry.model';

@Injectable({ providedIn: 'root' })
export class HttpTelemetryRepository implements TelemetryRepository {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/telemetry`;

  getOverview(): Observable<TelemetryOverviewResponse> {
    return this.http.get<TelemetryOverviewResponse>(`${this.baseUrl}/overview`);
  }

  getHistoryByActivo(activoId: string, limit: number = 50): Observable<ActivoTelemetryLog[]> {
    return this.http.get<ActivoTelemetryLog[]>(`${this.baseUrl}/activos/${activoId}`, {
      params: { limit: String(limit) }
    });
  }

  registerHeartbeat(dto: RegisterHeartbeatDto): Observable<ActivoTelemetryLog> {
    return this.http.post<ActivoTelemetryLog>(`${this.baseUrl}/heartbeat`, dto);
  }

  getSettings(): Observable<TelemetrySettings> {
    return this.http.get<TelemetrySettings>(`${this.baseUrl}/settings`);
  }

  updateSettings(settings: Partial<TelemetrySettings>): Observable<TelemetrySettings> {
    return this.http.put<TelemetrySettings>(`${this.baseUrl}/settings`, settings);
  }

  sendTestAlert(testPhone?: string): Observable<{ success: boolean; uuid?: string; message: string }> {
    return this.http.post<{ success: boolean; uuid?: string; message: string }>(`${this.baseUrl}/test-alert`, { testPhone });
  }

  resolveControversy(logId: string, dto: ResolveControversyDto): Observable<ResolveControversyResponse> {
    return this.http.patch<ResolveControversyResponse>(`${this.baseUrl}/controversies/${logId}/resolve`, dto);
  }

  issueEnrollmentTicket(activoId: string): Observable<DeviceEnrollmentTicket> {
    return this.http.post<DeviceEnrollmentTicket>(`${this.baseUrl}/devices/${activoId}/enrollment-ticket`, {});
  }

  getActivoDeviceTokens(activoId: string): Observable<TelemetryDeviceToken[]> {
    return this.http.get<TelemetryDeviceToken[]>(`${this.baseUrl}/devices/${activoId}/tokens`);
  }

  getFleetDeviceTokens(): Observable<TelemetryDeviceToken[]> {
    return this.http.get<TelemetryDeviceToken[]>(`${this.baseUrl}/devices/tokens`);
  }

  revokeDeviceToken(tokenId: string, reason?: string): Observable<TelemetryDeviceToken> {
    return this.http.post<TelemetryDeviceToken>(`${this.baseUrl}/devices/tokens/${tokenId}/revoke`, {
      reason: reason || 'REVOCADO_MANUALMENTE'
    });
  }
}
