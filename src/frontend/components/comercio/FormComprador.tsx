"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Save, Star } from "lucide-react";
import { guardarComprador, actualizarPrecio, archivarComprador, type DatosComprador } from "@/lib/acciones/comercio";
import { TIPOS_COMPRADOR } from "@/lib/constantes";
import { dinero } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoDinero, CampoNumero, CampoTelefono, Entrada, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

export function FormComprador({ inicial }: { inicial: (DatosComprador & { id: number }) | null }) {
  const router = useRouter();
  const [d, setD] = useState<DatosComprador>(inicial ?? { nombre: "", tipo: "DIRECTO", ciudad: "", direccion: "", contacto: "", whatsapp: "", nit: "", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 0, calificacion: 3, notas: "", lat: null, lng: null });
  const [cambios, setCambios] = useState(false);
  const { ejecutar, cargando, campos } = useAccion(guardarComprador);
  useCambiosSinGuardar(cambios);
  const set = <K extends keyof DatosComprador>(k: K, v: DatosComprador[K]) => { setD((x) => ({ ...x, [k]: v })); setCambios(true); };
  return (
    <Tarjeta className="mx-auto flex max-w-2xl flex-col gap-4">
      <Entrada etiqueta="Nombre" value={d.nombre} onChange={(e) => set("nombre", e.target.value)} error={campos.nombre} />
      <OpcionesTarjeta etiqueta="Tipo" columnas={2} valor={d.tipo} onCambio={(v) => set("tipo", v as DatosComprador["tipo"])} opciones={Object.entries(TIPOS_COMPRADOR).map(([valor, texto]) => ({ valor: valor as DatosComprador["tipo"], texto }))} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Entrada etiqueta="Ciudad" value={d.ciudad} onChange={(e) => set("ciudad", e.target.value)} error={campos.ciudad} ayuda="Se usa para buscar la tarifa de flete." />
        <Entrada etiqueta="Dirección" opcional value={d.direccion} onChange={(e) => set("direccion", e.target.value)} />
        <Entrada etiqueta="Contacto" opcional value={d.contacto} onChange={(e) => set("contacto", e.target.value)} />
        <CampoTelefono etiqueta="WhatsApp" opcional valor={(d.whatsapp ?? "").replace("+57", "")} onCambio={(v) => set("whatsapp", v)} error={campos.whatsapp} />
        <Entrada etiqueta="NIT" opcional value={d.nit} onChange={(e) => set("nit", e.target.value)} />
        <CampoNumero etiqueta="Cantidad mínima de compra" opcional valor={d.cantidadMinima ?? 0} onCambio={(v) => set("cantidadMinima", v ?? 0)} ayuda="Te avisamos cuando tengas suficiente para un envío." />
      </div>
      <OpcionesTarjeta etiqueta="¿Quién paga el flete?" columnas={2} valor={d.quienPagaFlete} onCambio={(v) => set("quienPagaFlete", v as "YO" | "COMPRADOR")} opciones={[{ valor: "YO", texto: "Lo pago yo" }, { valor: "COMPRADOR", texto: "El comprador" }]} />
      <OpcionesTarjeta etiqueta="¿Cómo paga?" columnas={2} valor={d.formaPago} onCambio={(v) => set("formaPago", v as "CONTADO" | "CREDITO")} opciones={[{ valor: "CONTADO", texto: "De contado" }, { valor: "CREDITO", texto: "A crédito" }]} />
      {d.formaPago === "CREDITO" && <CampoNumero etiqueta="Paga a cuántos días" decimales={false} valor={d.plazoDias ?? 0} onCambio={(v) => set("plazoDias", v ?? 0)} />}
      <fieldset>
        <legend className="mb-1.5 font-semibold">¿Qué tan bueno es para trabajar?</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} estrellas`} aria-pressed={d.calificacion === n} onClick={() => set("calificacion", n)} className="flex size-11 items-center justify-center rounded-full hover:bg-fondo">
              <Star className={`size-7 ${n <= (d.calificacion ?? 3) ? "fill-acento text-acento" : "text-borde"}`} />
            </button>
          ))}
        </div>
      </fieldset>
      <AreaTexto etiqueta="Notas" opcional value={d.notas} onChange={(e) => set("notas", e.target.value)} />
      <Boton tamano="lg" cargando={cargando} icono={<Save className="size-5" />} onClick={async () => { const r = await ejecutar(inicial?.id ?? null, d); if (r?.ok && r.datos) { setCambios(false); router.push(`/comercio/compradores/${r.datos.id}`); router.refresh(); } }}>Guardar comprador</Boton>
    </Tarjeta>
  );
}

export function EditarPrecio({ compradorId, materiales, actual }: { compradorId: number; materiales: { id: number; nombre: string; unidad: string; prensable: boolean }[]; actual?: { materialId: number; estadoMaterial: string; unidad: string; precio: number } }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [materialId, setMaterialId] = useState(actual?.materialId ?? materiales[0]?.id);
  const [estado, setEstado] = useState(actual?.estadoMaterial ?? "SUELTO");
  const m = materiales.find((x) => x.id === materialId);
  const [unidad, setUnidad] = useState(actual?.unidad ?? (m?.unidad === "litros" ? "litro" : "kg"));
  const [precio, setPrecio] = useState<number | null>(actual?.precio ?? null);
  const { ejecutar, cargando } = useAccion(actualizarPrecio);
  return (
    <>
      {actual ? <Boton variante="secundario" icono={<Pencil className="size-4" />} onClick={() => setAbierto(true)}>Cambiar precio</Boton> : <Boton icono={<Plus className="size-5" />} onClick={() => setAbierto(true)}>Agregar precio</Boton>}
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={actual ? "Cambiar precio" : "Agregar precio"}
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} disabled={!precio} onClick={async () => { if ((await ejecutar({ compradorId, materialId, estadoMaterial: estado, unidad, precio: precio! }))?.ok) { setAbierto(false); router.refresh(); } }}>Guardar precio</Boton></>}>
        <div className="flex flex-col gap-4">
          {!actual && <Selector etiqueta="Material" value={materialId} onChange={(e) => { const id = Number(e.target.value); setMaterialId(id); const mm = materiales.find((x) => x.id === id); setUnidad(mm?.unidad === "litros" ? "litro" : "kg"); setEstado("SUELTO"); }} opciones={materiales.map((x) => ({ valor: x.id, texto: x.nombre }))} />}
          {!actual && m?.prensable && <OpcionesTarjeta etiqueta="Lo recibe" columnas={2} valor={estado} onCambio={(v) => setEstado(v as string)} opciones={[{ valor: "SUELTO", texto: "Suelto" }, { valor: "PRENSADO", texto: "Prensado" }]} />}
          <OpcionesTarjeta etiqueta="Paga por" columnas={2} valor={unidad} onCambio={(v) => setUnidad(v as string)} opciones={[{ valor: "kg", texto: "Kilo" }, { valor: "litro", texto: "Litro" }]} />
          <CampoDinero etiqueta={`Precio por ${unidad}`} valor={precio} onCambio={setPrecio} ayuda={actual ? `Antes: ${dinero(actual.precio)}. El precio anterior queda en el historial.` : undefined} />
        </div>
      </Modal>
    </>
  );
}

export function ArchivarComprador({ id, archivado, nombre }: { id: number; archivado: boolean; nombre: string }) {
  const router = useRouter();
  const { avisar, confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(archivarComprador, { silencioso: true });
  return (
    <Boton variante="fantasma" cargando={cargando} textoCargando="..." onClick={async () => {
      if (!archivado && !(await confirmar({ titulo: "¿Archivar comprador?", mensaje: `${nombre} ya no aparecerá en el comparador. Lo puedes recuperar después.`, textoConfirmar: "Sí, archivar" }))) return;
      if ((await ejecutar(id, !archivado))?.ok) {
        router.refresh();
        avisar(archivado ? "Recuperado." : "Archivado.", { deshacer: async () => { await archivarComprador(id, archivado); router.refresh(); } });
      }
    }}>{archivado ? "Recuperar" : "Archivar"}</Boton>
  );
}
