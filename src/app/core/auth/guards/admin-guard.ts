import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { RoleService } from '../services/role.service';

export const adminGuard: CanActivateFn = () => {
  const roleService = inject(RoleService);
  const router = inject(Router);

  if (!roleService.canAccessCatalogs() && !roleService.isSuperAdmin()) {
    router.navigate(['/']);
    return false;
  }

  return true;
};
