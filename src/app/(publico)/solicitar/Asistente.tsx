"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleCheck, MessageCircle, Search, Send, Home, UtensilsCrossed, Store, Sun, Sunset, Recycle, ChevronDown, X } from "lucide-react";
import { consultarNumero, enviarSolicitud, type ClienteConocido } from "@/lib/acciones/publico";
import { fechaCorta, fechaLarga, nombreDia, relativo } from "@/lib/fechas";
import { cantidad, MSG_CELULAR, normalizarCelular } from "@/lib/formato";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { Boton, BotonEnlace } from "@/components/ui/Boton";
import { Tarjeta } from "@/components/ui/basicos";
import { AreaTexto, CampoFoto, CampoTelefono, Contador, Entrada, OpcionesTarjeta } from "@/components/ui/campos";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { UbicarDireccion } from "@/components/mapa/UbicarDireccion";

interface Mat { id: number; nombre: string; unidad: string; icono: string; color: string; clave: string }

const KG_POR_BOLSA = 5;
const TITULOS = ["¿Quién eres?", "¿Qué vas a entregar?", "¿Dónde?", "¿Cuándo?"];

export function Asistente({ materiales, dias, base, empresa, whatsappEmpresa, ciudad, portada, extras }: { materiales: Mat[]; dias: string[]; base: { lat: number; lng: number }; empresa: string; whatsappEmpresa: string; ciudad: string; portada?: ReactNode; extras?: ReactNode }) {
  // Antes de empezar se ve la portada con un solo botón grande; al empezar, solo el paso actual (nada más que distraiga).
  const [empezado, setEmpezado] = useState(false);
  const [paso, setPaso] = useState(1);
  const [tel, setTel] = useState("");
  const [conocido, setConocido] = useState<ClienteConocido | null | undefined>(undefined);
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<"HOGAR" | "COMIDA" | "NEGOCIO" | null>(null);
  const [cant, setCant] = useState<Record<number, number>>({});
  const [enBolsas, setEnBolsas] = useState<Record<number, boolean>>({});
  const [dir, setDir] = useState({ direccion: "", barrio: "", referencias: "", lat: base.lat, lng: base.lng, ubicado: false });
  const [fecha, setFecha] = useState<string | null>(null);
  const [franja, setFranja] = useState<"MANANA" | "TARDE" | null>(null);
  const [comentarios, setComentarios] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [trampa, setTrampa] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  const elegidos = Object.keys(cant).map(Number);
  const cantidadKg = (id: number) => (enBolsas[id] ? (cant[id] ?? 0) * KG_POR_BOLSA : cant[id] ?? 0);

  const buscarNumero = async () => {
    if (!normalizarCelular(tel)) return setError(MSG_CELULAR);
    setCargando(true);
    setError(null);
    const r = await consultarNumero(tel);
    setCargando(false);
    if (!r.ok) return setError(r.error);
    const c = r.datos ?? null;
    setConocido(c);
    if (c) {
      setNombre(c.nombre);
      setCant(Object.fromEntries(c.materiales.map((m) => [m.materialId, m.cantidad])));
      setDir({ direccion: c.direccion, barrio: c.barrio, referencias: c.referencias, lat: c.lat, lng: c.lng, ubicado: true });
    }
  };

  const avanzar = () => {
    setError(null);
    if (paso === 1) {
      if (conocido === undefined) return buscarNumero();
      if (!conocido && nombre.trim().length < 2) return setError("Escribe tu nombre o el de tu negocio.");
      if (!conocido && !tipo) return setError("Elige si eres un hogar o un negocio.");
    }
    if (paso === 2 && !elegidos.some((id) => (cant[id] ?? 0) > 0)) return setError("Elige al menos un material y súmale una cantidad aproximada.");
    if (paso === 3) {
      if (dir.direccion.trim().length < 3) return setError("Escribe tu dirección. Ejemplo: Carrera 7 # 19-42");
      if (!dir.ubicado) return setError("Ubica tu dirección en el mapa o toca el lugar correcto.");
    }
    if (paso === 4) {
      if (!fecha) return setError("Elige el día.");
      if (!franja) return setError("Elige si prefieres en la mañana o en la tarde.");
      return setConfirmando(true);
    }
    setPaso(paso + 1);
    window.scrollTo({ top: 0 });
  };

  const enviar = async () => {
    setCargando(true);
    setError(null);
    const r = await enviarSolicitud({
      whatsapp: tel, nombre, tipo: tipo ?? "HOGAR", items: elegidos.map((id) => ({ materialId: id, cantidad: cantidadKg(id) })).filter((i) => i.cantidad > 0),
      direccion: dir.direccion, barrio: dir.barrio, referencias: dir.referencias, lat: dir.lat, lng: dir.lng, fecha: fecha!, franja: franja!, comentarios, foto, sitioWeb: trampa,
    }).catch(() => ({ ok: false as const, error: "No pudimos enviar la solicitud. Revisa tu conexión e inténtalo de nuevo." }));
    setCargando(false);
    if (!r.ok) return setError(r.error);
    setCodigo(r.datos!.codigo);
    window.scrollTo({ top: 0 });
  };

  if (!empezado && !codigo) {
    return (
      <>
        {portada}
        <div className="mt-4 flex flex-col gap-3">
          <button type="button" onClick={() => { setEmpezado(true); window.scrollTo({ top: 0 }); }}
            className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-full bg-primario px-6 text-[22px] font-bold text-sobre-primario shadow-[0_8px_20px_rgba(20,60,40,0.3)] active:scale-[0.98]">
            <Recycle className="size-7" aria-hidden /> Pedir recolección
          </button>
          <Link href="/seguimiento" className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-borde bg-superficie text-lg font-semibold text-primario-oscuro">
            <Search className="size-5" aria-hidden /> Ya pedí: ver cómo va
          </Link>
        </div>
        {extras}
      </>
    );
  }

  if (codigo) {
    return (
      <Tarjeta className="flex flex-col items-center gap-3 py-8 text-center text-[17px]">
        <span className="flex size-24 items-center justify-center rounded-full bg-exito-suave"><CircleCheck className="size-16 text-exito" aria-hidden /></span>
        <h1 className="text-[28px] leading-tight font-bold">¡Listo! Recibimos tu solicitud.</h1>
        <p className="text-xl">Tu código: <b className="tracking-wider">{codigo}</b></p>
        <p className="text-texto-2">Te escribiremos por WhatsApp para confirmar el día y la hora.</p>
        <div className="mt-2 flex w-full max-w-sm flex-col gap-2">
          <BotonEnlace href={`/seguimiento/${codigo}`} tamano="xl" ancho className="rounded-full" icono={<Search className="size-5" />}>Ver mi solicitud</BotonEnlace>
          <BotonEnlace href={enlaceWhatsApp(whatsappEmpresa, `Hola, ${empresa}. Acabo de pedir la recolección ${codigo}.`)} externo variante="whatsapp" tamano="xl" ancho className="rounded-full" icono={<MessageCircle className="size-5" />}>Escribir por WhatsApp</BotonEnlace>
        </div>
      </Tarjeta>
    );
  }

  if (confirmando) {
    return (
      <Tarjeta className="flex flex-col gap-4 text-[17px]">
        <h1 className="text-[28px] leading-tight font-bold">¿Todo está bien?</h1>
        <p className="rounded-[16px] bg-primario-suave p-4 text-lg leading-relaxed">
          <b>{nombre}</b>, vamos a pasar el <b>{fechaLarga(fecha!, false)}</b> en la <b>{franja === "MANANA" ? "mañana (8 a 12)" : "tarde (2 a 6)"}</b> a{" "}
          <b>{dir.direccion}{dir.barrio && `, ${dir.barrio}`}</b> a recoger{" "}
          <b>{elegidos.filter((id) => (cant[id] ?? 0) > 0).map((id) => `${enBolsas[id] ? `${cant[id]} ${cant[id] === 1 ? "bolsa" : "bolsas"}` : cantidad(cant[id], mat(id).unidad)} de ${mat(id).nombre.toLowerCase()}`).join(", ")}</b>.
        </p>
        <p className="text-texto-2">Te confirmaremos por WhatsApp al {tel.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3")}.</p>
        {error && <p className="rounded-[14px] bg-peligro-suave p-3 text-lg font-semibold text-peligro-texto" role="alert">{error}</p>}
        <Boton tamano="xl" ancho className="min-h-16 rounded-full text-xl" cargando={cargando} textoCargando="Enviando..." icono={<Send className="size-6" />} onClick={enviar}>Sí, pedir recolección</Boton>
        <Boton variante="secundario" tamano="lg" ancho className="rounded-full" onClick={() => setConfirmando(false)} icono={<ArrowLeft className="size-5" />}>No, cambiar algo</Boton>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta className="text-[17px]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" onClick={() => { if (paso === 1) setEmpezado(false); else { setPaso(paso - 1); setError(null); } window.scrollTo({ top: 0 }); }}
          className="flex min-h-12 items-center gap-1.5 rounded-full bg-fondo px-4 font-semibold">
          {paso === 1 ? <X className="size-5" aria-hidden /> : <ArrowLeft className="size-5" aria-hidden />} {paso === 1 ? "Salir" : "Atrás"}
        </button>
        <span className="text-base font-bold text-texto-2">Paso {paso} de 4</span>
      </div>
      <div className="mb-5 flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => <div key={i} className={`h-2.5 flex-1 rounded-full ${i <= paso ? "bg-primario" : "bg-borde"}`} />)}
      </div>
      <h1 className="mb-4 text-[28px] leading-tight font-bold">{TITULOS[paso - 1]}</h1>
      {/* Campo trampa para robots: oculto para las personas */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Sitio web <input tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} /></label>
      </div>
      <div className="flex flex-col gap-4">
        {paso === 1 && (
          <>
            <CampoTelefono etiqueta="Tu número de WhatsApp" valor={tel} onCambio={(v) => { setTel(v); setConocido(undefined); }} ayuda="Por aquí te confirmamos la recolección." />
            {conocido && <p className="rounded-[12px] bg-primario-suave p-4 text-lg font-semibold text-primario-oscuro">¡Hola de nuevo, {conocido.nombre}! Ya tenemos tus datos.</p>}
            {conocido === null && (
              <>
                <p className="rounded-[12px] bg-fondo p-3">¡Bienvenido! Es tu primera vez. Cuéntanos un poco de ti.</p>
                <Entrada etiqueta="Tu nombre o el de tu negocio" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Familia Gómez o Restaurante La Casona" />
                <OpcionesTarjeta etiqueta="¿Eres...?" columnas={1} valor={tipo} onCambio={(v) => setTipo(v as typeof tipo)} opciones={[
                  { valor: "HOGAR", texto: "Un hogar", icono: <Home className="size-6 text-primario" /> },
                  { valor: "COMIDA", texto: "Restaurante, panadería o negocio de comida", icono: <UtensilsCrossed className="size-6 text-primario" /> },
                  { valor: "NEGOCIO", texto: "Otro negocio o empresa", icono: <Store className="size-6 text-primario" /> },
                ]} />
              </>
            )}
          </>
        )}
        {paso === 2 && (
          <>
            <OpcionesTarjeta multiple columnas={2} valor={elegidos} onCambio={(ids) => {
              const arr = ids as number[];
              setCant(Object.fromEntries(arr.map((id) => [id, cant[id] ?? (mat(id).unidad === "litros" ? 5 : 1)])));
            }} opciones={materiales.map((m) => ({ valor: m.id, texto: m.nombre, icono: <IconoMaterial material={m} /> }))} />
            {elegidos.map((id) => {
              const m = mat(id);
              const litros = m.unidad === "litros";
              return (
                <div key={id} className="flex flex-col gap-2 rounded-[12px] border border-borde p-3">
                  <div className="flex items-center gap-2"><IconoMaterial material={m} tamano="sm" /><b>{m.nombre}</b></div>
                  {!litros && (
                    <OpcionesTarjeta columnas={2} valor={enBolsas[id] ? "bolsas" : "kg"} onCambio={(v) => setEnBolsas((b) => ({ ...b, [id]: v === "bolsas" }))} opciones={[{ valor: "bolsas", texto: "En bolsas" }, { valor: "kg", texto: "En kilos" }]} />
                  )}
                  <Contador grande etiqueta={litros ? "¿Cuántos litros, más o menos?" : enBolsas[id] ? "¿Cuántas bolsas?" : "¿Cuántos kilos, más o menos?"} unidad={litros ? "litros" : enBolsas[id] ? "bolsas" : "kg"} paso={1}
                    valor={cant[id] ?? 0} onCambio={(v) => setCant((c) => ({ ...c, [id]: v }))}
                    ayuda={litros ? "Aprox. 20 litros = 1 garrafa grande · 5 litros = 1 galón" : enBolsas[id] ? `1 bolsa grande ≈ ${KG_POR_BOLSA} kg` : undefined} />
                </div>
              );
            })}
            <p className="rounded-[14px] bg-fondo p-3 text-texto-2">👍 No importa si no sabes la cantidad exacta: nosotros la medimos al recoger.</p>
          </>
        )}
        {paso === 3 && (
          <>
            {conocido && <p className="rounded-[12px] bg-primario-suave p-3">Tu dirección ya está lista. Si cambió, escríbela de nuevo.</p>}
            <Entrada etiqueta="Dirección" value={dir.direccion} onChange={(e) => { const v = e.target.value; setDir((x) => ({ ...x, direccion: v })); }} placeholder="Ej.: Carrera 7 # 19-42" />
            <Entrada etiqueta="Barrio" value={dir.barrio} onChange={(e) => { const v = e.target.value; setDir((x) => ({ ...x, barrio: v })); }} />
            <Entrada etiqueta="Referencias" opcional value={dir.referencias} onChange={(e) => { const v = e.target.value; setDir((x) => ({ ...x, referencias: v })); }} placeholder="Ej.: Portón verde, timbre 2" />
            <UbicarDireccion conGps direccion={`${dir.direccion} ${dir.barrio}`} ciudad={ciudad} lat={dir.lat} lng={dir.lng} onCambio={(lat, lng) => setDir((x) => ({ ...x, lat, lng, ubicado: true }))} />
          </>
        )}
        {paso === 4 && (
          <>
            <OpcionesTarjeta etiqueta="Elige el día" columnas={3} valor={fecha} onCambio={(v) => setFecha(v as string)}
              opciones={dias.map((d) => ({ valor: d, texto: `${nombreDia(d)} ${fechaCorta(d).replace(/ \d{4}$/, "")}`.replace(/^./, (c) => c.toUpperCase()), detalle: relativo(d) }))} />
            <OpcionesTarjeta etiqueta="¿A qué hora?" columnas={3} valor={franja} onCambio={(v) => setFranja(v as typeof franja)} opciones={[
              { valor: "MANANA", texto: "Mañana", detalle: "8 a 12", icono: <Sun className="size-7 shrink-0 text-acento" aria-hidden /> },
              { valor: "TARDE", texto: "Tarde", detalle: "2 a 6", icono: <Sunset className="size-7 shrink-0 text-[#d9772b]" aria-hidden /> },
            ]} />
            <details className="group rounded-[14px] border border-borde" open={!!comentarios || !!foto}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-primario-oscuro">
                <span className="flex-1">Agregar un comentario o foto <span className="font-normal text-texto-2">(si quieres)</span></span>
                <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="flex flex-col gap-4 px-4 pb-4">
                <AreaTexto etiqueta="Comentarios" opcional value={comentarios} onChange={(e) => setComentarios(e.target.value)} placeholder="Ej.: El aceite está en 2 garrafas." />
                <CampoFoto etiqueta="Foto del material" valor={foto} onCambio={setFoto} />
              </div>
            </details>
          </>
        )}
        {error && <p className="rounded-[14px] bg-peligro-suave p-3 text-lg font-semibold text-peligro-texto" role="alert">{error}</p>}
        <Boton tamano="xl" ancho className="mt-1 min-h-16 rounded-full text-xl" cargando={cargando} textoCargando="Un momento..." onClick={avanzar} icono={<ArrowRight className="size-6" />}>{paso === 4 ? "Revisar y pedir" : "Siguiente"}</Boton>
      </div>
    </Tarjeta>
  );
}
