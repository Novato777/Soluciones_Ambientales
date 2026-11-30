import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";
import { puede } from "@/lib/permisos";
import { hoy } from "@/lib/fechas";

export const dynamic = "force-dynamic";

/** El celular del conductor reporta dónde va (cada ~10 s mientras navega). */
export async function POST(req: NextRequest) {
  const u = await usuarioActual();
  if (!u || !puede(u.rol, "operacion")) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => null);
  const lat = Number(b?.lat), lng = Number(b?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return NextResponse.json({ ok: false }, { status: 400 });
  const num = (x: unknown) => (Number.isFinite(Number(x)) && x !== null ? Number(x) : null);
  await db.usuario.update({
    where: { id: u.id },
    data: { latActual: lat, lngActual: lng, rumboActual: num(b.rumbo), velocidadActual: num(b.velocidad), precisionActual: num(b.precision), ubicacionEn: new Date() },
  });
  // Primera señal del día con ruta: la ruta pasa a "en curso".
  await db.viaje.updateMany({ where: { tipo: "RECOLECCION", fecha: hoy(), operarioId: u.id, estado: "PLANEADA" }, data: { estado: "EN_CURSO" } });
  return NextResponse.json({ ok: true });
}

export interface ConductorEnVivo {
  id: number;
  nombre: string;
  lat: number | null;
  lng: number | null;
  rumbo: number | null;
  velocidad: number | null;
  hace: number | null; // segundos desde la última señal
  paradas: number;
  hechas: number;
  siguiente: string | null;
  placa: string | null;
}

/** Para el administrador: dónde va cada conductor y cómo va su ruta de hoy. */
export async function GET() {
  const u = await usuarioActual();
  if (!u || !puede(u.rol, "administrar")) return NextResponse.json({ ok: false }, { status: 401 });
  const H = hoy();
  const [operarios, recs, vehiculos] = await Promise.all([
    db.usuario.findMany({ where: { rol: "OPERARIO", activo: true }, orderBy: { nombre: "asc" } }),
    db.recoleccion.findMany({ where: { fechaProgramada: H, operarioId: { not: null }, estado: { in: ["PROGRAMADA", "EN_CAMINO", "RECOLECTADA", "NO_SE_PUDO"] } }, include: { cliente: { select: { nombre: true } } }, orderBy: [{ ordenEnRuta: "asc" }, { id: "asc" }] }),
    db.vehiculo.findMany({ where: { activo: true } }),
  ]);
  const ahora = Date.now();
  const conductores: ConductorEnVivo[] = operarios.map((o) => {
    const mias = recs.filter((r) => r.operarioId === o.id);
    const pendientes = mias.filter((r) => r.estado === "PROGRAMADA" || r.estado === "EN_CAMINO");
    return {
      id: o.id,
      nombre: o.nombre,
      lat: o.latActual,
      lng: o.lngActual,
      rumbo: o.rumboActual,
      velocidad: o.velocidadActual,
      hace: o.ubicacionEn ? Math.round((ahora - o.ubicacionEn.getTime()) / 1000) : null,
      paradas: mias.length,
      hechas: mias.length - pendientes.length,
      siguiente: pendientes[0]?.cliente.nombre ?? null,
      placa: vehiculos.find((v) => v.conductorId === o.id)?.placa ?? null,
    };
  });
  return NextResponse.json({ ok: true, conductores }, { headers: { "Cache-Control": "no-store" } });
}
