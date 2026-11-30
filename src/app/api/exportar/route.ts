import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";
import { puede } from "@/lib/permisos";
import { estadoResultados, flujoPorCuenta, porCobrarYPagar } from "@/lib/reportes";
import { hoy, inicioMes } from "@/lib/fechas";

// Exporta a Excel con columnas claras: fecha, tipo, categoría, cuenta, valor, tercero, NIT, soporte.
export async function GET(req: Request) {
  const u = await usuarioActual();
  if (!u || !puede(u.rol, "dinero_ver")) return new Response("Necesitas iniciar sesión.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const tipo = sp.get("tipo") ?? "movimientos";
  const H = hoy();
  const desde = sp.get("desde") || (tipo === "todo" ? "2000-01-01" : inicioMes(H));
  const hasta = sp.get("hasta") || H;
  const [movs, cats, cuentas] = await Promise.all([
    db.movimientoDinero.findMany({ where: { fecha: { gte: desde, lte: hasta } }, orderBy: [{ fecha: "asc" }, { id: "asc" }] }),
    db.categoriaDinero.findMany(),
    db.cuenta.findMany(),
  ]);
  const libro = XLSX.utils.book_new();
  const filas = movs.map((m) => ({
    Fecha: m.fecha,
    Tipo: m.tipo === "ENTRADA" ? "Entró" : m.tipo === "SALIDA" ? "Salió" : "Traslado",
    Categoría: cats.find((c) => c.id === m.categoriaId)?.nombre ?? "Traslado",
    Cuenta: cuentas.find((c) => c.id === m.cuentaId)?.nombre ?? "",
    "Cuenta destino": cuentas.find((c) => c.id === m.cuentaDestinoId)?.nombre ?? "",
    Valor: m.tipo === "SALIDA" ? -m.valor : m.valor,
    Descripción: m.descripcion,
    Tercero: m.tercero,
    NIT: m.nit,
    Soporte: m.soporteUrl ? "Sí (foto en el sistema)" : "No",
    Origen: m.ventaId ? "Venta" : m.recoleccionId ? "Recolección" : m.viajeId ? "Viaje" : "Manual",
    Estado: m.anulado ? "Anulado" : "Vigente",
  }));
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas), "Movimientos");
  if (tipo === "todo") {
    const er = await estadoResultados(12);
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(er.map((m) => ({ Mes: m.mes, Ingresos: m.ingresos, Costos: m.costos, Gastos: m.gastos, Utilidad: m.utilidad }))), "Estado de resultados");
    const f = await flujoPorCuenta(inicioMes(H), H);
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(f.map((x) => ({ Cuenta: x.cuenta, "Saldo al empezar el mes": x.inicial, Entró: x.entradas, Salió: x.salidas, "Saldo hoy": x.final }))), "Flujo por cuenta");
    const { cobrar, pagar } = await porCobrarYPagar();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(cobrar.map((v) => ({ Venta: v.codigo, Comprador: v.comprador.nombre, NIT: v.comprador.nit, "Fecha venta": v.fecha, "Paga el": v.fechaLimitePago, Valor: v.total }))), "Por cobrar");
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(pagar.map((r) => ({ Recolección: r.codigo, Cliente: r.cliente.nombre, NIT: r.cliente.documento, Valor: r.pagoClienteReal }))), "Por pagar");
  }
  const buf = XLSX.write(libro, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="dinero-${tipo}-${desde}-a-${hasta}.xlsx"`,
    },
  });
}
