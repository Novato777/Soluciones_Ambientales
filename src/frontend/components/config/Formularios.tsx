"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Pencil, Plus, RotateCcw, Save, Printer, Sparkles } from "lucide-react";
import type { Empresa, Material, PlantillaMensaje, TipoCliente } from "@prisma/client";
import {
  guardarIdentidad, guardarMaterial, guardarAjustesRecordatorios, guardarPlantilla, guardarAjustesCertificados, guardarAjustesPuntos,
  guardarAjustesOperacion, reiniciarDemo,
} from "@/lib/acciones/configuracion";
import { variablesMarca } from "@/lib/color";
import { renderPlantilla, VARIABLES_MENSAJES, VARIABLES_CERTIFICADO } from "@/lib/servicios/plantillas";
import { leerNiveles, type Nivel } from "@/lib/servicios/puntos";
import { dinero, mostrarCelular } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { Chip, Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoDinero, CampoFoto, CampoNumero, CampoTelefono, Entrada, Interruptor, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";
import { IconoMaterial, ICONOS, NOMBRES_ICONO } from "../ui/MaterialIcono";
import { LogoPorDefecto } from "../Logo";
import { UbicarDireccion } from "../mapa/UbicarDireccion";

// ---------------- Identidad ----------------

export function FormIdentidad({ empresa }: { empresa: Empresa }) {
  const router = useRouter();
  const [d, setD] = useState({
    nombre: empresa.nombre, nit: empresa.nit, direccion: empresa.direccion, ciudadBase: empresa.ciudadBase, baseLat: empresa.baseLat, baseLng: empresa.baseLng,
    whatsapp: empresa.whatsapp.replace("+57", ""), correo: empresa.correo, representante: empresa.representante, inscripcionGestor: empresa.inscripcionGestor,
    colorPrimario: empresa.colorPrimario, colorAcento: empresa.colorAcento, logoUrl: empresa.logoUrl,
  });
  const [cambios, setCambios] = useState(false);
  useCambiosSinGuardar(cambios);
  const { ejecutar, cargando, campos } = useAccion(guardarIdentidad);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setCambios(true);
  };
  const vista = useMemo(() => variablesMarca(d.colorPrimario, d.colorAcento), [d.colorPrimario, d.colorAcento]);
  const estiloVista = Object.fromEntries(vista.split(";").map((p) => p.split(":"))) as React.CSSProperties;

  return (
    <form
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await ejecutar(d);
        if (r?.ok) {
          setCambios(false);
          router.refresh();
        }
      }}
    >
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Datos de la empresa</h2>
          <Entrada etiqueta="Nombre de la empresa" value={d.nombre} onChange={(e) => set("nombre", e.target.value)} error={campos.nombre} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Entrada etiqueta="NIT" value={d.nit} onChange={(e) => set("nit", e.target.value)} ayuda="Va en los certificados." />
            <CampoTelefono etiqueta="WhatsApp de la empresa" valor={d.whatsapp} onCambio={(v) => set("whatsapp", v)} error={campos.whatsapp} />
            <Entrada etiqueta="Correo" opcional type="email" value={d.correo} onChange={(e) => set("correo", e.target.value)} />
            <Entrada etiqueta="Representante legal" opcional value={d.representante} onChange={(e) => set("representante", e.target.value)} />
          </div>
          <Entrada etiqueta="N.º de inscripción como gestor de ACU" opcional value={d.inscripcionGestor} onChange={(e) => set("inscripcionGestor", e.target.value)} ayuda="Número ante la autoridad ambiental. Va en los certificados." />
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Ciudad base</h2>
          <p className="text-texto-2">Desde aquí salen los vehículos. Se usa para calcular las rutas.</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Entrada etiqueta="Ciudad base" value={d.ciudadBase} onChange={(e) => set("ciudadBase", e.target.value)} error={campos.ciudadBase} />
            <Entrada etiqueta="Dirección" value={d.direccion} onChange={(e) => set("direccion", e.target.value)} />
          </div>
          <UbicarDireccion direccion={d.direccion} ciudad={d.ciudadBase} lat={d.baseLat} lng={d.baseLng} onCambio={(lat, lng) => { set("baseLat", lat); set("baseLng", lng); }} />
        </Tarjeta>
      </div>
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Logo y colores</h2>
          <CampoFoto etiqueta="Logo" valor={d.logoUrl} onCambio={(v) => set("logoUrl", v)} ayuda="Si no subes uno, usamos el logo sencillo de la hoja y la gota." />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 font-semibold">
              Color principal
              <input type="color" value={d.colorPrimario} onChange={(e) => set("colorPrimario", e.target.value.toUpperCase())} className="h-12 w-full cursor-pointer rounded-[10px] border border-borde" />
              <span className="text-sm font-normal text-texto-2">{d.colorPrimario}</span>
            </label>
            <label className="flex flex-col gap-1.5 font-semibold">
              Color de acento
              <input type="color" value={d.colorAcento} onChange={(e) => set("colorAcento", e.target.value.toUpperCase())} className="h-12 w-full cursor-pointer rounded-[10px] border border-borde" />
              <span className="text-sm font-normal text-texto-2">{d.colorAcento}</span>
            </label>
          </div>
          <Boton variante="fantasma" onClick={() => { set("colorPrimario", "#1B7A4B"); set("colorAcento", "#E8A317"); }} icono={<RotateCcw className="size-4" />}>Volver a los colores originales</Boton>
        </Tarjeta>
        <div className="rounded-[12px] border border-borde bg-superficie p-4" style={estiloVista}>
          <p className="mb-3 text-sm font-semibold text-texto-2">VISTA PREVIA EN VIVO</p>
          <div className="mb-3 flex items-center gap-2 rounded-[10px] border border-borde p-2">
            {d.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.logoUrl} alt="" className="size-10 rounded-[10px] object-contain" />
            ) : <LogoPorDefecto className="size-10" />}
            <span className="leading-tight"><b className="block">{d.nombre || "Tu empresa"}</b><span className="text-sm text-texto-2">Gestión</span></span>
          </div>
          <div className="flex flex-col gap-2">
            <span className="flex min-h-11 items-center justify-center rounded-[10px] bg-primario font-semibold text-sobre-primario">Botón principal</span>
            <span className="flex min-h-11 items-center justify-center rounded-[10px] bg-acento font-semibold text-sobre-acento">Aceite · destacado</span>
            <span className="rounded-[10px] bg-primario-suave p-3 text-primario-oscuro">Tarjeta destacada</span>
          </div>
        </div>
        <Boton type="submit" tamano="xl" ancho cargando={cargando} icono={<Save className="size-5" />}>Guardar cambios</Boton>
        <p className="text-sm text-texto-2">Al guardar, el cambio se ve en todo el sistema, las páginas públicas, los certificados y los mensajes.</p>
      </div>
    </form>
  );
}

