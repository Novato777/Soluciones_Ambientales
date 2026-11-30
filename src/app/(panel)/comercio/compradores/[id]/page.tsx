import { notFound } from "next/navigation";
import { MessageCircle, Scale } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { preciosVigentes } from "@/lib/servicios/precios";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { dinero, mostrarCelular } from "@/lib/formato";
import { fechaCorta, fechaDe } from "@/lib/fechas";
import { TIPOS_COMPRADOR } from "@/lib/constantes";
import { Chip, Encabezado, EstadoVacio, Fila, Pestanas, Tabla, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial } from "@/components/ui/MaterialIcono";
import { ArchivarComprador, EditarPrecio, FormComprador } from "@/components/comercio/FormComprador";
import { GraficoLinea } from "@/components/graficos/Graficos";

export default async function FichaComprador({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requerirUsuario("administrar");
  const id = Number((await params).id);
  const tab = (await searchParams).tab ?? "resumen";
  const c = await db.comprador.findUnique({ where: { id }, include: { precios: { orderBy: { vigenteDesde: "desc" } }, ventas: { where: { anulada: false }, orderBy: { fecha: "desc" }, take: 20 } } });
  if (!c) notFound();
  const materiales = await obtenerMateriales();
  const mat = (mid: number) => materiales.find((m) => m.id === mid)!;
  const vigentes = preciosVigentes(c.precios);
  const base = `/comercio/compradores/${id}`;
  return (
    <>
      <Encabezado titulo={c.nombre} subtitulo={<span className="flex flex-wrap items-center gap-2">{TIPOS_COMPRADOR[c.tipo]} · {c.ciudad} {c.archivado && <Chip>Archivado</Chip>}</span>} volver="/comercio?vista=compradores"
        migas={[{ texto: "Ventas", href: "/comercio" }, { texto: "Compradores", href: "/comercio?vista=compradores" }, { texto: c.nombre }]}
        acciones={<>
          <ArchivarComprador id={c.id} archivado={c.archivado} nombre={c.nombre} />
          {c.whatsapp && <BotonEnlace href={enlaceWhatsApp(c.whatsapp)} externo variante="whatsapp" icono={<MessageCircle className="size-5" />}>WhatsApp</BotonEnlace>}
          <BotonEnlace href={`/comercio/comparador${vigentes[0] ? `?material=${vigentes[0].materialId}` : ""}`} variante="secundario" icono={<Scale className="size-5" />}>Comparar</BotonEnlace>
        </>} />
      <Pestanas activa={tab} items={[{ clave: "resumen", texto: "Precios y datos", href: base }, { clave: "editar", texto: "Editar datos", href: `${base}?tab=editar` }]} />
      {tab === "editar" ? (
        <FormComprador inicial={{ id: c.id, nombre: c.nombre, tipo: c.tipo as "PLANTA", ciudad: c.ciudad, direccion: c.direccion, lat: c.lat, lng: c.lng, contacto: c.contacto, whatsapp: c.whatsapp, nit: c.nit, quienPagaFlete: c.quienPagaFlete as "YO", formaPago: c.formaPago as "CONTADO", plazoDias: c.plazoDias, cantidadMinima: c.cantidadMinima, calificacion: c.calificacion, notas: c.notas }} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Precios que paga hoy</h2>
              <EditarPrecio compradorId={c.id} materiales={materiales.filter((m) => m.activo)} />
            </div>
            {vigentes.length === 0 ? <EstadoVacio icono={Scale} titulo="Este comprador todavía no tiene precios" texto="Agrega lo que paga por cada material para poder compararlo." /> : (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {vigentes.map((p) => (
                  <li key={p.id}>
                    <Tarjeta className="flex flex-col gap-2">
                      <ChipMaterial material={mat(p.materialId)} texto={`${mat(p.materialId).nombre}${p.estadoMaterial === "PRENSADO" ? " prensado" : ""}`} />
                      <p className="cifra text-2xl font-bold">{dinero(p.precio)} <span className="text-base font-normal text-texto-2">por {p.unidad}</span></p>
                      <p className="text-sm text-texto-2">Desde el {fechaCorta(fechaDe(p.vigenteDesde))}</p>
                      <EditarPrecio compradorId={c.id} materiales={materiales} actual={{ materialId: p.materialId, estadoMaterial: p.estadoMaterial, unidad: p.unidad, precio: p.precio }} />
                    </Tarjeta>
                  </li>
                ))}
              </ul>
            )}
            {vigentes.slice(0, 2).map((v) => {
              const hist = c.precios.filter((p) => p.materialId === v.materialId && p.estadoMaterial === v.estadoMaterial).reverse();
              return <GraficoLinea key={v.id} titulo={`Historial de precio: ${mat(v.materialId).nombre.toLowerCase()}${v.estadoMaterial === "PRENSADO" ? " prensado" : ""}`} unidad={v.unidad} datos={hist.map((h) => ({ fecha: fechaCorta(fechaDe(h.vigenteDesde)), valor: h.precio }))} />;
            })}
            <section>
              <h2 className="mb-2 text-xl font-semibold">Últimas ventas</h2>
              {c.ventas.length === 0 ? <p className="text-texto-2">Todavía no le has vendido.</p> : (
                <Tabla>
                  <thead><tr><th>Código</th><th>Fecha</th><th className="text-right">Total</th><th className="text-right">Ganancia neta</th></tr></thead>
                  <tbody>{c.ventas.map((v) => <tr key={v.id}><td><a className="underline" href={`/comercio/ventas/${v.id}`}>{v.codigo}</a></td><td>{fechaCorta(v.fecha)}</td><td className="cifra text-right">{dinero(v.total)}</td><td className="cifra text-right">{dinero(v.gananciaNeta)}</td></tr>)}</tbody>
                </Tabla>
              )}
            </section>
          </div>
          <Tarjeta>
            <dl>
              {c.contacto && <Fila etiqueta="Contacto">{c.contacto}</Fila>}
              {c.whatsapp && <Fila etiqueta="WhatsApp">{mostrarCelular(c.whatsapp)}</Fila>}
              {c.nit && <Fila etiqueta="NIT">{c.nit}</Fila>}
              <Fila etiqueta="Flete">{c.quienPagaFlete === "YO" ? "Lo pago yo" : "Lo paga el comprador"}</Fila>
              <Fila etiqueta="Pago">{c.formaPago === "CREDITO" ? `A ${c.plazoDias} días` : "De contado"}</Fila>
              <Fila etiqueta="Cantidad mínima">{c.cantidadMinima || "—"}</Fila>
              <Fila etiqueta="Calificación">{"★".repeat(c.calificacion)}{"☆".repeat(5 - c.calificacion)}</Fila>
            </dl>
            {c.notas && <p className="mt-3 rounded-[10px] bg-fondo p-3 text-texto-2">{c.notas}</p>}
          </Tarjeta>
        </div>
      )}
    </>
  );
}
