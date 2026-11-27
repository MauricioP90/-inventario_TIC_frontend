import { Component, EventEmitter, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AppRole,
  DEFAULT_FRONTEND_MATRIX,
  PermissionDefinitionDto,
  PermissionKey,
  RoleDefinitionDto,
  RoleService
} from '../../../../../core/auth/services/role.service';
import {
  FALLBACK_PERMISSIONS,
  FALLBACK_ROLES
} from '../../../../../core/auth/data/role-permissions.defaults';
import { firstValueFrom } from 'rxjs';

interface ModuleGroup {
  moduleName: string;
  permissions: PermissionDefinitionDto[];
}

@Component({
  selector: 'app-roles-permisos-tab',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <!-- Banner Ejecutivo de Gobernanza -->
      <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              🔐 Gobernanza RBAC en Tiempo Real
            </span>
            @if (dirtyRoles().size > 0) {
              <span class="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-indigo-100 text-indigo-700 animate-pulse">
                {{ dirtyRoles().size }} rol(es) con cambios sin guardar
              </span>
            }
          </div>
          <h2 class="text-lg font-bold text-slate-900">Matriz Dinámica de Roles y Permisos (UI + API Backend)</h2>
          <p class="text-xs text-slate-500 max-w-3xl">
            Active o desactive permisos operativos por perfil. Los cambios aplican inmediatamente tanto en la visibilidad de botones y rutas de Angular como en los middlewares de seguridad del servidor Node.js. La columna <strong>Super Admin</strong> es inmutable para prevenir bloqueos accidentales.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            (click)="resetDefaults()"
            [disabled]="saving() || !roleService.isSuperAdmin()"
            class="px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-xl border border-slate-200 transition-all cursor-pointer"
            id="btn-reset-permissions"
          >
            🔄 Restaurar por Defecto
          </button>

          <button
            type="button"
            (click)="saveAllChanges()"
            [disabled]="saving() || dirtyRoles().size === 0 || !roleService.isSuperAdmin()"
            class="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            id="btn-save-permissions"
          >
            @if (saving()) {
              <span>⏳ Guardando...</span>
            } @else {
              <span>💾 Guardar Cambios ({{ dirtyRoles().size }})</span>
            }
          </button>
        </div>
      </div>

      <!-- Tabla Matriz Estilo Excel Corporativo -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-900 text-white text-xs uppercase tracking-wider">
                <th class="py-3.5 px-4 font-bold min-w-[320px] border-r border-slate-700">
                  Módulo / Acción / Endpoint
                </th>
                @for (roleDef of rolesList(); track roleDef.role) {
                  <th class="py-3.5 px-3 text-center font-bold min-w-[125px] border-r border-slate-800 last:border-r-0"
                      [title]="roleDef.description">
                    <div class="flex flex-col items-center gap-0.5">
                      <span class="flex items-center gap-1">
                        @if (roleDef.immutable) {
                          <span>🔒</span>
                        }
                        {{ roleDef.label }}
                      </span>
                      <span class="text-[9px] font-mono text-slate-400 lowercase">{{ roleDef.role }}</span>
                    </div>
                  </th>
                }
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100 text-xs">
              @for (group of groupedPermissions(); track group.moduleName) {
                <!-- Fila Separadora de Módulo -->
                <tr class="bg-slate-100/90 border-y border-slate-200">
                  <td [attr.colspan]="rolesList().length + 1" class="py-2 px-4 font-black text-slate-800 uppercase tracking-wider text-[11px]">
                    {{ group.moduleName }}
                  </td>
                </tr>

                @for (perm of group.permissions; track perm.key) {
                  <tr class="hover:bg-slate-50/80 transition-colors">
                    <td class="py-3 px-4 border-r border-slate-100">
                      <div class="font-bold text-slate-800 flex items-center gap-2">
                        <span>{{ perm.label }}</span>
                        @if (perm.superAdminOnly) {
                          <span class="px-1.5 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 text-amber-800">
                            Solo Super Admin
                          </span>
                        }
                      </div>
                      <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">{{ perm.description }}</p>
                      <span class="inline-block mt-1 text-[10px] font-mono text-slate-400">{{ perm.key }}</span>
                    </td>

                    @for (roleDef of rolesList(); track roleDef.role) {
                      <td class="py-2.5 px-2 text-center border-r border-slate-100 last:border-r-0">
                        @if (roleDef.immutable || perm.superAdminOnly) {
                          <!-- Celda Bloqueada (Super Admin o Permiso Exclusivo) -->
                          <span
                            class="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold select-none"
                            [ngClass]="isGranted(roleDef.role, perm.key)
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 opacity-85'
                              : 'bg-slate-100 text-slate-400 border border-slate-200 opacity-75'"
                            title="Permiso protegido por seguridad del sistema"
                          >
                            <span>🔒</span>
                            <span>{{ isGranted(roleDef.role, perm.key) ? 'SI' : 'NO' }}</span>
                          </span>
                        } @else {
                          <!-- Celda Interactiva -->
                          <button
                            type="button"
                            (click)="togglePermission(roleDef.role, perm.key)"
                            [disabled]="!roleService.isSuperAdmin() || saving()"
                            [attr.data-testid]="'perm-' + roleDef.role + '-' + perm.key"
                            class="inline-flex items-center justify-center gap-1 w-16 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer shadow-2xs"
                            [ngClass]="isGranted(roleDef.role, perm.key)
                              ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'"
                          >
                            <span>{{ isGranted(roleDef.role, perm.key) ? '✓ SI' : '✗ NO' }}</span>
                          </button>
                        }
                      </td>
                    }
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class RolesPermisosTabComponent implements OnInit {
  public roleService = inject(RoleService);
  @Output() showToast = new EventEmitter<{ type: 'success' | 'error'; message: string }>();

  public localMatrix = signal<Record<AppRole, Record<PermissionKey, boolean>>>(
    JSON.parse(JSON.stringify(DEFAULT_FRONTEND_MATRIX))
  );
  public dirtyRoles = signal<Set<AppRole>>(new Set());
  public saving = signal(false);

  public rolesList = computed<RoleDefinitionDto[]>(() => {
    const fromBackend = this.roleService.roleDefinitions();
    return fromBackend.length > 0 ? fromBackend : FALLBACK_ROLES;
  });

  public groupedPermissions = computed<ModuleGroup[]>(() => {
    const perms = this.roleService.permissionDefinitions().length > 0
      ? this.roleService.permissionDefinitions()
      : FALLBACK_PERMISSIONS;

    const groupsMap = new Map<string, PermissionDefinitionDto[]>();
    for (const p of perms) {
      const list = groupsMap.get(p.module) || [];
      list.push(p);
      groupsMap.set(p.module, list);
    }

    return Array.from(groupsMap.entries()).map(([moduleName, permissions]) => ({
      moduleName,
      permissions
    }));
  });

  ngOnInit(): void {
    this.roleService.fetchMatrixFromBackend();
    this.localMatrix.set(JSON.parse(JSON.stringify(this.roleService.matrix())));
  }

  isGranted(role: AppRole, key: PermissionKey): boolean {
    if (role === 'super_admin') return true;
    return this.localMatrix()[role]?.[key] === true;
  }

  togglePermission(role: AppRole, key: PermissionKey): void {
    if (role === 'super_admin' || !this.roleService.isSuperAdmin()) return;

    const current = JSON.parse(JSON.stringify(this.localMatrix()));
    current[role][key] = !current[role][key];
    this.localMatrix.set(current);

    const updatedDirty = new Set(this.dirtyRoles());
    updatedDirty.add(role);
    this.dirtyRoles.set(updatedDirty);
  }

  async saveAllChanges(): Promise<void> {
    const rolesToSave = Array.from(this.dirtyRoles());
    if (rolesToSave.length === 0) return;

    this.saving.set(true);
    try {
      const currentMatrix = this.localMatrix();
      for (const role of rolesToSave) {
        await firstValueFrom(this.roleService.updateRolePermissions(role, currentMatrix[role]));
      }
      this.dirtyRoles.set(new Set());
      this.localMatrix.set(JSON.parse(JSON.stringify(this.roleService.matrix())));
      this.showToast.emit({
        type: 'success',
        message: 'Matriz de Roles y Permisos actualizada en tiempo real.'
      });
    } catch (err: any) {
      this.showToast.emit({
        type: 'error',
        message: err?.error?.message || 'Error al guardar la matriz de permisos.'
      });
    } finally {
      this.saving.set(false);
    }
  }

  resetDefaults(): void {
    if (!this.roleService.isSuperAdmin()) return;
    this.saving.set(true);
    this.roleService.resetPermissionsMatrix().subscribe({
      next: (res) => {
        this.localMatrix.set(JSON.parse(JSON.stringify(res.matrix || DEFAULT_FRONTEND_MATRIX)));
        this.dirtyRoles.set(new Set());
        this.saving.set(false);
        this.showToast.emit({
          type: 'success',
          message: 'Matriz restaurada a los valores corporativos por defecto.'
        });
      },
      error: (err) => {
        this.saving.set(false);
        this.showToast.emit({
          type: 'error',
          message: err?.error?.message || 'No se pudo restaurar la matriz.'
        });
      }
    });
  }
}
