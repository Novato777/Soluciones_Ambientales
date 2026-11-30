"use client";
import { useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { registrarEnvio } from "@/lib/acciones/mensajes";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { mostrarCelular } from "@/lib/formato";
import { Boton, type Tamano } from "./Boton";
import { Modal } from "./Modal";
import { useAvisos } from "./Avisos";

export interface MensajeWA {
  telefono: string;
  texto: string;
  plantilla: string;
  clienteId: number | null;
}

/**
 * Flujo completo: vista previa editable -> abre WhatsApp con el mensaje listo ->
 * al volver pregunta "¿Se envió el mensaje?" y lo deja registrado.
 */
/** `alCerrar`: se llama al cerrar la ventana (por ejemplo, para refrescar la lista solo después). */
export function useEnvioWhatsApp(onEnviado?: () => void, alCerrar?: () => void) {
  const { avisar } = useAvisos();
  const [mensaje, setMensaje] = useState<(MensajeWA & { recordatorioIds?: number[]; titulo?: string }) | null>(null);
  const [texto, setTexto] = useState("");
  const [fase, setFase] = useState<"vista" | "pregunta">("vista");
  const [guardando, setGuardando] = useState(false);

  const abrir = (m: MensajeWA & { recordatorioIds?: number[]; titulo?: string }) => {
    setMensaje(m);
    setTexto(m.texto);
    setFase("vista");
  };

  const cerrar = () => {
    setMensaje(null);
    alCerrar?.();
  };

  const modal = mensaje && (
    <Modal
      abierto
      onCerrar={() => cerrar()}
      titulo={fase === "vista" ? (mensaje.titulo ?? "Mensaje por WhatsApp") : "¿Se envió el mensaje?"}
      pie={
        fase === "vista" ? (
          <>
            <Boton variante="secundario" onClick={() => cerrar()}>Cancelar</Boton>
            <Boton variante="whatsapp" icono={<Send className="size-5" />} onClick={() => {
              window.open(enlaceWhatsApp(mensaje.telefono, texto), "_blank", "noopener");
              setFase("pregunta");
            }}>Abrir WhatsApp</Boton>
          </>
        ) : (
          <>
            <Boton variante="secundario" onClick={() => { cerrar(); avisar("No se marcó como enviado. Puedes intentarlo de nuevo.", { tono: "info" }); }}>No</Boton>
            <Boton cargando={guardando} onClick={async () => {
              setGuardando(true);
              const r = await registrarEnvio({ clienteId: mensaje.clienteId, telefono: mensaje.telefono, plantilla: mensaje.plantilla, texto, recordatorioIds: mensaje.recordatorioIds });
              setGuardando(false);
              if (r.ok) {
                avisar("Listo, quedó marcado como enviado.");
                cerrar();
                onEnviado?.();
              } else avisar(r.error, { tono: "error" });
            }}>Sí, se envió</Boton>
          </>
        )
      }
    >
      {fase === "vista" ? (
        <div className="flex flex-col gap-2">
          <p className="text-texto-2">Para: <b className="text-texto">{mostrarCelular(mensaje.telefono)}</b>. Puedes cambiar el texto antes de enviarlo.</p>
          <textarea aria-label="Texto del mensaje" className="min-h-40 w-full rounded-[12px] border border-[#c9cfc8] bg-[#E7FFDB] p-3" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <p className="text-sm text-texto-2">Se abrirá WhatsApp con el mensaje escrito. Solo toca &quot;Enviar&quot; allá.</p>
        </div>
      ) : (
        <p className="text-lg">Cuando vuelvas de WhatsApp, cuéntanos si alcanzaste a enviarlo. Así no se lo repetimos al cliente.</p>
      )}
    </Modal>
  );

  return { abrir, modal };
}

export function BotonWhatsApp({ mensaje, texto = "Enviar por WhatsApp", tamano, ancho, onEnviado, recordatorioIds, titulo }: { mensaje: MensajeWA; texto?: string; tamano?: Tamano; ancho?: boolean; onEnviado?: () => void; recordatorioIds?: number[]; titulo?: string }) {
  const { abrir, modal } = useEnvioWhatsApp(onEnviado);
  return (
    <>
      <Boton variante="whatsapp" tamano={tamano} ancho={ancho} icono={<MessageCircle className="size-5" />} onClick={() => abrir({ ...mensaje, recordatorioIds, titulo })}>{texto}</Boton>
      {modal}
    </>
  );
}

type MensajeParaAbrir = MensajeWA & { recordatorioIds?: number[]; titulo?: string };

/**
 * Abre la confirmación de WhatsApp en la ventana global del panel.
 * Se usa cuando la tarjeta que la pide puede desaparecer al refrescarse la lista (ej.: al programar, sale de "Nuevas").
 */
export function abrirWhatsAppGlobal(m: MensajeParaAbrir) {
  window.dispatchEvent(new CustomEvent<MensajeParaAbrir>("eg-whatsapp", { detail: m }));
}

/** Va una sola vez en el layout del panel y muestra las confirmaciones pedidas con abrirWhatsAppGlobal. */
export function WhatsAppGlobal() {
  const { abrir, modal } = useEnvioWhatsApp();
  useEffect(() => {
    const f = (e: Event) => abrir((e as CustomEvent<MensajeParaAbrir>).detail);
    window.addEventListener("eg-whatsapp", f);
    return () => window.removeEventListener("eg-whatsapp", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <>{modal}</>;
}