// ---------------- Materiales ----------------

type MatForm = Omit<Material, "id" | "clave" | "orden" | "proximamente"> & { proximamente?: boolean };

export function EditorMateriales({ materiales }: { materiales: Material[] }) {
  const [editando, setEditando] = useState<Material | "nuevo" | null>(null);
  const router = useRouter();
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Boton onClick={() => setEditando("nuevo")} icono={<Plus className="size-5" />}>Agregar material</Boton>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {materiales.map((m) => (
          <li key={m.id}>
            <Tarjeta className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <IconoMaterial material={m} tamano="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-semibold">{m.nombre}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {m.proximamente ? <Chip tono="acento" icono={Sparkles}>Próximamente</Chip> : m.activo ? <Chip tono="exito">Activo</Chip> : <Chip>Inactivo</Chip>}
                    {m.prensable && <Chip tono="info">Se puede prensar</Chip>}
                  </div>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 text-sm">
                <dt className="text-texto-2">Unidad</dt><dd className="font-semibold">{m.unidad}{m.factorKgPorLitro ? ` (1 litro ≈ ${String(m.factorKgPorLitro).replace(".", ",")} kg)` : ""}</dd>
                <dt className="text-texto-2">Le pagamos al cliente</dt><dd className="font-semibold">{dinero(m.precioCompra)} por {m.unidad === "litros" ? "litro" : "kg"}</dd>
                <dt className="text-texto-2">Puntos</dt><dd className="font-semibold">{String(m.puntosPorUnidad).replace(".", ",")} por {m.unidad === "litros" ? "litro" : "kg"}</dd>
                <dt className="text-texto-2">Frecuencia sugerida</dt><dd className="font-semibold">cada {m.frecuenciaDias} días</dd>
              </dl>
              <Boton variante="secundario" onClick={() => setEditando(m)} icono={<Pencil className="size-4" />}>Editar</Boton>
            </Tarjeta>
          </li>
        ))}
      </ul>
      {editando && <FormMaterial inicial={editando === "nuevo" ? null : editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); router.refresh(); }} />}
    </>
  );
}

