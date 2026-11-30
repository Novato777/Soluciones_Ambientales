"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, CircleCheck, Download, FileBadge } from "lucide-react";
import { guardarCertificado, emitir } from "@/lib/acciones/certificados";
import type { DatosCertificado } from "@/lib/operaciones/certificados";
import { cantidad, mostrarCelular } from "@/lib/formato";
import { fechaCorta } from "@/lib/fechas";
import { Boton, BotonEnlace } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoNumero, Entrada, OpcionesTarjeta, Progreso, Selector } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";
import { BotonWhatsApp } from "../ui/EnviarWhatsApp";

interface Rec { id: number; codigo: string; fecha: string; items: { materialId: number; cantidad: number }[] }
interface Mat { id: number; nombre: string; unidad: string; clave: string }

export function AsistenteCertificado({ cliente, recolecciones, materiales, destinos, preseleccion, ciudadBase }: {
  cliente: { id: number; nombre: string; documento: string; direccion: string; ciudad: string; contacto: string; whatsapp: string; correo: string };
  recolecciones: Rec[];
  materiales: Mat[];
  destinos: string[];
  preseleccion: number | null;
  ciudadBase: string;
}) {
  const router = useRouter();
  const { confirmar } = useAvisos();
  const [paso, setPaso] = useState(1);
  const faltaban = !cliente.documento || !cliente.direccion;
  const [g, setG] = useState({ razonSocial: cliente.nombre, nit: cliente.documento, direccion: cliente.direccion, ciudad: cliente.ciudad || ciudadBase, contacto: cliente.contacto, telefono: mostrarCelular(cliente.whatsapp), correo: cliente.correo });
  const aceite = materiales.find((m) => m.clave === "aceite") ?? materiales[0];
  const [materialId, setMaterialId] = useState(aceite.id);
  const mat = materiales.find((m) => m.id === materialId)!;
  const conMaterial = recolecciones.filter((r) => r.items.some((i) => i.materialId === materialId && i.cantidad > 0));
  const [sel, setSel] = useState<number[]>(() => (preseleccion ? [preseleccion] : conMaterial.slice(0, 1).map((r) => r.id)));
  const total = useMemo(() => conMaterial.filter((r) => sel.includes(r.id)).reduce((a, r) => a + r.items.filter((i) => i.materialId === materialId).reduce((b, i) => b + i.cantidad, 0), 0), [conMaterial, sel, materialId]);
  const [totalManual, setTotalManual] = useState<number | null>(null);
  const [destino, setDestino] = useState(destinos[0] ?? "");
  const [aprovechamiento, setAprovechamiento] = useState(mat.clave === "aceite" ? "materia prima para biodiésel" : "reciclaje y aprovechamiento");
  const [observaciones, setObservaciones] = useState("");
  const [borradorId, setBorradorId] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [emitido, setEmitido] = useState<{ consecutivo: string; mensaje: Parameters<typeof BotonWhatsApp>[0]["mensaje"] } | null>(null);
  const guardar = useAccion(guardarCertificado);
  const emitirA = useAccion(emitir);
  const mesActual = conMaterial[0]?.fecha.slice(0, 7);

  const irAVista = async () => {
    const datos: DatosCertificado = {
      generador: g,
      recolecciones: conMaterial.filter((r) => sel.includes(r.id)).map((r) => ({ id: r.id, codigo: r.codigo, fecha: r.fecha, material: mat.nombre, cantidad: r.items.filter((i) => i.materialId === materialId).reduce((a, i) => a + i.cantidad, 0), unidad: mat.unidad })),
      material: mat.nombre, cantidadTotal: totalManual ?? total, unidad: mat.unidad, destino, aprovechamiento, observaciones,
    };
    const r = await guardar.ejecutar({ id: borradorId ?? undefined, clienteId: cliente.id, recoleccionIds: sel, datos, actualizarCliente: faltaban });
    if (r?.ok && r.datos) {
      setBorradorId(r.datos.id);
      setVersion((v) => v + 1);
      setPaso(3);
    } else if (r && !r.ok && r.campos && Object.keys(r.campos).some((k) => k in g)) setPaso(1);
  };

  if (emitido && borradorId) {
    return (
      <Tarjeta className="mx-auto flex max-w-xl flex-col items-center gap-3 py-6 text-center">
        <CircleCheck className="size-14 text-exito" aria-hidden />
        <h2 className="text-2xl font-bold">Certificado {emitido.consecutivo} emitido</h2>
        <p className="text-texto-2">Ya no se puede editar. Si hay un error, se anula y se emite uno nuevo.</p>
        <div className="flex w-full flex-col gap-2">
          <BotonEnlace href={`/api/certificados/${borradorId}/pdf?descargar=1`} externo tamano="lg" ancho icono={<Download className="size-5" />}>Descargar PDF</BotonEnlace>
          <BotonWhatsApp mensaje={emitido.mensaje} texto="Enviar por WhatsApp" tamano="lg" ancho titulo="Enviar certificado por WhatsApp" />
          <BotonEnlace href={`/certificados/${borradorId}`} variante="secundario" tamano="lg" ancho icono={<FileBadge className="size-5" />}>Ver certificado</BotonEnlace>
        </div>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta className="mx-auto max-w-3xl">
      <Progreso paso={paso} total={3} titulos={["Datos del negocio", "Datos de la recolección", "Vista previa"]} />
      {paso === 1 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Datos del negocio (generador)</h2>
          {faltaban && <p className="rounded-[10px] bg-aviso-suave p-3 text-aviso-texto">A la ficha de este cliente le faltan datos. Los que escribas aquí se guardarán también en el cliente.</p>}
          <Entrada etiqueta="Razón social" value={g.razonSocial} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, razonSocial: v })); }} error={guardar.campos.razonSocial} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Entrada etiqueta="NIT" value={g.nit} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, nit: v })); }} error={guardar.campos.nit} placeholder="900.123.456-1" />
            <Entrada etiqueta="Ciudad" value={g.ciudad} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, ciudad: v })); }} />
          </div>
          <Entrada etiqueta="Dirección" value={g.direccion} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, direccion: v })); }} error={guardar.campos.direccion} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Entrada etiqueta="Representante o contacto" opcional value={g.contacto} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, contacto: v })); }} />
            <Entrada etiqueta="Teléfono" opcional value={g.telefono} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, telefono: v })); }} />
            <Entrada etiqueta="Correo" opcional value={g.correo} onChange={(e) => { const v = e.target.value; setG((x) => ({ ...x, correo: v })); }} />
          </div>
          <div className="flex justify-end"><Boton icono={<ArrowRight className="size-5" />} disabled={!g.razonSocial.trim() || g.nit.trim().length < 5 || g.direccion.trim().length < 3} onClick={() => setPaso(2)}>Siguiente</Boton></div>
          {(g.nit.trim().length < 5 || g.direccion.trim().length < 3) && <p className="text-right text-sm text-texto-2">Para seguir, escribe el NIT y la dirección.</p>}
        </div>
      )}
      {paso === 2 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Datos de la recolección</h2>
          {materiales.length > 1 && <Selector etiqueta="Material" value={materialId} onChange={(e) => { const id = Number(e.target.value); setMaterialId(id); setSel([]); setTotalManual(null); }} opciones={materiales.map((m) => ({ valor: m.id, texto: m.nombre }))} />}
          {conMaterial.length === 0 ? <p className="rounded-[10px] bg-fondo p-3">Este cliente no tiene recolecciones hechas de {mat.nombre.toLowerCase()}.</p> : (
            <fieldset>
              <legend className="mb-1.5 flex w-full flex-wrap items-center justify-between gap-2 font-semibold">¿Qué recolecciones incluye?
                {mesActual && <button type="button" className="min-h-11 text-sm font-semibold text-primario-oscuro underline" onClick={() => setSel(conMaterial.filter((r) => r.fecha.startsWith(mesActual)).map((r) => r.id))}>Todas las del último mes (consolidado)</button>}
              </legend>
              <ul className="flex flex-col gap-1">
                {conMaterial.map((r) => (
                  <li key={r.id}>
                    <label className="flex min-h-12 items-center gap-3 rounded-[10px] border border-borde px-3">
                      <input type="checkbox" className="size-6 accent-[var(--primario)]" checked={sel.includes(r.id)} onChange={(e) => { setSel((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id))); setTotalManual(null); }} />
                      <span className="flex-1">{r.codigo} · {fechaCorta(r.fecha)}</span>
                      <b className="cifra">{cantidad(r.items.filter((i) => i.materialId === materialId).reduce((a, i) => a + i.cantidad, 0), mat.unidad)}</b>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          <CampoNumero etiqueta="Cantidad total" unidad={mat.unidad} valor={totalManual ?? total} onCambio={setTotalManual} ayuda="Se suma sola con las recolecciones elegidas." />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Entrada etiqueta="Destino final" list="destinos" value={destino} onChange={(e) => setDestino(e.target.value)} ayuda="Comprador o planta a donde va el material." />
              <datalist id="destinos">{destinos.map((d) => <option key={d} value={d} />)}</datalist>
            </div>
            <OpcionesTarjeta etiqueta="Tipo de aprovechamiento" columnas={1} valor={aprovechamiento} onCambio={(v) => setAprovechamiento(v as string)} opciones={[{ valor: "materia prima para biodiésel", texto: "Materia prima para biodiésel" }, { valor: "reciclaje y aprovechamiento", texto: "Reciclaje y aprovechamiento" }, { valor: "producción de jabones y oleoquímicos", texto: "Jabones y oleoquímicos" }]} />
          </div>
          <AreaTexto etiqueta="Observaciones de la visita o del inspector" opcional value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          {guardar.error && <p className="font-semibold text-peligro-texto" role="alert">{guardar.error}</p>}
          <div className="flex justify-between gap-2">
            <Boton variante="secundario" icono={<ArrowLeft className="size-5" />} onClick={() => setPaso(1)}>Atrás</Boton>
            <Boton icono={<ArrowRight className="size-5" />} cargando={guardar.cargando} textoCargando="Preparando..." disabled={!sel.length} onClick={irAVista}>Ver vista previa</Boton>
          </div>
        </div>
      )}
      {paso === 3 && borradorId && (
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Vista previa</h2>
          <p className="text-texto-2">Así se verá el certificado. Al emitirlo recibe su número y ya no se puede editar.</p>
          <iframe key={version} title="Vista previa del certificado" src={`/api/certificados/${borradorId}/pdf#toolbar=0&view=FitH`} className="h-[70dvh] w-full rounded-[12px] border border-borde bg-fondo" />
          <a href={`/api/certificados/${borradorId}/pdf`} target="_blank" className="text-sm font-semibold underline">Abrir la vista previa en otra pestaña</a>
          <div className="flex flex-wrap justify-between gap-2">
            <Boton variante="secundario" icono={<ArrowLeft className="size-5" />} onClick={() => setPaso(2)}>Corregir algo</Boton>
            <Boton tamano="lg" cargando={emitirA.cargando} textoCargando="Emitiendo..." icono={<BadgeCheck className="size-5" />} onClick={async () => {
              if (!(await confirmar({ titulo: "¿Emitir el certificado?", mensaje: `Vas a emitir el certificado para ${g.razonSocial} por ${cantidad(totalManual ?? total, mat.unidad)} de ${mat.nombre.toLowerCase()}. Después de emitido no se puede editar. ¿Confirmas?`, textoConfirmar: "Sí, emitir" }))) return;
              const r = await emitirA.ejecutar(borradorId);
              if (r?.ok && r.datos) { setEmitido({ consecutivo: r.datos.consecutivo, mensaje: r.datos.mensaje }); router.refresh(); }
            }}>Emitir certificado</Boton>
          </div>
        </div>
      )}
    </Tarjeta>
  );
}
