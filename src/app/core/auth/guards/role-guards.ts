import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { RoleService } from '../services/role.service';

/**
 * Guard para el módulo de SIM Cards:
 * Gobernado dinámicamente por el permiso 'sim_cards:view' de la Matriz de Roles.
 */
export const simCardGuard: CanActivateFn = async () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  await roleService.ensureMatrixLoaded();

  if (!roleService.canViewSimCards()) {
    router.navigate(['/products']);
    return false;
  }

  return true;
};

/**
 * Guard para el módulo de Mantenimiento:
 * Gobernado dinámicamente por el permiso 'maintenance:view' de la Matriz de Roles.
 */
export const maintenanceGuard: CanActivateFn = async () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  await roleService.ensureMatrixLoaded();

  if (!roleService.canViewMaintenance()) {
    router.navigate(['/products']);
    return false;
  }

  return true;
};