function FormMaterial({ inicial, onCerrar, onGuardado }: { inicial: Material | null; onCerrar: () => void; onGuardado: () => void }) {
  const [d, setD] = useState<MatForm>(inicial ?? { nombre: "", icono: "caja", color: "#5B8DEF", unidad: "kg", factorKgPorLitro: null, precioCompra: 0, puntosPorUnidad: 0.2, frecuenciaDias: 7, factorAgua: 0, factorCO2: 0, prensable: false, activo: true });
  const { ejecutar, cargando } = useAccion(guardarMaterial);
  const set = <K extends keyof MatForm>(k: K, v: MatForm[K]) => setD((x) => ({ ...x, [k]: v }));
  const u = d.unidad === "litros" ? "litro" : "kg";
  return (
    <Modal abierto onCerrar={onCerrar} titulo={inicial ? `Editar ${inicial.nombre}` : "Agregar material"} ancho="lg"
      pie={<><Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton><Boton cargando={cargando} onClick={async () => { const r = await ejecutar(inicial?.id ?? null, { ...d, proximamente: undefined } as never); if (r?.ok) onGuardado(); }}>Guardar</Boton></>}>
      <div className="flex flex-col gap-4">
        {inicial?.proximamente && <Chip tono="acento" icono={Sparkles}>Próximamente: este material se activará en una versión futura</Chip>}
        <Entrada etiqueta="Nombre" value={d.nombre} onChange={(e) => set("nombre", e.target.value)} />
        <OpcionesTarjeta etiqueta="Ícono" columnas={4} valor={d.icono} onCambio={(v) => set("icono", v as string)}
          opciones={Object.keys(ICONOS).map((k) => ({ valor: k, texto: NOMBRES_ICONO[k], icono: <IconoMaterial material={{ nombre: k, icono: k, color: d.color }} tamano="sm" /> }))} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 font-semibold">Color
            <input type="color" value={d.color} onChange={(e) => set("color", e.target.value.toUpperCase())} className="h-12 w-full rounded-[10px] border border-borde" />
          </label>
          <Selector etiqueta="Unidad principal" value={d.unidad} onChange={(e) => set("unidad", e.target.value)} opciones={[{ valor: "kg", texto: "Kilos (kg)" }, { valor: "litros", texto: "Litros" }]} />
          {d.unidad === "litros" && <CampoNumero etiqueta="1 litro pesa (kg)" valor={d.factorKgPorLitro} onCambio={(v) => set("factorKgPorLitro", v)} ayuda="Algunos compradores pagan por kilo. Aceite: 0,92" />}
          <CampoDinero etiqueta={`Le pagamos al cliente (por ${u})`} valor={d.precioCompra} onCambio={(v) => set("precioCompra", v ?? 0)} ayuda="Solo a clientes con reconocimiento en dinero." />
          <CampoNumero etiqueta={`Puntos por ${u}`} valor={d.puntosPorUnidad} onCambio={(v) => set("puntosPorUnidad", v ?? 0)} ayuda="Ej.: 0,2 = 1 punto cada 5 kg" />
          <CampoNumero etiqueta="Frecuencia sugerida (días)" decimales={false} valor={d.frecuenciaDias} onCambio={(v) => set("frecuenciaDias", v ?? 0)} />
          <CampoNumero etiqueta={`Litros de agua protegidos por ${u}`} valor={d.factorAgua} onCambio={(v) => set("factorAgua", v ?? 0)} ayuda="Aceite: 1.000 (cifra de divulgación)." />
          <CampoNumero etiqueta={`Kg de CO₂ evitados por ${u} (aprox.)`} valor={d.factorCO2} onCambio={(v) => set("factorCO2", v ?? 0)} />
        </div>
        <Interruptor etiqueta="Se puede prensar (cartón, papel, plásticos)" valor={d.prensable} onCambio={(v) => set("prensable", v)} />
        <Interruptor etiqueta="Activo" ayuda="Si lo desactivas, no aparece para pedir ni recolectar." valor={d.activo} onCambio={(v) => set("activo", v)} />
      </div>
    </Modal>
  );
}

