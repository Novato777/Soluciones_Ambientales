"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Save, TriangleAlert } from "lucide-react";
import type { Material, TipoCliente } from "@prisma/client";
import { guardarCliente, buscarClientePorWhatsapp, type DatosCliente } from "@/lib/acciones/clientes";
import { RECONOCIMIENTOS } from "@/lib/constantes";
import { MSG_CELULAR, normalizarCelular } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Alerta, Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoNumero, CampoTelefono, Entrada, Interruptor, OpcionesTarjeta, Progreso, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { IconoMaterial } from "../ui/MaterialIcono";
import { UbicarDireccion } from "../mapa/UbicarDireccion";

const TITULOS = ["¿Quién es?", "¿Dónde?", "¿Qué entrega?", "Más datos (opcional)"];

export function FormCliente({ inicial, tipos, materiales, ciudadBase, base, referentes }: {
  inicial: (DatosCliente & { id: number }) | null;
  tipos: TipoCliente[];
  materiales: Material[];
  ciudadBase: string;
  base: { lat: number; lng: number };
  referentes: { id: number; nombre: string }[];
}) {
  const router = useRouter();
  const [paso, setPaso] = useState(1);
  const [d, setD] = useState<DatosCliente>(
    inicial ?? {
      nombre: "", tipoClienteId: 0, whatsapp: "", direccion: "", barrio: "", ciudad: ciudadBase, lat: base.lat, lng: base.lng, contacto: "", documento: "", correo: "",
      referencias: "", horario: "", notas: "", reconocimiento: "PUNTOS", aceptaDirectorio: false, referidoPorId: null, materiales: [],
    },
  );
  const [movioPin, setMovioPin] = useState(!!inicial);
  const [cambios, setCambios] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [duplicado, setDuplicado] = useState<{ id: number; nombre: string } | null>(null);
  const { ejecutar, cargando, campos } = useAccion(guardarCliente);
  useCambiosSinGuardar(cambios);
  const todos = { ...campos, ...errores };

  const set = <K extends keyof DatosCliente>(k: K, v: DatosCliente[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setCambios(true);
    setErrores((e) => ({ ...e, [k]: "" }));
  };

  const revisarDuplicado = async () => {
    if (!normalizarCelular(d.whatsapp)) return;
    setDuplicado(await buscarClientePorWhatsapp(d.whatsapp, inicial?.id));
  };

  const validar = (p: number): boolean => {
    const e: Record<string, string> = {};
    if (p === 1) {
      if (d.nombre.trim().length < 2) e.nombre = "Escribe el nombre de la persona o del negocio.";
      if (!d.tipoClienteId) e.tipoClienteId = "Elige el tipo de cliente.";
      if (!normalizarCelular(d.whatsapp)) e.whatsapp = MSG_CELULAR;
      if (duplicado) e.whatsapp = `Ya tienes un cliente con este número: ${duplicado.nombre}.`;
    }
    if (p === 2) {
      if (d.direccion.trim().length < 3) e.direccion = "Escribe la dirección. Ejemplo: Carrera 7 # 19-42";
      if (d.barrio.trim().length < 2) e.barrio = "Escribe el barrio.";
      if (d.ciudad.trim().length < 2) e.ciudad = "Escribe la ciudad.";
      if (!movioPin) e.mapa = "Ubica la dirección en el mapa o toca el lugar correcto.";
    }
    if (p === 3 && d.materiales.length === 0) e.materiales = "Elige al menos un material que entrega.";
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const siguiente = () => validar(paso) && setPaso((p) => Math.min(4, p + 1));

  const guardar = async () => {
    for (const p of [1, 2, 3]) if (!validar(p)) return setPaso(p);
    const r = await ejecutar(inicial?.id ?? null, d);
    if (r?.ok && r.datos) {
      setCambios(false);
      router.push(`/clientes/${r.datos.id}`);
      router.refresh();
    }
  };

  const tipo = tipos.find((t) => t.id === d.tipoClienteId);

  return (
    <Tarjeta className="mx-auto max-w-2xl">
      <Progreso paso={paso} total={4} titulos={TITULOS} />
      <h2 className="mb-4 text-xl font-semibold">{TITULOS[paso - 1]}</h2>
      <div className="flex flex-col gap-4">
        {paso === 1 && (
          <>
            <Entrada etiqueta="Nombre de la persona o del negocio" autoFocus value={d.nombre} onChange={(e) => set("nombre", e.target.value)} error={todos.nombre} placeholder="Ej.: Restaurante El Fogón" />
            <OpcionesTarjeta etiqueta="Tipo de cliente" columnas={2} valor={d.tipoClienteId || null} error={todos.tipoClienteId}
              onCambio={(v) => {
                const t = tipos.find((x) => x.id === v);
                setD((x) => ({ ...x, tipoClienteId: v as number, reconocimiento: inicial ? x.reconocimiento : ((t?.reconocimientoPorDefecto as DatosCliente["reconocimiento"]) ?? x.reconocimiento) }));
                setCambios(true);
                setErrores((e) => ({ ...e, tipoClienteId: "" }));
              }}
              opciones={tipos.map((t) => ({ valor: t.id, texto: t.nombre }))} />
            <CampoTelefono etiqueta="WhatsApp" valor={d.whatsapp} onCambio={(v) => { set("whatsapp", v); setDuplicado(null); }} onBlur={revisarDuplicado} error={todos.whatsapp} />
            {duplicado && (
              <Alerta tono="aviso" icono={TriangleAlert} accion={<Link href={`/clientes/${duplicado.id}`} data-sin-aviso className="font-semibold underline">Abrirlo</Link>}>
                Ya tienes un cliente con este número: <b>{duplicado.nombre}</b>. ¿Quieres abrirlo?
              </Alerta>
            )}
          </>
        )}
        {paso === 2 && (
          <>
            <Entrada etiqueta="Dirección" value={d.direccion} onChange={(e) => set("direccion", e.target.value)} error={todos.direccion} placeholder="Ej.: Carrera 7 # 19-42" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Entrada etiqueta="Barrio" value={d.barrio} onChange={(e) => set("barrio", e.target.value)} error={todos.barrio} />
              <Entrada etiqueta="Ciudad" value={d.ciudad} onChange={(e) => set("ciudad", e.target.value)} error={todos.ciudad} />
            </div>
            <Entrada etiqueta="Referencias de la dirección" opcional value={d.referencias} onChange={(e) => set("referencias", e.target.value)} placeholder="Ej.: Portón verde, timbre 2" />
            <UbicarDireccion direccion={`${d.direccion} ${d.barrio}`} ciudad={d.ciudad} lat={d.lat} lng={d.lng} onCambio={(lat, lng) => { set("lat", lat); set("lng", lng); setMovioPin(true); setErrores((e) => ({ ...e, mapa: "" })); }} />
            {todos.mapa && <p className="text-sm font-semibold text-peligro-texto" role="alert">{todos.mapa}</p>}
          </>
        )}
        {paso === 3 && (
          <>
            <OpcionesTarjeta etiqueta="¿Qué materiales entrega?" multiple columnas={2} error={todos.materiales}
              valor={d.materiales.map((m) => m.materialId)}
              onCambio={(ids) => {
                const arr = ids as number[];
                set("materiales", arr.map((id) => d.materiales.find((m) => m.materialId === id) ?? { materialId: id, cantidadHabitual: 0, frecuenciaDias: null }));
              }}
              opciones={materiales.filter((m) => m.activo || m.proximamente).map((m) => ({ valor: m.id, texto: m.nombre, detalle: m.proximamente ? "Próximamente" : undefined, desactivado: m.proximamente, icono: <IconoMaterial material={m} /> }))} />
            {d.materiales.map((cm, i) => {
              const m = materiales.find((x) => x.id === cm.materialId)!;
              return (
                <div key={cm.materialId} className="grid gap-3 rounded-[12px] border border-borde p-3 sm:grid-cols-2">
                  <CampoNumero etiqueta={`${m.nombre}: cantidad habitual`} unidad={m.unidad} valor={cm.cantidadHabitual} onCambio={(v) => set("materiales", d.materiales.map((x, k) => (k === i ? { ...x, cantidadHabitual: v ?? 0 } : x)))} ayuda="Aproximada, por recolección." />
                  <CampoNumero etiqueta="Cada cuántos días" opcional decimales={false} valor={cm.frecuenciaDias ?? null} onCambio={(v) => set("materiales", d.materiales.map((x, k) => (k === i ? { ...x, frecuenciaDias: v || null } : x)))} ayuda="Vacío = la frecuencia por defecto." />
                </div>
              );
            })}
            <OpcionesTarjeta etiqueta="¿Cómo le reconocemos?" columnas={1} valor={d.reconocimiento} onCambio={(v) => set("reconocimiento", v as DatosCliente["reconocimiento"])}
              opciones={Object.entries(RECONOCIMIENTOS).map(([valor, texto]) => ({ valor: valor as DatosCliente["reconocimiento"], texto, detalle: valor === "DINERO" ? "Se le paga el material al recogerlo" : valor === "PUNTOS" ? "Gana Puntos Verdes para canjear beneficios" : "Ni pago ni puntos" }))} />
          </>
        )}
        {paso === 4 && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Entrada etiqueta="Nombre del contacto" opcional value={d.contacto} onChange={(e) => set("contacto", e.target.value)} />
              <Entrada etiqueta={tipo?.esNegocio ? "NIT" : "Cédula o NIT"} opcional value={d.documento} onChange={(e) => set("documento", e.target.value)} ayuda="Necesario para el certificado de disposición final." />
              <Entrada etiqueta="Correo" opcional type="email" value={d.correo} onChange={(e) => set("correo", e.target.value)} error={todos.correo} />
              <Entrada etiqueta="Horario preferido" opcional value={d.horario} onChange={(e) => set("horario", e.target.value)} placeholder="Ej.: Antes de las 11 a. m." />
            </div>
            {referentes.length > 0 && (
              <Selector etiqueta="¿Quién lo recomendó?" opcional value={String(d.referidoPorId ?? "")} onChange={(e) => set("referidoPorId", e.target.value ? Number(e.target.value) : null)} vacio="Nadie" opciones={referentes.filter((r) => r.id !== inicial?.id).map((r) => ({ valor: r.id, texto: r.nombre }))} ayuda="El que lo recomendó gana un bono de puntos en la primera recolección." />
            )}
            <AreaTexto etiqueta="Notas" opcional value={d.notas} onChange={(e) => set("notas", e.target.value)} />
            {tipo?.esNegocio && <Interruptor etiqueta="Aparecer en el directorio de negocios responsables" ayuda="Le hacemos publicidad en la página pública de aliados." valor={!!d.aceptaDirectorio} onCambio={(v) => set("aceptaDirectorio", v)} />}
          </>
        )}
      </div>
      <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-borde pt-4">
        {paso > 1 ? <Boton variante="secundario" onClick={() => setPaso(paso - 1)} icono={<ArrowLeft className="size-5" />}>Atrás</Boton> : <span />}
        <div className="flex flex-wrap gap-2">
          {inicial && paso < 4 && <Boton variante="secundario" onClick={guardar} cargando={cargando} icono={<Save className="size-5" />}>Guardar</Boton>}
          {paso < 4 ? (
            <Boton onClick={siguiente} icono={<ArrowRight className="size-5" />}>Siguiente</Boton>
          ) : (
            <Boton onClick={guardar} cargando={cargando} tamano="lg" icono={<Save className="size-5" />}>Guardar cliente</Boton>
          )}
        </div>
      </div>
    </Tarjeta>
  );
}
