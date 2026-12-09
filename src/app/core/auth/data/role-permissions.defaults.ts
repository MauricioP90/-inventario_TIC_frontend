export type AppRole =
  | 'super_admin'
  | 'admin'
  | 'coordinador'
  | 'tecnico'
  | 'auxiliar_inventario'
  | 'consultor';

export type PermissionKey =
  | 'activos:view'
  | 'activos:create'
  | 'activos:edit'
  | 'activos:view_precio_compra'
  | 'software:view'
  | 'software:manage'
  | 'sim_cards:view'
  | 'sim_cards:manage'
  | 'movements:view'
  | 'movements:register'
  | 'movements:cancel'
  | 'movements:report_hurto'
  | 'movements:approve_baja'
  | 'maintenance:view'
  | 'maintenance:manage'
  | 'locations:view'
  | 'locations:manage'
  | 'responsables:view'
  | 'responsables:manage'
  | 'reports:view'
  | 'catalogs:access'
  | 'telemetry:enroll'
  | 'swagger:access'
  | 'permissions:manage';

export interface RoleDefinitionDto {
  role: AppRole;
  label: string;
  description: string;
  immutable?: boolean;
}

export interface PermissionDefinitionDto {
  key: PermissionKey;
  module: string;
  label: string;
  description: string;
  superAdminOnly?: boolean;
}

export interface RolePermissionsResponseDto {
  roles: RoleDefinitionDto[];
  permissions: PermissionDefinitionDto[];
  matrix: Record<AppRole, Record<PermissionKey, boolean>>;
}

export const FALLBACK_ROLES: RoleDefinitionDto[] = [
  { role: 'super_admin', label: 'Super Admin', description: 'Gobernanza total del sistema (Inmutable)', immutable: true },
  { role: 'admin', label: 'Administrador', description: 'Gestión operativa integral y aprobaciones de baja' },
  { role: 'coordinador', label: 'Coordinador', description: 'Coordinación regional, sedes, responsables y traslados' },
  { role: 'tecnico', label: 'Técnico', description: 'Soporte técnico, software, mantenimiento y traslados' },
  { role: 'auxiliar_inventario', label: 'Auxiliar Inv.', description: 'Operación logística de bodega, traslados y responsables' },
  { role: 'consultor', label: 'Consultor', description: 'Auditoría y consulta en modo Solo Lectura' }
];