// ---------------- Recordatorios ----------------

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export function AjustesRecordatorios({ empresa, tipos, materiales, frecuencias }: { empresa: Empresa; tipos: TipoCliente[]; materiales: Material[]; frecuencias: { tipoClienteId: number; materialId: number; dias: number }[] }) {
  const [diasAviso, setDiasAviso] = useState(empresa.diasAvisoDefecto);
  const [sin, setSin] = useState<number[]>(empresa.diasSinRecoleccion.split(",").filter(Boolean).map(Number));
  const [festivos, setFestivos] = useState(empresa.usarFestivos);
  const [frec, setFrec] = useState<Record<string, number | null>>(() => Object.fromEntries(frecuencias.map((f) => [`${f.tipoClienteId}-${f.materialId}`, f.dias])));
  const { ejecutar, cargando } = useAccion(guardarAjustesRecordatorios);
  const mats = materiales.filter((m) => m.activo);
  return (
    <div className="flex flex-col gap-5">
      <Tarjeta className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Cuándo avisar</h2>
        <CampoNumero etiqueta="Avisar cuántos días antes" decimales={false} valor={diasAviso} onCambio={(v) => setDiasAviso(v ?? 1)} ayuda="Por defecto: 1 día antes de la visita." />
        <OpcionesTarjeta etiqueta="Días en que NO se recoge" multiple columnas={4} valor={sin} onCambio={(v) => setSin(v as number[])} opciones={DIAS.map((d, i) => ({ valor: i, texto: d }))} />
        <Interruptor etiqueta="No recoger en festivos de Colombia" ayuda="Si la próxima fecha cae en festivo, se pasa al siguiente día hábil." valor={festivos} onCambio={setFestivos} />
      </Tarjeta>
      <Tarjeta>
        <h2 className="mb-1 text-xl font-semibold">Frecuencia por tipo de cliente</h2>
        <p className="mb-3 text-texto-2">Cada cuántos días se recoge. Si lo dejas vacío, se usa la frecuencia sugerida del material. También se puede cambiar en cada cliente.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr><th className="p-2 text-sm text-texto-2">Tipo de cliente</th>{mats.map((m) => <th key={m.id} className="p-2 text-sm text-texto-2">{m.nombre.split(" ")[0]}<br /><span className="font-normal">sugerido {m.frecuenciaDias}</span></th>)}</tr>
            </thead>
            <tbody>
              {tipos.map((t) => (
                <tr key={t.id} className="border-t border-borde">
                  <td className="p-2 font-semibold">{t.nombre}</td>
                  {mats.map((m) => {
                    const k = `${t.id}-${m.id}`;
                    return (
                      <td key={m.id} className="p-1">
                        <input aria-label={`${t.nombre} - ${m.nombre}: días`} inputMode="numeric" className="min-h-11 w-16 rounded-[8px] border border-borde px-2 text-center" placeholder="—"
                          value={frec[k] ?? ""} onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 3); setFrec((f) => ({ ...f, [k]: n ? Number(n) : null })); }} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
      <Boton tamano="lg" cargando={cargando} icono={<Save className="size-5" />} onClick={() => ejecutar({
        diasAvisoDefecto: diasAviso, diasSinRecoleccion: sin, usarFestivos: festivos,
        frecuencias: tipos.flatMap((t) => mats.map((m) => ({ tipoClienteId: t.id, materialId: m.id, dias: frec[`${t.id}-${m.id}`] ?? null }))),
      })}>Guardar ajustes</Boton>
    </div>
  );
}

// ---------------- Plantillas de mensajes ----------------

const EJEMPLO_VARS = {
  cliente: "Restaurante El Fogón", material: "aceite de cocina usado", fecha: "26 de noviembre", dia: "MAÑANA martes", franja: "en la mañana", cantidad: "20 litros de aceite de cocina usado",
  puntos: 20, saldo_puntos: 140, proxima_fecha: "martes 10 de diciembre", agua_protegida: "20.000", enlace_seguimiento: "https://.../seguimiento/RC-1043",
  enlace_certificado: "https://.../verificar/ABC123", codigo: "RC-1043",
};

export function EditorPlantillas({ plantillas, empresa }: { plantillas: PlantillaMensaje[]; empresa: string }) {
  return (
    <div className="flex flex-col gap-4">
      <Tarjeta destacada>
        <p className="font-semibold">Puedes usar estas variables (se reemplazan solas):</p>
        <p className="mt-1 flex flex-wrap gap-1.5">{VARIABLES_MENSAJES.map((v) => <code key={v} className="rounded bg-superficie px-1.5 py-0.5 text-sm">{`{{${v}}}`}</code>)}</p>
      </Tarjeta>
      {plantillas.map((p) => <EditorPlantilla key={p.id} plantilla={p} empresa={empresa} />)}
    </div>
  );
}

function EditorPlantilla({ plantilla, empresa }: { plantilla: PlantillaMensaje; empresa: string }) {
  const [texto, setTexto] = useState(plantilla.texto);
  const { ejecutar, cargando } = useAccion(guardarPlantilla);
  const cambio = texto !== plantilla.texto;
  useCambiosSinGuardar(cambio);
  return (
    <Tarjeta className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <AreaTexto etiqueta={plantilla.nombre} rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Boton variante={cambio ? "primario" : "secundario"} disabled={!cambio} cargando={cargando} onClick={() => ejecutar(plantilla.clave, texto)} icono={<Save className="size-5" />}>Guardar mensaje</Boton>
      </div>
      <div>
        <p className="mb-1.5 font-semibold">Vista previa</p>
        <div className="rounded-[12px] bg-[#E7FFDB] p-3 whitespace-pre-wrap shadow-sm">{renderPlantilla(texto, { ...EJEMPLO_VARS, empresa })}</div>
      </div>
    </Tarjeta>
  );
}

// ---------------- Certificados ----------------

export function AjustesCertificados({ empresa }: { empresa: Empresa }) {
  const [d, setD] = useState({
    plantillaCertificado: empresa.plantillaCertificado, piePaginaCertificado: empresa.piePaginaCertificado, responsableCertificados: empresa.responsableCertificados,
    cargoResponsable: empresa.cargoResponsable, consecutivoInicial: empresa.consecutivoInicial, firmaUrl: empresa.firmaUrl, inscripcionGestor: empresa.inscripcionGestor,
  });
  const { ejecutar, cargando } = useAccion(guardarAjustesCertificados);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
  const vista = renderPlantilla(d.plantillaCertificado, {
    empresa: empresa.nombre, nit_empresa: empresa.nit, razon_social: "Restaurante El Fogón", nit: "900.123.456-1", direccion: "Carrera 7 # 19-42", ciudad: empresa.ciudadBase,
    cantidad: "45 litros", material: "aceite de cocina usado", fechas: "10 y 25 de noviembre de 2026", aprovechamiento: "materia prima para biodiésel", destino: "Planta BioAndes", consecutivo: "CDF-2026-0011", fecha: "25 de noviembre de 2026",
  });
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Tarjeta className="flex flex-col gap-4">
        <AreaTexto etiqueta="Texto principal" rows={8} value={d.plantillaCertificado} onChange={(e) => set("plantillaCertificado", e.target.value)} />
        <p className="flex flex-wrap gap-1.5 text-sm">{VARIABLES_CERTIFICADO.map((v) => <code key={v} className="rounded bg-fondo px-1.5 py-0.5">{`{{${v}}}`}</code>)}</p>
        <AreaTexto etiqueta="Pie de página" rows={3} value={d.piePaginaCertificado} onChange={(e) => set("piePaginaCertificado", e.target.value)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Entrada etiqueta="Responsable que firma" value={d.responsableCertificados} onChange={(e) => set("responsableCertificados", e.target.value)} />
          <Entrada etiqueta="Cargo" value={d.cargoResponsable} onChange={(e) => set("cargoResponsable", e.target.value)} />
          <CampoNumero etiqueta="Consecutivo inicial" decimales={false} valor={d.consecutivoInicial} onCambio={(v) => set("consecutivoInicial", v ?? 1)} ayuda="El primer número del año, si no empiezas en 1." />
        </div>
        <Entrada etiqueta="N.º de inscripción como gestor de ACU" value={d.inscripcionGestor} onChange={(e) => set("inscripcionGestor", e.target.value)} />
        <CampoFoto etiqueta="Firma (imagen)" valor={d.firmaUrl} onCambio={(v) => set("firmaUrl", v)} ayuda="Foto de la firma sobre papel blanco." />
        <Boton tamano="lg" cargando={cargando} onClick={() => ejecutar(d)} icono={<Save className="size-5" />}>Guardar plantilla</Boton>
      </Tarjeta>
      <div>
        <p className="mb-2 font-semibold">Vista previa del texto</p>
        <div className="rounded-[12px] border border-borde bg-superficie p-6 shadow-sm">
          <p className="mb-3 text-center text-lg font-bold tracking-wide">CERTIFICADO DE DISPOSICIÓN FINAL</p>
          <p className="text-justify leading-relaxed">{vista}</p>
          <p className="mt-6 border-t border-borde pt-2 text-sm text-texto-2">{d.piePaginaCertificado}</p>
        </div>
        <p className="mt-2 text-sm text-texto-2">El PDF completo (logo, tabla, firma y QR) se ve en cada certificado.</p>
      </div>
    </div>
  );
}

// ---------------- Puntos ----------------

export function AjustesPuntos({ empresa, materiales }: { empresa: Empresa; materiales: Material[] }) {
  const [d, setD] = useState({ programaPuntos: empresa.programaPuntos, bonoPrimera: empresa.bonoPrimera, bonoPuntual: empresa.bonoPuntual, vecesPuntual: empresa.vecesPuntual, bonoReferido: empresa.bonoReferido, vencimientoPuntosMeses: empresa.vencimientoPuntosMeses });
  const [niveles, setNiveles] = useState<Nivel[]>(leerNiveles(empresa.nivelesJson));
  const [puntos, setPuntos] = useState(materiales.filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, puntosPorUnidad: m.puntosPorUnidad })));
  const { ejecutar, cargando } = useAccion(guardarAjustesPuntos);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Tarjeta className="flex flex-col gap-4">
        <Entrada etiqueta="Nombre del programa" value={d.programaPuntos} onChange={(e) => set("programaPuntos", e.target.value)} />
        <h3 className="font-semibold">Bonos</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoNumero etiqueta="Primera recolección" decimales={false} valor={d.bonoPrimera} onCambio={(v) => set("bonoPrimera", v ?? 0)} unidad="pts" />
          <CampoNumero etiqueta="Referir a otro negocio" decimales={false} valor={d.bonoReferido} onCambio={(v) => set("bonoReferido", v ?? 0)} unidad="pts" />
          <CampoNumero etiqueta="Cliente puntual" decimales={false} valor={d.bonoPuntual} onCambio={(v) => set("bonoPuntual", v ?? 0)} unidad="pts" />
          <CampoNumero etiqueta="...cada cuántas veces seguidas con el material listo" decimales={false} valor={d.vecesPuntual} onCambio={(v) => set("vecesPuntual", v ?? 0)} />
        </div>
        <CampoNumero etiqueta="Los puntos vencen a los (meses)" decimales={false} valor={d.vencimientoPuntosMeses} onCambio={(v) => set("vencimientoPuntosMeses", v ?? 0)} ayuda="0 = no vencen." />
      </Tarjeta>
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-3">
          <h3 className="font-semibold">Niveles</h3>
          {niveles.map((n, i) => (
            <div key={i} className="grid grid-cols-2 gap-3">
              <Entrada etiqueta={`Nivel ${i + 1}`} value={n.nombre} onChange={(e) => setNiveles((ns) => ns.map((x, k) => (k === i ? { ...x, nombre: e.target.value } : x)))} />
              <CampoNumero etiqueta="Desde (puntos ganados)" decimales={false} valor={n.desde} onCambio={(v) => setNiveles((ns) => ns.map((x, k) => (k === i ? { ...x, desde: v ?? 0 } : x)))} />
            </div>
          ))}
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-3">
          <h3 className="font-semibold">Puntos por material</h3>
          {puntos.map((p, i) => (
            <CampoNumero key={p.id} etiqueta={`${p.nombre} (por ${p.unidad === "litros" ? "litro" : "kg"})`} valor={p.puntosPorUnidad} onCambio={(v) => setPuntos((ps) => ps.map((x, k) => (k === i ? { ...x, puntosPorUnidad: v ?? 0 } : x)))} />
          ))}
        </Tarjeta>
        <Boton tamano="lg" cargando={cargando} icono={<Save className="size-5" />} onClick={() => ejecutar({ ...d, nivelesJson: JSON.stringify(niveles), puntos: puntos.map((p) => ({ id: p.id, puntosPorUnidad: p.puntosPorUnidad })) })}>Guardar ajustes</Boton>
      </div>
    </div>
  );
}

