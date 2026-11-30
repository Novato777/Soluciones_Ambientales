"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarPlus, Check, Loader2, MessageCircle, Send, SkipForward } from "lucide-react";
import { mensajeRecordatorio, crearDesdeRecordatorio } from "@/lib/acciones/recordatorios";
import { registrarEnvio } from "@/lib/acciones/mensajes";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { fechaCorta, fechaDe } from "@/lib/fechas";
import { mostrarCelular } from "@/lib/formato";
import type { Tono } from "@/lib/constantes";
import { Boton } from "../ui/Boton";
import { Chip } from "../ui/basicos";
import { Modal } from "../ui/Modal";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";
import { useEnvioWhatsApp } from "../ui/EnviarWhatsApp";
import { IconoMaterial } from "../ui/MaterialIcono";
import { ListaCorta } from "../ui/simples";

export interface FilaRecordatorio {
  clave: string;
  ids: number[];
  clienteId: number;
  cliente: string;
  tipoCliente: string;
  whatsapp: string;
  materiales: { nombre: string; icono: string; color: string }[];
  proximaFecha: string;
  estado: string;
  enviadoEn: string | null;
  semaforo: { tono: Tono; texto: string; tocaAvisar: boolean };
  programada: { id: number; codigo: string; fecha: string | null } | null;
}

