// Permisos por rol. Listo para agregar el rol CONTADOR (solo lectura en Dinero).

export type Permiso =
  | "panel"
  | "operacion" // recolecciones del día, marcar recolectado, gastos del camino
  | "clientes_ver"
  | "clientes_editar"
  | "administrar" // todo lo de gestión: programar, inventario, ventas, transporte, config
  | "dinero_ver"
  | "dinero_editar"
  | "precios_venta";

const PERMISOS: Record<string, Permiso[]> = {
  ADMIN: ["panel", "operacion", "clientes_ver", "clientes_editar", "administrar", "dinero_ver", "dinero_editar", "precios_venta"],
  OPERARIO: ["panel", "operacion", "clientes_ver"],
  CONTADOR: ["panel", "dinero_ver"],
};

export function puede(rol: string, p: Permiso): boolean {
  return PERMISOS[rol]?.includes(p) ?? false;
}
