// Valores permitidos y sus nombres en lenguaje sencillo.

export type Tono = "exito" | "aviso" | "peligro" | "info" | "neutro" | "acento" | "primario";

export const ESTADOS_RECOLECCION: Record<string, { texto: string; tono: Tono }> = {
  NUEVA: { texto: "Nueva", tono: "acento" },
  PROGRAMADA: { texto: "Programada", tono: "info" },
  EN_CAMINO: { texto: "En camino", tono: "primario" },
  RECOLECTADA: { texto: "Recolectada", tono: "exito" },
  NO_SE_PUDO: { texto: "No se pudo", tono: "aviso" },
  CANCELADA: { texto: "Cancelada", tono: "peligro" },
};

export const FRANJAS: Record<string, { texto: string; corto: string; inicioMin: number; finMin: number }> = {
  MANANA: { texto: "Mañana (8 a 12)", corto: "en la mañana", inicioMin: 8 * 60, finMin: 12 * 60 },
  TARDE: { texto: "Tarde (2 a 6)", corto: "en la tarde", inicioMin: 14 * 60, finMin: 18 * 60 },
};

export const RECONOCIMIENTOS: Record<string, string> = {
  DINERO: "Le pagamos en dinero",
  PUNTOS: "Le damos puntos",
  NINGUNA: "Ninguna",
};

export const MOTIVOS_NO_SE_PUDO = ["No había nadie", "No tenía material", "Dirección errada", "Otro"];

export const MEDIOS_PAGO: Record<string, string> = {
  EFECTIVO: "Pagado en efectivo",
  NEQUI: "Pagado por Nequi",
  DAVIPLATA: "Pagado por Daviplata",
  TRANSFERENCIA: "Pagado por transferencia",
  PENDIENTE: "Queda pendiente",
};

export const ESTADO_MATERIAL: Record<string, string> = { SUELTO: "Suelto", PRENSADO: "Prensado" };

export const TIPOS_COMPRADOR: Record<string, string> = {
  PLANTA: "Planta procesadora",
  DIRECTO: "Comprador directo",
  BODEGA: "Bodega local",
  OTRO: "Otro",
};

export const MODALIDADES_VENTA: Record<string, string> = {
  DIRECTA: "Venta directa",
  PLANTA: "Venta a planta",
  LOCAL: "Venta local",
};

export const FORMAS_PAGO_COMPRADOR: Record<string, string> = {
  CONTADO: "De contado",
  CREDITO: "A crédito",
};

export const MODOS_FLETE: Record<string, string> = { VIAJE: "Por viaje", KG: "Por kilo", TON: "Por tonelada" };

export const TIPOS_GASTO_CAMINO: Record<string, { texto: string; categoria: string }> = {
  COMBUSTIBLE: { texto: "Combustible", categoria: "combustible" },
  PEAJE: { texto: "Peaje", categoria: "peajes" },
  PARQUEADERO: { texto: "Parqueadero", categoria: "otros_gastos_transporte" },
  ALIMENTACION: { texto: "Alimentación", categoria: "otros_gastos_transporte" },
  FLETE: { texto: "Flete pagado a terceros", categoria: "fletes" },
  VIATICOS: { texto: "Viáticos", categoria: "otros_gastos_transporte" },
  OTRO: { texto: "Otro", categoria: "otros_gastos_transporte" },
};

export const ESTADOS_EQUIPO: Record<string, { texto: string; tono: Tono }> = {
  FUNCIONANDO: { texto: "Funcionando", tono: "exito" },
  DANADO: { texto: "Dañada", tono: "peligro" },
  EN_REPARACION: { texto: "En reparación", tono: "aviso" },
};

export const TIPOS_CUENTA: Record<string, string> = { EFECTIVO: "Efectivo", BILLETERA: "Billetera digital", BANCO: "Banco" };

export const ROLES: Record<string, string> = { ADMIN: "Administrador", OPERARIO: "Conductor (operario)", CONTADOR: "Contador (solo lectura)" };

export const TIPOS_PUNTOS: Record<string, string> = {
  GANADO: "Ganó por recolección",
  BONO: "Bono",
  CANJEADO: "Canjeó un beneficio",
  DEVUELTO: "Devolución por canje anulado",
  VENCIDO: "Vencieron",
  ANULACION: "Recolección anulada",
};

export const ICONOS_MATERIAL = ["gota", "caja", "papel", "botella", "envase", "copa", "tuerca", "hoja"] as const;
