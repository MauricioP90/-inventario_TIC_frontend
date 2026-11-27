import { Movement, MovementStatus, MovementType, MOVEMENT_TYPE_LABELS } from '../../domain/models/movement.model';

export type MovementTabMode = 'PENDING' | 'HISTORY';
export type MovementViewMode = 'TABLE' | 'CARDS';
export type DateRangePreset = 'ALL' | 'TODAY' | '7D' | '30D';

export interface MovementStatusBadge {
  label: string;
  classes: string;
}

export interface MovementFilterCriteria {
  tab: MovementTabMode;
  query: string;
  typeFilter: string;
  statusFilter: string;
  locationFilter: string;
  datePreset: DateRangePreset;
  onlyMissingSupport: boolean;
}

/**
 * Retorna etiqueta y clases Tailwind consistentes para el estado del movimiento,
 * incluyendo el estado intermedio Maker-Checker de Hurto/Pérdida.
 */
export function getMovementStatusBadge(movement: Movement): MovementStatusBadge {
  if (movement.status === MovementStatus.PENDING && movement.type === MovementType.THEFT_LOSS) {
    return {
      label: 'Pendiente Aprobación Baja',
      classes: 'bg-amber-100 text-amber-800 border border-amber-300'
    };
  }

  const labels: Record<string, string> = {
    [MovementStatus.PENDING]: 'Pendiente',
    [MovementStatus.EN_TRANSIT]: 'En Tránsito',
    [MovementStatus.RECEIVED]: 'Recibido',
    [MovementStatus.CANCELLED]: 'Anulado',
  };

  const styles: Record<string, string> = {
    [MovementStatus.PENDING]: 'bg-amber-100 text-amber-700 border border-amber-200',
    [MovementStatus.EN_TRANSIT]: 'bg-blue-100 text-blue-700 border border-blue-200',
    [MovementStatus.RECEIVED]: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    [MovementStatus.CANCELLED]: 'bg-rose-100 text-rose-700 border border-rose-200',
  };

  return {
    label: labels[movement.status] ?? movement.status,
    classes: styles[movement.status] ?? 'bg-slate-100 text-slate-600 border border-slate-200'
  };
}

/**
 * Retorna las clases de badge según la criticidad del tipo de movimiento.
 */
export function getMovementTypeBadgeClass(type: string): string {
  if (
    type === MovementType.RETURN_BY_REJECTION ||
    type === MovementType.DISPOSAL ||
    type === MovementType.THEFT_LOSS
  ) {
    return 'text-rose-700 bg-rose-50 border border-rose-200 font-bold';
  }
  if (type.startsWith('SIM_')) {
    return 'text-purple-700 bg-purple-50 border border-purple-200 font-bold';
  }
  return 'text-indigo-600 bg-indigo-50 border border-indigo-100 font-bold';
}

/**
 * Retorna la etiqueta legible del tipo de movimiento.
 */
export function getMovementTypeLabel(type: string): string {
  return MOVEMENT_TYPE_LABELS[type] || type;
}

/**
 * Indica si un movimiento recibido carece de soporte o evidencia firmada adjunta.
 */
export function isMissingSignedSupport(movement: Movement): boolean {
  return movement.status === MovementStatus.RECEIVED && !movement.receivedEvidenceUrl && !movement.documentUrl;
}

/**
 * Aplica los filtros facetados (tab, tipo, estado, sede, rango de fechas, soporte y búsqueda libre).
 */
export function filterMovements(movements: Movement[], criteria: MovementFilterCriteria): Movement[] {
  const query = criteria.query.toLowerCase().trim();
  const now = Date.now();

  return movements.filter(m => {
    if (criteria.tab === 'PENDING') {
      if (m.status !== MovementStatus.PENDING && m.status !== MovementStatus.EN_TRANSIT) return false;
    } else {
      if (m.status !== MovementStatus.RECEIVED && m.status !== MovementStatus.CANCELLED) return false;
    }

    if (criteria.typeFilter && m.type !== criteria.typeFilter) return false;
    if (criteria.statusFilter && m.status !== criteria.statusFilter) return false;
    if (
      criteria.locationFilter &&
      m.originLocationId !== criteria.locationFilter &&
      m.destinationLocationId !== criteria.locationFilter
    ) {
      return false;
    }
    if (criteria.onlyMissingSupport && !isMissingSignedSupport(m)) return false;

    if (criteria.datePreset !== 'ALL' && m.createdAt) {
      const diffDays = (now - new Date(m.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      if (criteria.datePreset === 'TODAY' && diffDays > 1) return false;
      if (criteria.datePreset === '7D' && diffDays > 7) return false;
      if (criteria.datePreset === '30D' && diffDays > 30) return false;
    }

    if (query) {
      const idMatch = m.id.toLowerCase().includes(query);
      const typeMatch = (MOVEMENT_TYPE_LABELS[m.type] || m.type).toLowerCase().includes(query);
      const originMatch = m.originLocation?.nombre?.toLowerCase().includes(query);
      const destMatch = m.destinationLocation?.nombre?.toLowerCase().includes(query);
      const respMatch = m.responsible?.nombre?.toLowerCase().includes(query);
      const receiverMatch =
        m.receiver?.nombre?.toLowerCase().includes(query) ||
        m.physicalReceiverName?.toLowerCase().includes(query);
      const activeMatch = m.activos?.some((a: any) =>
        a.placa?.toLowerCase().includes(query) ||
        (a.serial && a.serial.toLowerCase().includes(query))
      );
      const simMatch = m.simCards?.some((s: any) =>
        s.numero?.toLowerCase().includes(query) ||
        (s.iccid && s.iccid.toLowerCase().includes(query))
      );

      if (!(idMatch || typeMatch || originMatch || destMatch || respMatch || receiverMatch || activeMatch || simMatch)) {
        return false;
      }
    }

    return true;
  });
}
