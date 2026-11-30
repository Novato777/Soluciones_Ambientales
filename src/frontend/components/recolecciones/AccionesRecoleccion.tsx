"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Banknote, MessageCircle, Truck } from "lucide-react";
import { cancelarRecoleccion, marcarEnCamino, pagarAlCliente, mensajeConfirmacion } from "@/lib/acciones/recolecciones";
import { MEDIOS_PAGO } from "@/lib/constantes";
import { dinero } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { AreaTexto, OpcionesTarjeta } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";
import { useEnvioWhatsApp } from "../ui/EnviarWhatsApp";

export function BotonEnCamino({ id, ancho }: { id: number; ancho?: boolean }) {
  const router = useRouter();
  const { ejecutar, cargando } = useAccion(marcarEnCamino);
  return <Boton variante="secundario" ancho={ancho} cargando={cargando} icono={<Truck className="size-5" />} onClick={async () => { if ((await ejecutar(id))?.ok) router.refresh(); }}>En camino</Boton>;
}

export function BotonConfirmacionWA({ id, ancho }: { id: number; ancho?: boolean }) {
  const { ejecutar, cargando } = useAccion(mensajeConfirmacion, { silencioso: true });
  const { abrir, modal } = useEnvioWhatsApp();
  return (
    <>
      <Boton variante="whatsapp" ancho={ancho} cargando={cargando} textoCargando="Preparando..." icono={<MessageCircle className="size-5" />} onClick={async () => { const r = await ejecutar(id); if (r?.ok && r.datos) abrir({ ...r.datos.mensaje, titulo: "Confirmación por WhatsApp" }); }}>Confirmar</Boton>
      {modal}
    </>
  );
}

export function BotonCancelar({ id, codigo, recolectada, resumen }: { id: number; codigo: string; recolectada: boolean; resumen: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { ejecutar, cargando, error } = useAccion(cancelarRecoleccion);
  return (
    <>
      <Boton variante="fantasma" className="text-peligro-texto hover:bg-peligro-suave" icono={<Ban className="size-5" />} onClick={() => setAbierto(true)}>{recolectada ? "Anular recolección" : "Cancelar recolección"}</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={recolectada ? `¿Anular ${codigo}?` : `¿Cancelar ${codigo}?`}
        pie={<>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>No, volver</Boton>
          <Boton variante="peligro" cargando={cargando} onClick={async () => { const r = await ejecutar({ recoleccionId: id, motivo }); if (r?.ok) { setAbierto(false); router.refresh(); } }}>{recolectada ? "Sí, anular" : "Sí, cancelar"}</Boton>
        </>}>
        <div className="flex flex-col gap-3">
          <p className="text-lg">{resumen}</p>
          {recolectada && <p className="rounded-[10px] bg-aviso-suave p-3 text-aviso-texto">Se va a revertir lo que generó: sale el material del inventario, se anula el pago al cliente y se le quitan los puntos que ganó.</p>}
          <AreaTexto etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} error={error && !motivo.trim() ? "Escribe el motivo para poder continuar." : null} />
        </div>
      </Modal>
    </>
  );
}

export function BotonPagarCliente({ id, valor, cliente }: { id: number; valor: number; cliente: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [medio, setMedio] = useState("EFECTIVO");
  const { confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(pagarAlCliente);
  return (
    <>
      <Boton tamano="lg" ancho icono={<Banknote className="size-5" />} onClick={() => setAbierto(true)}>Registrar pago al cliente</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Pagar lo pendiente"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} onClick={async () => {
          if (!(await confirmar({ titulo: "¿Confirmas el pago?", mensaje: `Vas a pagarle ${dinero(valor)} a ${cliente} (${MEDIOS_PAGO[medio].replace("Pagado ", "")}).` }))) return;
          if ((await ejecutar({ recoleccionId: id, medioPago: medio }))?.ok) { setAbierto(false); router.refresh(); }
        }}>Registrar pago</Boton></>}>
        <OpcionesTarjeta etiqueta={`¿Cómo le pagaste los ${dinero(valor)}?`} columnas={2} valor={medio} onCambio={(v) => setMedio(v as string)}
          opciones={Object.entries(MEDIOS_PAGO).filter(([k]) => k !== "PENDIENTE").map(([valor, texto]) => ({ valor, texto: texto.replace("Pagado ", "") }))} />
      </Modal>
    </>
  );
}
