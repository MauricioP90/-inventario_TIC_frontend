import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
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
export class GetTelemetryOverviewUseCase {
  private repo = inject(TelemetryRepository);

  execute(): Observable<TelemetryOverviewResponse> {
    return this.repo.getOverview();
  }
}

@Injectable({ providedIn: 'root' })
export class GetActivoTelemetryHistoryUseCase {
  private repo = inject(TelemetryRepository);

  execute(activoId: string, limit: number = 200): Observable<ActivoTelemetryLog[]> {
    return this.repo.getHistoryByActivo(activoId, limit);
  }
}

@Injectable({ providedIn: 'root' })
export class RegisterDeviceHeartbeatUseCase {
  private repo = inject(TelemetryRepository);

  execute(dto: RegisterHeartbeatDto): Observable<ActivoTelemetryLog> {
    return this.repo.registerHeartbeat(dto);
  }
}

@Injectable({ providedIn: 'root' })
export class UpdateTelemetrySettingsUseCase {
  private repo = inject(TelemetryRepository);

  execute(settings: Partial<TelemetrySettings>): Observable<TelemetrySettings> {
    return this.repo.updateSettings(settings);
  }
}

@Injectable({ providedIn: 'root' })
export class SendTelemetryTestAlertUseCase {
  private repo = inject(TelemetryRepository);

  execute(testPhone?: string): Observable<{ success: boolean; uuid?: string; message: string }> {
    return this.repo.sendTestAlert(testPhone);
  }
}

@Injectable({ providedIn: 'root' })
export class ResolveTelemetryControversyUseCase {
  private repo = inject(TelemetryRepository);

  execute(logId: string, dto: ResolveControversyDto): Observable<ResolveControversyResponse> {
    return this.repo.resolveControversy(logId, dto);
  }
}

@Injectable({ providedIn: 'root' })
export class IssueDeviceEnrollmentTicketUseCase {
  private repo = inject(TelemetryRepository);

  execute(activoId: string): Observable<DeviceEnrollmentTicket> {
    return this.repo.issueEnrollmentTicket(activoId);
  }
}

@Injectable({ providedIn: 'root' })
export class GetActivoDeviceTokensUseCase {
  private repo = inject(TelemetryRepository);

  execute(activoId: string): Observable<TelemetryDeviceToken[]> {
    return this.repo.getActivoDeviceTokens(activoId);
  }
}

@Injectable({ providedIn: 'root' })
export class GetFleetDeviceTokensUseCase {
  private repo = inject(TelemetryRepository);

  execute(): Observable<TelemetryDeviceToken[]> {
    return this.repo.getFleetDeviceTokens();
  }
}

@Injectable({ providedIn: 'root' })
export class RevokeDeviceTokenUseCase {
  private repo = inject(TelemetryRepository);

  execute(tokenId: string, reason?: string): Observable<TelemetryDeviceToken> {
    return this.repo.revokeDeviceToken(tokenId, reason);
  }
}
