import { Area } from './area.model';
import { Cargo } from './cargo.model';
import { Location } from '../../../locations/domain/models/location.model';

export interface Responsable {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  role?: Cargo | string | null;
  area?: Area | null;
  cargo?: Cargo | null;
  tipoDocumento?: string;
  numeroDocumento?: string;
  identificacion?: string;
  fechaExpedicionDocumento?: string | null;
  direccion?: string;
  address?: string;
  ciudad?: string;
  lugarExpedicion?: string;
  expedicion?: string;
  ciudadExpedicion?: string;
  estado: 'ACTIVO' | 'INACTIVO';
  locationIds: string[];
  // Campos visuales opcionales (mapeados desde el adapter)
  locations?: Location[];
  totalActivos?: number;
  totalSIMCards?: number;
}

export type CreateResponsableDto = Omit<Responsable, 'id' | 'locations' | 'totalActivos' | 'totalSIMCards'>;
export type UpdateResponsableDto = Partial<CreateResponsableDto>;