export const FALLBACK_PERMISSIONS: PermissionDefinitionDto[] = [
  { key: 'activos:view', module: '1. Inventario de Activos (/inventory)', label: 'Consultar, Filtrar y Exportar Activos', description: 'Listado general, hoja de vida, auditoría y exportación CSV.' },
  { key: 'activos:create', module: '1. Inventario de Activos (/inventory)', label: 'Crear Nuevo Activo', description: 'Botón + Nuevo Activo y POST /api/activos.' },
  { key: 'activos:edit', module: '1. Inventario de Activos (/inventory)', label: 'Editar Ficha Técnica de Activo', description: 'Actualizar datos técnicos, serial o modelo (PUT /api/activos/:placa).' },
  { key: 'activos:view_precio_compra', module: '1. Inventario de Activos (/inventory)', label: 'Ver y Editar Valor de Compra ($)', description: 'Desenmascara el campo financiero precioCompra en API y UI.' },
  { key: 'software:view', module: '2. Software en Activos', label: 'Ver Software Instalado en Activos', description: 'Consultar aplicaciones y versiones instaladas en cada equipo.' },
  { key: 'software:manage', module: '2. Software en Activos', label: 'Instalar, Actualizar y Retirar Software', description: 'Registrar instalaciones, upgrades o retiros de software en activos.' },
  { key: 'sim_cards:view', module: '3. Tarjetas SIM (/sim-cards)', label: 'Consultar Inventario de SIM Cards (Solo Lectura)', description: 'Acceder a /sim-cards y verificar chips asociados a dispositivos.' },
  { key: 'sim_cards:manage', module: '3. Tarjetas SIM (/sim-cards)', label: 'Crear, Editar y Gestionar Reposición de SIM Cards', description: 'Botón + Nueva SIM Card, edición y cambio de estado.' },
  { key: 'movements:view', module: '4. Movimientos y Traslados (/movements)', label: 'Consultar Movimientos, Soportes y Rutas', description: 'Visualizar movimientos pendientes, histórico, formatos PDF y rutas.' },
  { key: 'movements:register', module: '4. Movimientos y Traslados (/movements)', label: 'Registrar, Despachar y Recibir Movimientos', description: 'Crear traslados, asignaciones, despachar guías y confirmar recepciones.' },
  { key: 'movements:cancel', module: '4. Movimientos y Traslados (/movements)', label: 'Anular Movimientos Pendientes o En Tránsito', description: 'Anular un movimiento con motivo de auditoría.' },
  { key: 'movements:report_hurto', module: '4. Movimientos y Traslados (/movements)', label: 'Reportar Hurto / Pérdida con Denuncio (Paso 1)', description: 'Radicar HURTO_PERDIDA con denuncio policial obligatorio (queda Pendiente de Aprobación si no tiene permiso de Aprobar Baja).' },
  { key: 'movements:approve_baja', module: '4. Movimientos y Traslados (/movements)', label: 'Aprobar Baja por Hurto (Paso 2) y Registrar Baja de Activo', description: 'Autoriza ejecutar BAJA_ACTIVO directo o aprobar un reporte de HURTO_PERDIDA pendiente.' },
  { key: 'maintenance:view', module: '5. Mantenimiento (/maintenance)', label: 'Consultar Tickets y Fichas de Mantenimiento', description: 'Acceder a /maintenance y ver el detalle técnico de los reportes.' },
  { key: 'maintenance:manage', module: '5. Mantenimiento (/maintenance)', label: 'Abrir, Gestionar y Cerrar Tickets de Mantenimiento', description: 'Habilita + Nuevo Mantenimiento, avances y cierre de soporte.' },
  { key: 'locations:view', module: '6. Sedes y Ubicaciones (/locations)', label: 'Consultar Sedes y Coordenadas', description: 'Ver directorio de sedes, ciudades y coordenadas.' },
  { key: 'locations:manage', module: '6. Sedes y Ubicaciones (/locations)', label: 'Crear y Editar Sedes', description: 'Habilita + Nueva Sede y edición de ubicaciones.' },
  { key: 'responsables:view', module: '7. Responsables (/responsables)', label: 'Consultar Directorio de Responsables', description: 'Consultar funcionarios, cargos y sedes asignadas.' },
  { key: 'responsables:manage', module: '7. Responsables (/responsables)', label: 'Crear y Editar Responsables', description: 'Habilita + Nuevo Responsable y edición de funcionarios.' },
  { key: 'reports:view', module: '8. Reportes y Auditoría (/reports)', label: 'Consultar y Exportar Reportes', description: 'Acceder a /reports (Altas, Bajas, Mantenimientos, Movimientos) y exportar CSV.' },
  { key: 'catalogs:access', module: '9. Catálogos, Notificaciones y Gobernanza (/catalogs)', label: 'Gestionar Catálogos Maestros, Destinatarios y Telemetría', description: 'Acceso a /catalogs (Tipos, Modelos, Áreas, Cargos, Apps, Destinatarios y Telemetría GPS).' },
  { key: 'telemetry:enroll', module: '9. Catálogos, Notificaciones y Gobernanza (/catalogs)', label: 'Enrolar y Revocar Dispositivos de Telemetría (QR / Token M2M)', description: 'Generar tickets QR de un solo uso y revocar tokens individuales M2M.' },
  { key: 'swagger:access', module: '9. Catálogos, Notificaciones y Gobernanza (/catalogs)', label: 'Acceso a Documentación OpenAPI (/api-docs)', description: 'Abrir el portal interactivo Swagger UI del backend.' },
  { key: 'permissions:manage', module: '9. Catálogos, Notificaciones y Gobernanza (/catalogs)', label: 'Administrar Matriz de Roles y Permisos', description: 'Exclusivo de Super Administrador (bloqueado por seguridad).', superAdminOnly: true }
];

