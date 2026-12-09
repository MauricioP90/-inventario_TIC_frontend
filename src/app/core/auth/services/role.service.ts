import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import Keycloak from 'keycloak-js';
import { Observable, catchError, firstValueFrom, of, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AppRole,
  DEFAULT_FRONTEND_MATRIX,
  PermissionDefinitionDto,
  PermissionKey,
  RoleDefinitionDto,
  RolePermissionsResponseDto
} from '../data/role-permissions.defaults';

export { DEFAULT_FRONTEND_MATRIX } from '../data/role-permissions.defaults';
export type {
  AppRole,
  PermissionDefinitionDto,
  PermissionKey,
  RoleDefinitionDto,
  RolePermissionsResponseDto
} from '../data/role-permissions.defaults';

@Injectable({
  providedIn: 'root'
})
export class RoleService {
  private keycloak = inject(Keycloak);
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/role-permissions`;

  public matrix = signal<Record<AppRole, Record<PermissionKey, boolean>>>(
    JSON.parse(JSON.stringify(DEFAULT_FRONTEND_MATRIX))
  );
  public roleDefinitions = signal<RoleDefinitionDto[]>([]);
  public permissionDefinitions = signal<PermissionDefinitionDto[]>([]);
  private matrixLoadedPromise: Promise<void> | null = null;

  constructor() {
    if (this.keycloak.authenticated) {
      this.ensureMatrixLoaded();
    }
  }

  private normalizeRoleToken(raw: string): string {
    return raw
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\s-]+/g, '_');
  }

  private getNormalizedUserRoles(): Set<string> {
    if (!this.keycloak.authenticated) return new Set();

    const realmRoles: string[] = this.keycloak.realmAccess?.roles || [];
    const resourceAccess = this.keycloak.resourceAccess || {};
    const clientRoles: string[] = Object.values(resourceAccess).flatMap(
      (client: any) => client?.roles || []
    );
    const parsedRealmRoles: string[] = (this.keycloak.tokenParsed as any)?.realm_access?.roles || [];

    const normalized = new Set<string>();
    for (const raw of [...realmRoles, ...clientRoles, ...parsedRealmRoles]) {
      if (!raw || typeof raw !== 'string') continue;
      const clean = this.normalizeRoleToken(raw);
      normalized.add(clean);
      if (clean === 'superadmin') normalized.add('super_admin');
      if (clean === 'auxiliarinventario') normalized.add('auxiliar_inventario');
    }
    return normalized;
  }

  public ensureMatrixLoaded(): Promise<void> {
    if (!this.keycloak.authenticated) return Promise.resolve();
    if (!this.matrixLoadedPromise) {
      this.matrixLoadedPromise = this.fetchMatrixFromBackend();
    }
    return this.matrixLoadedPromise;
  }

  public fetchMatrixFromBackend(): Promise<void> {
    const req$ = this.http.get<RolePermissionsResponseDto>(this.apiUrl).pipe(
      tap((res) => {
        if (res?.matrix) this.matrix.set(res.matrix);
        if (res?.roles) this.roleDefinitions.set(res.roles);
        if (res?.permissions) this.permissionDefinitions.set(res.permissions);
      }),
      catchError(() => of(null))
    );
    const promise = firstValueFrom(req$).then(() => void 0);
    this.matrixLoadedPromise = promise;
    return promise;
  }

  public updateRolePermissions(role: AppRole, permissions: Record<PermissionKey, boolean>): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${role}`, { permissions }).pipe(
      tap((res) => {
        if (res?.matrix) this.matrix.set(res.matrix);
      })
    );
  }

  public resetPermissionsMatrix(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/reset`, {}).pipe(
      tap((res) => {
        if (res?.matrix) this.matrix.set(res.matrix);
      })
    );
  }

  hasRole(roleName: AppRole | string): boolean {
    if (!this.keycloak.authenticated) return false;
    const target = this.normalizeRoleToken(roleName);
    const current = this.getNormalizedUserRoles();
    if (target === 'superadmin') return current.has('super_admin');
    if (target === 'auxiliarinventario') return current.has('auxiliar_inventario');
    return current.has(target);
  }

  hasAnyRole(roles: AppRole[] = ['super_admin', 'admin', 'coordinador', 'tecnico', 'auxiliar_inventario', 'consultor']): boolean {
    return roles.some(role => this.hasRole(role));
  }

  hasPermission(permissionKey: PermissionKey): boolean {
    if (this.isSuperAdmin()) return true;
    const currentMatrix = this.matrix();
    const activeAppRoles: AppRole[] = ['admin', 'coordinador', 'tecnico', 'auxiliar_inventario', 'consultor'];
    return activeAppRoles.some(
      appRole => this.hasRole(appRole) && currentMatrix[appRole]?.[permissionKey] === true
    );
  }

  // Identificación de roles base
  readonly isSuperAdmin = computed(() => this.hasRole('super_admin'));
  readonly isAdmin = computed(() => this.isSuperAdmin() || this.hasRole('admin'));
  readonly isCoordinador = computed(() => this.hasRole('coordinador'));
  readonly isTecnico = computed(() => this.hasRole('tecnico'));
  readonly isAuxiliarInventario = computed(() => this.hasRole('auxiliar_inventario'));
  readonly isConsultor = computed(() => this.hasRole('consultor'));

  // Permisos Dinámicos Gobernados por la Matriz de Roles y Permisos
  readonly canCreateActivo = computed(() => this.hasPermission('activos:create'));
  readonly canEditActivo = computed(() => this.hasPermission('activos:edit'));
  readonly canDeleteActivo = computed(() => this.hasPermission('movements:approve_baja'));
  readonly canViewPrecioCompra = computed(() => this.hasPermission('activos:view_precio_compra'));
  readonly canManageSoftware = computed(() => this.hasPermission('software:manage'));
  readonly canViewSimCards = computed(() => this.hasPermission('sim_cards:view'));
  readonly canManageSimCards = computed(() => this.hasPermission('sim_cards:manage'));
  readonly canRegisterMovement = computed(() => this.hasPermission('movements:register'));
  readonly canCancelMovement = computed(() => this.hasPermission('movements:cancel'));
  readonly canRegisterHurto = computed(() => this.hasPermission('movements:report_hurto') || this.hasPermission('movements:approve_baja'));
  readonly canApproveBaja = computed(() => this.hasPermission('movements:approve_baja'));
  readonly canViewMaintenance = computed(() => this.hasPermission('maintenance:view'));
  readonly canRegisterMaintenance = computed(() => this.hasPermission('maintenance:manage'));
  readonly canManageLocations = computed(() => this.hasPermission('locations:manage'));
  readonly canManageResponsables = computed(() => this.hasPermission('responsables:manage'));
  readonly canAccessCatalogs = computed(() => this.hasPermission('catalogs:access'));
  readonly canEnrollTelemetry = computed(() => this.hasPermission('telemetry:enroll'));
  readonly canAccessSwagger = computed(() => this.hasPermission('swagger:access'));
  readonly canManagePermissions = computed(() => this.isSuperAdmin());

  readonly userName = computed(() => {
    const token = this.keycloak.tokenParsed;
    if (!token) return 'Usuario';
    return (token['name'] as string) || (token['preferred_username'] as string) || (token['email'] as string) || 'Usuario';
  });

  readonly userEmail = computed(() => (this.keycloak.tokenParsed?.['email'] as string) || '');

  readonly userRoleLabel = computed(() => {
    if (this.isSuperAdmin()) return 'Super Administrador';
    if (this.hasRole('admin')) return 'Administrador';
    if (this.isCoordinador()) return 'Coordinador';
    if (this.isTecnico()) return 'Técnico';
    if (this.isAuxiliarInventario()) return 'Auxiliar de Inventario';
    if (this.isConsultor()) return 'Consultor';
    return 'Sin Rol';
  });

  readonly userRoleTheme = computed(() => {
    if (this.isSuperAdmin()) {
      return {
        avatar: 'bg-amber-600 text-white',
        avatarBg: 'from-amber-500 to-rose-600 shadow-amber-600/30',
        badge: 'bg-amber-950/60 text-amber-300 border-amber-700/50',
        badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        dot: 'bg-amber-400'
      };
    }
    if (this.hasRole('admin')) {
      return {
        avatar: 'bg-rose-600 text-white',
        avatarBg: 'from-rose-600 to-pink-600 shadow-rose-600/20',
        badge: 'bg-rose-950/60 text-rose-300 border-rose-700/50',
        badgeBg: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
        dot: 'bg-rose-400'
      };
    }
    if (this.isCoordinador()) {
      return {
        avatar: 'bg-amber-600 text-white',
        avatarBg: 'from-amber-500 to-orange-600 shadow-amber-600/20',
        badge: 'bg-amber-950/60 text-amber-300 border-amber-700/50',
        badgeBg: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
        dot: 'bg-amber-400'
      };
    }
    if (this.isTecnico()) {
      return {
        avatar: 'bg-indigo-600 text-white',
        avatarBg: 'from-cyan-600 to-blue-600 shadow-cyan-600/20',
        badge: 'bg-indigo-950/60 text-indigo-300 border-indigo-700/50',
        badgeBg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/20',
        dot: 'bg-cyan-400'
      };
    }
    if (this.isConsultor()) {
      return {
        avatar: 'bg-emerald-600 text-white',
        avatarBg: 'from-emerald-600 to-teal-600 shadow-emerald-600/20',
        badge: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/50',
        badgeBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
        dot: 'bg-emerald-400'
      };
    }
    if (this.isAuxiliarInventario()) {
      return {
        avatar: 'bg-purple-600 text-white',
        avatarBg: 'from-purple-600 to-indigo-600 shadow-purple-600/20',
        badge: 'bg-purple-950/60 text-purple-300 border-purple-700/50',
        badgeBg: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
        dot: 'bg-purple-400'
      };
    }
    return {
      avatar: 'bg-slate-600 text-slate-300',
      avatarBg: 'from-slate-600 to-slate-700',
      badge: 'bg-slate-800 text-slate-400 border-slate-700',
      badgeBg: 'bg-slate-500/15 text-slate-400 border-slate-500/20',
      dot: 'bg-slate-400'
    };
  });
}