// ---------------- Operación ----------------

export function AjustesOperacion({ empresa }: { empresa: Empresa }) {
  const [d, setD] = useState({ precioGalon: empresa.precioGalon, factorCalle: empresa.factorCalle, picoPlacaTexto: empresa.picoPlacaTexto, fuentesPreciosTexto: empresa.fuentesPreciosTexto, limiteSolicitudesDia: empresa.limiteSolicitudesDia });
  const { ejecutar, cargando } = useAccion(guardarAjustesOperacion);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <Tarjeta className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Combustible, rutas y enlace</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoDinero etiqueta="Precio del galón" valor={d.precioGalon} onCambio={(v) => set("precioGalon", v ?? 0)} ayuda="Se usa para estimar el combustible de cada ruta." />
        <CampoNumero etiqueta="Factor de calle" valor={d.factorCalle} onCambio={(v) => set("factorCalle", v ?? 1.3)} ayuda="Cuánto más larga es la calle que la línea recta. Recomendado: 1,3" />
        <CampoNumero etiqueta="Máximo de solicitudes por número al día" decimales={false} valor={d.limiteSolicitudesDia} onCambio={(v) => set("limiteSolicitudesDia", v ?? 3)} ayuda="Protege el enlace público contra abusos." />
      </div>
      <AreaTexto etiqueta="Recordatorio de pico y placa" value={d.picoPlacaTexto} onChange={(e) => set("picoPlacaTexto", e.target.value)} ayuda="Se muestra en el panel de la ruta del día." />
      <AreaTexto etiqueta="Fuentes recomendadas para consultar precios" rows={5} value={d.fuentesPreciosTexto} onChange={(e) => set("fuentesPreciosTexto", e.target.value)} />
      <Boton tamano="lg" cargando={cargando} icono={<Save className="size-5" />} onClick={() => ejecutar(d)}>Guardar ajustes</Boton>
    </Tarjeta>
  );
}

