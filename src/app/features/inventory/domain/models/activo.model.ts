import { Location } from "../../../locations/domain/models/location.model";
import { Responsable } from "../../../responsables/domain/models/responsable.model";
import { Area } from "../../../responsables/domain/models/area.model";
import { SimCard } from "../../../sim-cards/domain/models/sim-card.model";

export enum EstadoActivo {
  DISPONIBLE = 'DISPONIBLE',
  OPERACION = 'OPERACION',
  MANTENIMIENTO = 'MANTENIMIENTO',
  BAJA = 'BAJA',
  RECHAZADO = 'RECHAZADO',
  EN_TRANSITO = 'EN_TRANSITO'
}

export interface ActivoMetadata {
  statuses: { id: EstadoActivo; label: string }[];
  types: { id: string; label: string; admiteSoftware?: boolean; admiteTelemetria?: boolean; admiteSim?: boolean }[];
  bodegas: { id: string; nombre: string }[];
}

export interface Activo {
  id: string;
  placa: string;
  tipoActivoId: string;
  marca: string;
  modelo: string;
  serial: string;
  estado: EstadoActivo;
  fechaIngreso: string;
  locationId: string;
  responsibleId: string;
  areaId: string;
  facturaUrl?: string;
  location?: Location;
  responsible?: Responsable;
  area?: Area;
  tipo?: string;
  tipoActivo?: { id: string; nombre: string; estado?: string; admiteSoftware?: boolean; admiteTelemetria?: boolean; admiteSim?: boolean };
  simCards?: SimCard[];
  simCard?: SimCard | null;
  precioCompra?: number;
}

export type CreateActivoDto = Omit<Activo, 'id' | 'location' | 'responsible' | 'area' | 'simCards' | 'simCard'> & {
  justification?: string;
  changedByUser?: string;
  maintenanceModalidad?: string;
  maintenanceTipo?: string;
  maintenanceCostoEstimado?: number;
  maintenanceTecnicoResponsable?: string;
};
export type UpdateActivoDto = Partial<CreateActivoDto>;

export interface SearchActivosFilters {
  search?: string;
  tipoActivoId?: string;
  locationId?: string;
  responsibleId?: string;
  estado?: string;
  modelo?: string;
  page?: number;
  limit?: number;
}

export interface SearchActivosResponse {
  data: Activo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

