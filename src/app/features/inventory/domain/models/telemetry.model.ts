export type TelemetryStatus =
  | 'CONFORME'
  | 'EN_TRANSITO_AUTORIZADO'
  | 'CONTROVERSIA_UBICACION'
  | 'SIN_COORDENADAS_SEDE';

export type ControversyResolutionStatus = 'PENDIENTE' | 'RESUELTA' | 'DESCARTADA';

export type ControversyResolutionType =
  | 'TRASLADO_REGULARIZADO'
  | 'COORDENADA_SEDE_AJUSTADA'
  | 'FALSO_POSITIVO_GPS'
  | 'SABOTAJE_ATENDIDO'
  | 'MANTENIMIENTO_REGISTRADO'
  | 'AUTO_NORMALIZADA'
  | 'OTRO';

export interface ActivoTelemetryLog {
  id: string;
  activoId: string;
  placa: string;
  reportedCoords: string;
  reportedIp?: string | null;
  ipAddress?: string | null;
  expectedLocationId?: string | null;
  expectedLocationName?: string | null;
  expectedCoords?: string | null;
  detectedLocationId?: string | null;
  detectedLocationName?: string | null;
  distanceKm?: number | null;
  precisionMetros?: number | null;
  gpsProveedor?: string | null;
  bateriaNivel?: number | null;
  bateriaCargando?: boolean | null;
  redTipo?: string | null;
  isMock?: boolean;
  tamperingAlert?: string | null;
  status: TelemetryStatus;
  alertSent: boolean;
  notificationUuid?: string | null;
  observaciones?: string | null;
  reportedAt: string;
  resolutionStatus?: ControversyResolutionStatus | null;
  resolutionType?: ControversyResolutionType | null;
  resolutionNotes?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
}

export interface ResolveControversyDto {
  resolutionStatus?: 'RESUELTA' | 'DESCARTADA';
  resolutionType: ControversyResolutionType;
  resolutionNotes: string;
  applyToAllOpenForActivo?: boolean;
}

export interface ResolveControversyResponse {
  resolvedLog: ActivoTelemetryLog;
  additionalClosedCount: number;
}

export interface TelemetrySettings {
  toleranceKm: number;
  cooldownHours: number;
  alertsEnabled: boolean;
  whatsappEnabled?: boolean;
  whatsappNotifyCustodian?: boolean;
  whatsappCargoIds?: string[];
  hasAdminPassword?: boolean;
  adminPassword?: string;
  updatedAt?: string;
}

export interface TelemetryOverviewResponse {
  settings: TelemetrySettings;
  latestByActivo: Record<string, ActivoTelemetryLog>;
  recentControversies: ActivoTelemetryLog[];
}

export interface RegisterHeartbeatDto {
  placa: string;
  latitud: number;
  longitud: number;
  ipAddress?: string;
  toleranceKm?: number;
  forceAlert?: boolean;
  precisionMetros?: number;
  gpsProveedor?: string;
  bateriaNivel?: number;
  bateriaCargando?: boolean;
  redTipo?: string;
}

export type TelemetryDeviceTokenStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED';

export interface TelemetryDeviceToken {
  id: string;
  activoId: string;
  placa: string;
  tokenPrefix: string;
  status: TelemetryDeviceTokenStatus;
  deviceFingerprint: string | null;
  issuedBy: string | null;
  issuedAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  revokeReason: string | null;
}

export interface DeviceEnrollmentTicket {
  ticketId: string;
  activoId: string;
  placa: string;
  enrollmentCode: string;
  qrPayload: string;
  expiresAt: string;
  ttlMinutes: number;
}