// ---------------- Enlace y QR ----------------

export function EnlaceSolicitud({ url, empresa, whatsapp }: { url: string; empresa: string; whatsapp: string }) {
  const { avisar } = useAvisos();
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
      <Tarjeta className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Enlace para pedir recolección</h2>
        <p className="text-texto-2">Compártelo por WhatsApp o redes. Tus clientes piden la recolección desde el celular, sin descargar nada y sin crear cuenta.</p>
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-borde bg-fondo p-3">
          <code className="min-w-0 flex-1 break-all">{url}</code>
          <Boton variante="secundario" icono={<Copy className="size-5" />} onClick={async () => { await navigator.clipboard.writeText(url); avisar("Enlace copiado. Ya lo puedes pegar en WhatsApp."); }}>Copiar enlace</Boton>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primario px-4 font-semibold text-sobre-primario" href={`/api/qr?formato=png&texto=${encodeURIComponent(url)}`} download="qr-pedir-recoleccion.png"><Download className="size-5" /> Descargar QR (PNG)</a>
          <a className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-borde bg-superficie px-4 font-semibold" href="/api/qr/afiche" target="_blank"><Printer className="size-5" /> Afiche para imprimir (PDF)</a>
          <a className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-borde bg-superficie px-4 font-semibold" href={url} target="_blank">Abrir la página</a>
        </div>
        <p className="text-sm text-texto-2">WhatsApp de la empresa que verá el cliente: {mostrarCelular(whatsapp)}</p>
      </Tarjeta>
      <Tarjeta className="flex flex-col items-center gap-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/qr?formato=png&texto=${encodeURIComponent(url)}`} alt="Código QR del enlace para pedir recolección" className="size-60" />
        <p className="font-semibold">Escanea y pide tu recolección</p>
        <p className="text-sm text-texto-2">{empresa}</p>
      </Tarjeta>
    </div>
  );
}