export const DEFAULT_FRONTEND_MATRIX: Record<AppRole, Record<PermissionKey, boolean>> = {
  super_admin: {
    'activos:view': true, 'activos:create': true, 'activos:edit': true, 'activos:view_precio_compra': true,
    'software:view': true, 'software:manage': true,
    'sim_cards:view': true, 'sim_cards:manage': true,
    'movements:view': true, 'movements:register': true, 'movements:cancel': true, 'movements:report_hurto': true, 'movements:approve_baja': true,
    'maintenance:view': true, 'maintenance:manage': true,
    'locations:view': true, 'locations:manage': true,
    'responsables:view': true, 'responsables:manage': true,
    'reports:view': true, 'catalogs:access': true, 'telemetry:enroll': true, 'swagger:access': true, 'permissions:manage': true
  },
  admin: {
    'activos:view': true, 'activos:create': true, 'activos:edit': true, 'activos:view_precio_compra': true,
    'software:view': true, 'software:manage': true,
    'sim_cards:view': true, 'sim_cards:manage': true,
    'movements:view': true, 'movements:register': true, 'movements:cancel': true, 'movements:report_hurto': true, 'movements:approve_baja': true,
    'maintenance:view': true, 'maintenance:manage': true,
    'locations:view': true, 'locations:manage': true,
    'responsables:view': true, 'responsables:manage': true,
    'reports:view': true, 'catalogs:access': false, 'telemetry:enroll': true, 'swagger:access': false, 'permissions:manage': false
  },
  coordinador: {
    'activos:view': true, 'activos:create': false, 'activos:edit': true, 'activos:view_precio_compra': false,
    'software:view': true, 'software:manage': false,
    'sim_cards:view': true, 'sim_cards:manage': false,
    'movements:view': true, 'movements:register': true, 'movements:cancel': true, 'movements:report_hurto': true, 'movements:approve_baja': false,
    'maintenance:view': true, 'maintenance:manage': false,
    'locations:view': true, 'locations:manage': true,
    'responsables:view': true, 'responsables:manage': true,
    'reports:view': true, 'catalogs:access': false, 'telemetry:enroll': false, 'swagger:access': false, 'permissions:manage': false
  },
  tecnico: {
    'activos:view': true, 'activos:create': false, 'activos:edit': true, 'activos:view_precio_compra': false,
    'software:view': true, 'software:manage': true,
    'sim_cards:view': true, 'sim_cards:manage': false,
    'movements:view': true, 'movements:register': true, 'movements:cancel': true, 'movements:report_hurto': true, 'movements:approve_baja': false,
    'maintenance:view': true, 'maintenance:manage': true,
    'locations:view': true, 'locations:manage': false,
    'responsables:view': true, 'responsables:manage': false,
    'reports:view': true, 'catalogs:access': false, 'telemetry:enroll': true, 'swagger:access': false, 'permissions:manage': false
  },
  auxiliar_inventario: {
    'activos:view': true, 'activos:create': false, 'activos:edit': false, 'activos:view_precio_compra': false,
    'software:view': true, 'software:manage': false,
    'sim_cards:view': true, 'sim_cards:manage': false,
    'movements:view': true, 'movements:register': true, 'movements:cancel': true, 'movements:report_hurto': true, 'movements:approve_baja': false,
    'maintenance:view': false, 'maintenance:manage': false,
    'locations:view': true, 'locations:manage': false,
    'responsables:view': true, 'responsables:manage': true,
    'reports:view': true, 'catalogs:access': false, 'telemetry:enroll': false, 'swagger:access': false, 'permissions:manage': false
  },
  consultor: {
    'activos:view': true, 'activos:create': false, 'activos:edit': false, 'activos:view_precio_compra': false,
    'software:view': true, 'software:manage': false,
    'sim_cards:view': true, 'sim_cards:manage': false,
    'movements:view': true, 'movements:register': false, 'movements:cancel': false, 'movements:report_hurto': false, 'movements:approve_baja': false,
    'maintenance:view': false, 'maintenance:manage': false,
    'locations:view': true, 'locations:manage': false,
    'responsables:view': true, 'responsables:manage': false,
    'reports:view': true, 'catalogs:access': false, 'telemetry:enroll': false, 'swagger:access': false, 'permissions:manage': false
  }
};