export function ListaRecordatorios({ filas, puedeCrear, lote }: { filas: FilaRecordatorio[]; puedeCrear: boolean; lote: FilaRecordatorio[] }) {
  const router = useRouter();
  const preparar = useAccion(mensajeRecordatorio, { silencioso: true });
  const crear = useAccion(crearDesdeRecordatorio);
  const { abrir, modal } = useEnvioWhatsApp(() => router.refresh());
  const [cargandoClave, setCargandoClave] = useState<string | null>(null);
  const [cola, setCola] = useState<FilaRecordatorio[] | null>(null);

  const enviar = async (f: FilaRecordatorio) => {
    setCargandoClave(f.clave);
    const r = await preparar.ejecutar(f.ids);
    setCargandoClave(null);
    if (r?.ok && r.datos) abrir({ ...r.datos.mensaje, recordatorioIds: f.ids, titulo: `Recordatorio para ${f.cliente}` });
  };

  return (
    <>
      {lote.length > 1 && (
        <Boton tamano="xl" ancho variante="whatsapp" className="mb-4 rounded-full" icono={<Send className="size-6" />} onClick={() => setCola(lote)}>Enviar los {lote.length}, uno por uno</Boton>
      )}
      <ListaCorta mostrar={10} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {filas.map((f) => (
          <li key={f.clave} className="flex items-center gap-2 rounded-[18px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
            <Link href={`/clientes/${f.clienteId}`} className="min-w-0 flex-1">
              <b className="block truncate text-[17px] leading-tight">{f.cliente}</b>
              <span className="mt-1 flex flex-wrap items-center gap-1">
                <Chip tono={f.estado === "ENVIADO" ? "exito" : f.semaforo.tono} icono={f.estado === "ENVIADO" ? Check : undefined}>{f.estado === "ENVIADO" ? `Enviado${f.enviadoEn ? ` ${fechaCorta(fechaDe(new Date(f.enviadoEn)))}` : ""}` : f.semaforo.texto.split("(")[0].trim()}</Chip>
                {f.materiales.map((m) => <span key={m.nombre} title={m.nombre} className="inline-flex"><IconoMaterial material={m} tamano="sm" /><span className="sr-only">{m.nombre}</span></span>)}
              </span>
              {f.programada && <span className="mt-1 block truncate text-sm text-exito">✓ Ya programada{f.programada.fecha ? ` ${fechaCorta(f.programada.fecha)}` : ""}</span>}
            </Link>
            {puedeCrear && !f.programada && (
              <button type="button" onClick={async () => { setCargandoClave(`c${f.clave}`); const r = await crear.ejecutar(f.ids); setCargandoClave(null); if (r?.ok) router.refresh(); }}
                disabled={cargandoClave === `c${f.clave}`} aria-label={`Crear la recolección de ${f.cliente}`} title="Crear la recolección"
                className="flex size-12 shrink-0 items-center justify-center rounded-full border border-borde bg-superficie text-primario-oscuro disabled:opacity-60">
                {cargandoClave === `c${f.clave}` ? <Loader2 className="size-5 animate-spin" /> : <CalendarPlus className="size-6" />}
              </button>
            )}
            <button type="button" onClick={() => enviar(f)} disabled={cargandoClave === f.clave}
              aria-label={`Enviar recordatorio por WhatsApp a ${f.cliente}`} title="Enviar por WhatsApp"
              className={`flex size-12 shrink-0 items-center justify-center rounded-full disabled:opacity-60 ${f.estado === "PENDIENTE" && f.semaforo.tocaAvisar ? "bg-[#1DA851] text-white shadow-sm" : "border border-[#1DA851] bg-superficie text-[#178a43]"}`}>
              {cargandoClave === f.clave ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-6" />}
            </button>
          </li>
        ))}
      </ListaCorta>
      {modal}
      {cola && <ColaEnvio cola={cola} onTerminar={() => { setCola(null); router.refresh(); }} />}
    </>
  );
}

/** Envío en lote: abre los WhatsApp uno por uno ("Siguiente mensaje 3 de 6"). */
function ColaEnvio({ cola, onTerminar }: { cola: FilaRecordatorio[]; onTerminar: () => void }) {
  const { avisar } = useAvisos();
  const [i, setI] = useState(0);
  const [texto, setTexto] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [enviados, setEnviados] = useState(0);
  const [cargando, setCargando] = useState(false);
  const f = cola[i];

  const cargar = async (k: number) => {
    setCargando(true);
    const r = await mensajeRecordatorio(cola[k].ids);
    setCargando(false);
    setTexto(r.ok && r.datos ? r.datos.mensaje.texto : `Hola, ${cola[k].cliente}.`);
    setAbierto(false);
  };
  useEffect(() => {
    cargar(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const siguiente = async (marcar: boolean) => {
    if (marcar && texto) {
      await registrarEnvio({ clienteId: f.clienteId, telefono: f.whatsapp, plantilla: "recordatorio", texto, recordatorioIds: f.ids });
      setEnviados((n) => n + 1);
    }
    if (i + 1 >= cola.length) {
      avisar(`Listo. Se marcaron ${enviados + (marcar ? 1 : 0)} recordatorios como enviados.`);
      onTerminar();
      return;
    }
    setI(i + 1);
    await cargar(i + 1);
  };

  return (
    <Modal abierto onCerrar={onTerminar} titulo={`Mensaje ${i + 1} de ${cola.length}`} ancho="lg"
      pie={!abierto ? (
        <>
          <Boton variante="fantasma" icono={<SkipForward className="size-5" />} onClick={() => siguiente(false)}>Saltar</Boton>
          <Boton variante="whatsapp" disabled={!texto || cargando} icono={<Send className="size-5" />} onClick={() => { window.open(enlaceWhatsApp(f.whatsapp, texto!), "_blank", "noopener"); setAbierto(true); }}>Abrir WhatsApp</Boton>
        </>
      ) : (
        <>
          <Boton variante="secundario" onClick={() => siguiente(false)}>No se envió</Boton>
          <Boton onClick={() => siguiente(true)}>Sí, se envió · Siguiente</Boton>
        </>
      )}>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-fondo" aria-hidden><div className="h-full bg-primario" style={{ width: `${(i / cola.length) * 100}%` }} /></div>
      <p className="mb-2"><b>{f.cliente}</b> · {mostrarCelular(f.whatsapp)}</p>
      {cargando || texto === null ? <p className="text-texto-2">Preparando el mensaje...</p> : abierto ? (
        <p className="text-lg">¿Alcanzaste a enviar el mensaje en WhatsApp?</p>
      ) : (
        <textarea aria-label="Texto del mensaje" className="min-h-36 w-full rounded-[12px] border border-[#c9cfc8] bg-[#E7FFDB] p-3" value={texto} onChange={(e) => setTexto(e.target.value)} />
      )}
    </Modal>
  );
}
