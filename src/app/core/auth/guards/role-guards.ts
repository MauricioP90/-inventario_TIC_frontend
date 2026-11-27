import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { RoleService } from '../services/role.service';

/**
 * Guard para el módulo de SIM Cards:
 * Gobernado dinámicamente por el permiso 'sim_cards:view' de la Matriz de Roles.
 */
export const simCardGuard: CanActivateFn = () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  if (!roleService.canViewSimCards()) {
    router.navigate(['/inventory']);
    return false;
  }

  return true;
};

/**
 * Guard para el módulo de Mantenimiento:
 * Gobernado dinámicamente por el permiso 'maintenance:view' de la Matriz de Roles.
 */
export const maintenanceGuard: CanActivateFn = () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  if (!roleService.canViewMaintenance()) {
    router.navigate(['/inventory']);
    return false;
  }

  return true;
};
