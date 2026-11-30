import { Award, Scale, ShoppingCart, TriangleAlert } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { compararCompradores, explicarMejor } from "@/lib/servicios/comparador";
import { resumenInventario } from "@/lib/consultas";
import { dinero, cantidad, numero } from "@/lib/formato";
import { Alerta, Chip, Encabezado, EstadoVacio, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { Termino } from "@/components/ui/ComoFunciona";

export const metadata = { title: "¿A quién me conviene vender?" };

export default async function Comparador({ searchParams }: { searchParams: Promise<{ material?: string; estado?: string; cantidad?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const ctx = await obtenerContexto();
  const [inv, compradores, tarifas] = await Promise.all([
    resumenInventario(ctx),
    db.comprador.findMany({ where: { archivado: false } }),
    db.tarifaFlete.findMany({ where: { activo: true } }),
  ]);
  const activos = ctx.materiales.filter((m) => m.activo);
  const conStock = inv.porMaterial.filter((p) => p.total > 0).sort((a, b) => b.valor - a.valor);
  const material = activos.find((m) => m.id === Number(sp.material)) ?? conStock[0]?.material ?? activos[0];
  const lineaInv = inv.porMaterial.find((p) => p.material.id === material.id);
  const estado = material.prensable && sp.estado === "PRENSADO" ? "PRENSADO" : "SUELTO";
  const disponible = estado === "PRENSADO" ? lineaInv?.prensado ?? 0 : lineaInv?.suelto ?? 0;
  const cant = sp.cantidad && Number(sp.cantidad.replace(",", ".")) > 0 ? Number(sp.cantidad.replace(",", ".")) : Math.floor(disponible) || 100;
  const filas = compararCompradores({ material, estadoMaterial: estado, cantidad: cant, compradores, precios: ctx.precios, tarifas, ciudadBase: ctx.empresa.ciudadBase, otrosCostos: (c) => (c.ciudad === "Bogotá" ? 25000 : 0) });
  const explicacion = explicarMejor(filas, material.unidad);
  const u = material.unidad === "litros" ? "litro" : "kg";

  return (
    <>
      <Encabezado titulo="¿A quién me conviene vender?" subtitulo="Compara la ganancia real de cada comprador después del flete." ayuda="comercio" volver="/comercio" migas={[{ texto: "Ventas", href: "/comercio" }, { texto: "¿A quién me conviene vender?" }]} />
      <Tarjeta className="mb-4">
        <form className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
          <label className="flex flex-col gap-1.5 font-semibold">Material
            <select name="material" defaultValue={material.id} className="min-h-12 rounded-[10px] border border-[#c9cfc8] bg-superficie px-3">
              {activos.map((m) => { const p = inv.porMaterial.find((x) => x.material.id === m.id); return <option key={m.id} value={m.id}>{m.nombre}{p && p.total > 0 ? ` (tienes ${cantidad(p.total, m.unidad)})` : ""}</option>; })}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">Estado
            <select name="estado" defaultValue={estado} className="min-h-12 rounded-[10px] border border-[#c9cfc8] bg-superficie px-3">
              <option value="SUELTO">Suelto</option>{material.prensable && <option value="PRENSADO">Prensado</option>}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">Cantidad ({material.unidad})
            <input name="cantidad" inputMode="decimal" defaultValue={String(cant).replace(".", ",")} className="cifra min-h-12 rounded-[10px] border border-[#c9cfc8] px-3" />
          </label>
          <button className="flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-primario px-5 font-semibold text-sobre-primario"><Scale className="size-5" aria-hidden /> Comparar</button>
        </form>
        <p className="mt-2 text-sm text-texto-2">Tienes guardado {cantidad(disponible, material.unidad)} de {material.nombre.toLowerCase()}{material.prensable ? ` ${estado === "PRENSADO" ? "prensado" : "suelto"}` : ""}.</p>
      </Tarjeta>

      {filas.length === 0 ? (
        <EstadoVacio icono={Scale} titulo="Ningún comprador tiene precio para este material" texto="Agrega el precio en la ficha de tus compradores para poder comparar." accion={<BotonEnlace href="/comercio?vista=compradores">Ver compradores</BotonEnlace>} />
      ) : (
        <>
          <div className="mb-4"><Alerta tono="primario" icono={Award}><span className="text-lg">{explicacion}</span></Alerta></div>
          {cant > disponible + 1e-6 && <div className="mb-4"><Alerta tono="aviso" icono={TriangleAlert}>Estás comparando {cantidad(cant, material.unidad)}, pero solo tienes {cantidad(disponible, material.unidad)}. Para vender, no puedes pasar de lo que tienes.</Alerta></div>}
          <ul className="flex flex-col gap-3">
            {filas.map((f, i) => {
              const href = `/comercio/vender?comprador=${f.comprador.id}&material=${material.id}&estado=${estado}&cantidad=${Math.min(cant, disponible)}&flete=${f.flete}&otros=${f.otros}&precio=${Math.round(f.precio)}`;
              return (
                <li key={f.comprador.id}>
                  <Tarjeta className={i === 0 ? "border-2 border-primario" : ""}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <IconoMaterial material={material} />
                        <div>
                          <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">{f.comprador.nombre} {i === 0 && <Chip tono="primario" icono={Award}>Mejor opción</Chip>}</p>
                          <p className="text-texto-2">{f.comprador.ciudad} · paga en: {f.pagaEn}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-texto-2">Ganancia neta</p>
                        <p className={`cifra text-2xl font-bold ${f.neta >= 0 ? "text-exito" : "text-peligro"}`}>{dinero(f.neta)}</p>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                      <div><dt className="text-texto-2">Precio</dt><dd className="cifra font-semibold">{dinero(f.precio)} por {u}{f.unidadPrecio !== (material.unidad === "litros" ? "litro" : "kg") && <span className="block font-normal text-texto-2">(paga {dinero(f.precioOriginal)} por {f.unidadPrecio})</span>}</dd></div>
                      <div><dt className="text-texto-2">Valor bruto</dt><dd className="cifra font-semibold">{dinero(f.bruto)}</dd></div>
                      <div><dt className="text-texto-2"><Termino palabra="Flete estimado" clave="flete" /></dt><dd className="cifra font-semibold">{f.comprador.quienPagaFlete === "COMPRADOR" ? "Lo paga el comprador" : f.flete ? `${dinero(f.flete)}${f.transportador ? ` · ${f.transportador}` : ""}` : "Sin tarifa registrada"}</dd></div>
                      <div><dt className="text-texto-2">Otros costos</dt><dd className="cifra font-semibold">{dinero(f.otros)}</dd></div>
                    </dl>
                    {!f.cumpleMinimo && <p className="mt-2 text-sm font-semibold text-aviso-texto">Este comprador pide mínimo {numero(f.comprador.cantidadMinima)} {material.unidad}.</p>}
                    <div className="mt-3"><BotonEnlace href={href} variante={i === 0 ? "primario" : "secundario"} icono={<ShoppingCart className="size-5" />}>Vender a este comprador</BotonEnlace></div>
                  </Tarjeta>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-texto-2">Los fletes salen de las tarifas de Transporte. &quot;Otros costos&quot; incluye un estimado de cargue y descargue para envíos a Bogotá.</p>
        </>
      )}
    </>
  );
}