// ---------------- Datos de demostración ----------------

export function ReiniciarDemo() {
  const { confirmar, avisar } = useAvisos();
  const router = useRouter();
  const { ejecutar, cargando } = useAccion(reiniciarDemo);
  return (
    <Tarjeta className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Reiniciar datos de demostración</h2>
      <p className="text-texto-2">Borra todo lo que se haya hecho en la demo y vuelve a cargar los datos de ejemplo (clientes, recolecciones, ventas, dinero...). Las fechas quedan relativas a hoy.</p>
      <Boton variante="peligro" tamano="lg" cargando={cargando} textoCargando="Cargando datos..." icono={<RotateCcw className="size-5" />}
        onClick={async () => {
          const ok = await confirmar({ titulo: "¿Reiniciar la demo?", mensaje: "Vas a borrar todos los cambios hechos en la demostración y cargar de nuevo los datos de ejemplo. Esto tarda unos segundos. ¿Confirmas?", textoConfirmar: "Sí, reiniciar", peligro: true });
          if (!ok) return;
          const r = await ejecutar();
          if (r?.ok) { router.push("/inicio"); router.refresh(); }
          else if (!r) avisar("Algo salió mal, inténtalo de nuevo.", { tono: "error" });
        }}>Reiniciar datos de demostración</Boton>
    </Tarjeta>
  );
}
