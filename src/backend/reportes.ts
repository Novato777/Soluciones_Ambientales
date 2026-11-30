// Reportes contables sencillos (solo servidor): estado de resultados, flujo por cuenta,
// cuentas por cobrar y por pagar. Se usan en pantalla y al exportar a Excel.
import "server-only";
import { db } from "./db";
import { finMes, inicioMes, nombreMes, sumarMeses, hoy } from "./fechas";

export async function estadoResultados(meses = 6) {
  const H = hoy();
  const inicio = inicioMes(sumarMeses(inicioMes(H), -(meses - 1)));
  const [movs, cats] = await Promise.all([
    db.movimientoDinero.findMany({ where: { anulado: false, tipo: { in: ["ENTRADA", "SALIDA"] }, fecha: { gte: inicio } } }),
    db.categoriaDinero.findMany(),
  ]);
  return Array.from({ length: meses }, (_, k) => {
    const m = inicioMes(sumarMeses(inicio, k));
    const fin = finMes(m);
    const ms = movs.filter((x) => x.fecha >= m && x.fecha <= fin);
    const grupo = (g: string) => ms.filter((x) => cats.find((c) => c.id === x.categoriaId)?.grupo === g).reduce((a, b) => a + (b.tipo === "ENTRADA" ? b.valor : -b.valor), 0);
    const ingresos = grupo("INGRESO");
    const costos = -grupo("COSTO");
    const gastos = -grupo("GASTO");
    return { mes: `${nombreMes(m)} ${m.slice(0, 4)}`, desde: m, ingresos, costos, gastos, utilidad: ingresos - costos - gastos };
  });
}

export async function flujoPorCuenta(desde: string, hasta: string) {
  const [cuentas, movs] = await Promise.all([db.cuenta.findMany({ orderBy: { id: "asc" } }), db.movimientoDinero.findMany({ where: { anulado: false } })]);
  return cuentas.map((c) => {
    let inicial = c.saldoInicial, entradas = 0, salidas = 0;
    for (const m of movs) {
      const efecto = m.tipo === "ENTRADA" && m.cuentaId === c.id ? m.valor : m.tipo === "SALIDA" && m.cuentaId === c.id ? -m.valor : m.tipo === "TRASLADO" ? (m.cuentaDestinoId === c.id ? m.valor : m.cuentaId === c.id ? -m.valor : 0) : 0;
      if (!efecto) continue;
      if (m.fecha < desde) inicial += efecto;
      else if (m.fecha <= hasta) efecto > 0 ? (entradas += efecto) : (salidas -= efecto);
    }
    return { cuenta: c.nombre, inicial, entradas, salidas, final: inicial + entradas - salidas };
  });
}

export async function porCobrarYPagar() {
  const [cobrar, pagar] = await Promise.all([
    db.venta.findMany({ where: { anulada: false, estadoPago: "PENDIENTE" }, include: { comprador: true }, orderBy: { fechaLimitePago: "asc" } }),
    db.recoleccion.findMany({ where: { estadoPago: "PENDIENTE", estado: "RECOLECTADA" }, include: { cliente: true }, orderBy: { recolectadaEn: "asc" } }),
  ]);
  return { cobrar, pagar };
}
