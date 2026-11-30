import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { RoleService } from '../services/role.service';

export const adminGuard: CanActivateFn = async () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  await roleService.ensureMatrixLoaded();

  if (!roleService.canAccessCatalogs() && !roleService.isSuperAdmin()) {
    router.navigate(['/']);
    return false;
  }

  return true;
};
