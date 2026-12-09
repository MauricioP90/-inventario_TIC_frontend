import { Observable } from 'rxjs';
import {
  ActivoTelemetryLog,
  DeviceEnrollmentTicket,
  TelemetryDeviceToken,
  TelemetryOverviewResponse,
  TelemetrySettings,
  RegisterHeartbeatDto,
  ResolveControversyDto,
  ResolveControversyResponse
} from '../models/telemetry.model';

export abstract class TelemetryRepository {
  abstract getOverview(): Observable<TelemetryOverviewResponse>;
  abstract getHistoryByActivo(activoId: string, limit?: number): Observable<ActivoTelemetryLog[]>;
  abstract registerHeartbeat(dto: RegisterHeartbeatDto): Observable<ActivoTelemetryLog>;
  abstract getSettings(): Observable<TelemetrySettings>;
  abstract updateSettings(settings: Partial<TelemetrySettings>): Observable<TelemetrySettings>;
  abstract sendTestAlert(testPhone?: string): Observable<{ success: boolean; uuid?: string; message: string }>;
  abstract resolveControversy(logId: string, dto: ResolveControversyDto): Observable<ResolveControversyResponse>;

  // ADR-010: Enrolamiento QR y ciclo de vida de tokens individuales
  abstract issueEnrollmentTicket(activoId: string): Observable<DeviceEnrollmentTicket>;
  abstract getActivoDeviceTokens(activoId: string): Observable<TelemetryDeviceToken[]>;
  abstract getFleetDeviceTokens(): Observable<TelemetryDeviceToken[]>;
  abstract revokeDeviceToken(tokenId: string, reason?: string): Observable<TelemetryDeviceToken>;
}
