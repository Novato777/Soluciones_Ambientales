import Link from "next/link";
import { BookOpen, TrendingDown, TrendingUp } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { antiguedadPrecios } from "@/lib/consultas";
import { precioPorUnidadBase } from "@/lib/servicios/precios";
import { fuentesActivas } from "@/lib/servicios/fuenteDePrecios";
import { hoy, fechaCorta, sumarDias } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { Alerta, Chip, Tabla, Tarjeta } from "@/components/ui/basicos";
import { CabeceraDinero } from "@/components/dinero/PestanasDinero";
import { NuevoPrecioReferencia } from "@/components/dinero/FormulariosDinero";
import { GraficoLinea } from "@/components/graficos/Graficos";
import { ChipMaterial } from "@/components/ui/MaterialIcono";

export const metadata = { title: "Precios de mercado" };

export default async function Precios({ searchParams }: { searchParams: Promise<{ material?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const ctx = await obtenerContexto();
  const [refs, compradores, antig] = await Promise.all([
    db.precioMercado.findMany({ orderBy: { fecha: "asc" } }),
    db.comprador.findMany({ where: { archivado: false }, select: { id: true, nombre: true } }),
    antiguedadPrecios(ctx),
  ]);
  const H = hoy();
  const activos = ctx.materiales.filter((m) => m.activo);
  const filas = activos.flatMap((m) => (m.prensable && refs.some((r) => r.materialId === m.id && r.estadoMaterial === "PRENSADO") ? ["SUELTO", "PRENSADO"] : ["SUELTO"]).map((estado) => {
    const ventas = ctx.precios.filter((p) => p.materialId === m.id && p.estadoMaterial === estado).map((p) => ({ precio: Math.round(precioPorUnidadBase(p.precio, p.unidad, m)), comprador: compradores.find((c) => c.id === p.compradorId)?.nombre ?? "" })).sort((a, b) => b.precio - a.precio);
    const historia = refs.filter((r) => r.materialId === m.id && r.estadoMaterial === estado);
    const ref = historia[historia.length - 1];
    const anterior = [...historia].reverse().find((r) => r.fecha <= sumarDias(H, -25));
    const cambio = ref && anterior && anterior.valor ? Math.round(((ref.valor - anterior.valor) / anterior.valor) * 100) : 0;
    const a = antig.find((x) => x.material.id === m.id)!;
    return { m, estado, mejor: ventas[0], ref, cambio, a, margen: ventas[0] ? ventas[0].precio - m.precioCompra : null };
  }));
  const sel = activos.find((m) => m.id === Number(sp.material)) ?? activos[0];
  const u = (m: { unidad: string }) => (m.unidad === "litros" ? "litro" : "kg");
  return (
    <>
      <CabeceraDinero activa="precios" titulo="Precios de mercado" subtitulo="Lo que pagas, lo que te pagan y la referencia del mercado." ayuda="precios" />
      <div className="mb-4 flex flex-col gap-2">
        {filas.filter((f) => Math.abs(f.cambio) >= 5).map((f) => (
          <Alerta key={`${f.m.id}-${f.estado}`} tono={f.cambio > 0 ? "exito" : "aviso"} icono={f.cambio > 0 ? TrendingUp : TrendingDown}>{f.cambio > 0 ? "Subió" : "Bajó"} el precio de referencia {f.m.nombre === "Cartón" ? "del" : "de"} {f.m.nombre.toLowerCase()}{f.estado === "PRENSADO" ? " prensado" : ""} {Math.abs(f.cambio)} % este mes.</Alerta>
        ))}
      </div>
      <div className="mb-3 flex justify-end"><NuevoPrecioReferencia hoy={H} materiales={activos.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, prensable: m.prensable }))} /></div>
      <Tabla>
        <thead><tr><th>Material</th><th className="text-right">Le pago al cliente</th><th>Mejor precio de venta</th><th>Referencia del mercado</th><th className="text-right">Diferencia</th><th>Actualizado</th></tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={`${f.m.id}-${f.estado}`}>
              <td><ChipMaterial material={f.m} texto={`${f.m.nombre}${f.estado === "PRENSADO" ? " prensado" : ""}`} /></td>
              <td className="cifra text-right">{dinero(f.m.precioCompra)}/{u(f.m)}</td>
              <td>{f.mejor ? <><b className="cifra">{dinero(f.mejor.precio)}/{u(f.m)}</b><span className="block text-sm text-texto-2">{f.mejor.comprador}</span></> : <span className="text-texto-2">Sin comprador</span>}</td>
              <td>{f.ref ? <><span className="cifra">{dinero(f.ref.valor)}/{f.ref.unidad}</span> {f.ref.esEjemplo && <Chip tono="acento">Ejemplo</Chip>}<span className="block text-sm text-texto-2">{f.ref.fuente} · {fechaCorta(f.ref.fecha)}</span></> : <span className="text-texto-2">—</span>}</td>
              <td className="text-right">{f.margen !== null ? <><b className={`cifra ${f.margen >= 0 ? "text-exito" : "text-peligro"}`}>{dinero(f.margen)}</b><span className="block text-sm text-texto-2">{f.margen > 0 ? `ganas ${dinero(f.margen)} por ${u(f.m)}` : "no deja ganancia"}</span></> : "—"}</td>
              <td><Chip tono={f.a.tono}>{f.a.dias >= 999 ? "Nunca" : f.a.dias === 0 ? "Hoy" : `Hace ${f.a.dias} días`}</Chip></td>
            </tr>
          ))}
        </tbody>
      </Tabla>
      <p className="mt-2 text-sm text-texto-2">Semáforo: verde = menos de 7 días · amarillo = 7 a 15 días · rojo = más de 15 días sin actualizar. Los precios de venta se cambian en la ficha de cada <Link className="underline" href="/comercio?vista=compradores">comprador</Link>.</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="mb-2 flex flex-wrap gap-2">{activos.map((m) => <Link key={m.id} href={`/dinero/precios?material=${m.id}`} className={`flex min-h-11 items-center rounded-full border px-3 font-semibold ${m.id === sel.id ? "border-primario bg-primario-suave" : "border-borde bg-superficie"}`}>{m.nombre}</Link>)}</div>
          <GraficoLinea titulo={`Precio de referencia: ${sel.nombre.toLowerCase()}`} unidad={u(sel)} datos={refs.filter((r) => r.materialId === sel.id && r.estadoMaterial === "SUELTO").map((r) => ({ fecha: fechaCorta(r.fecha), valor: r.valor }))} />
        </div>
        <Tarjeta className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen className="size-5 text-primario" aria-hidden /> Fuentes recomendadas para consultar precios</h2>
          <p className="whitespace-pre-line text-texto-2">{ctx.empresa.fuentesPreciosTexto}</p>
          <p className="rounded-[10px] bg-fondo p-3 text-sm text-texto-2">En Colombia no existe una lista oficial nacional de precios del material reciclable: varía por ciudad, calidad y volumen. Los valores marcados &quot;Ejemplo&quot; son solo un punto de partida; reemplázalos con tus precios reales. Fuente activa: {fuentesActivas.map((f) => f.nombre).join(", ")}.</p>
          <Link href="/configuracion/operacion" className="text-sm font-semibold underline">Editar este texto</Link>
        </Tarjeta>
      </div>
    </>
  );
}
