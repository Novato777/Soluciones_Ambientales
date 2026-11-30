"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Printer } from "lucide-react";
import { anular, mensajeCertificado } from "@/lib/acciones/certificados";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { AreaTexto } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useEnvioWhatsApp } from "../ui/EnviarWhatsApp";

export function AnularCertificado({ id, consecutivo }: { id: number; consecutivo: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { ejecutar, cargando } = useAccion(anular);
  return (
    <>
      <Boton variante="fantasma" icono={<Ban className="size-5" />} onClick={() => setAbierto(true)}>Anular</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={`¿Anular ${consecutivo}?`}
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>No, volver</Boton><Boton variante="peligro" cargando={cargando} disabled={!motivo.trim()} onClick={async () => { if ((await ejecutar(id, motivo))?.ok) { setAbierto(false); router.refresh(); } }}>Sí, anular</Boton></>}>
        <div className="flex flex-col gap-3">
          <p>El certificado no se borra: queda marcado como <b>ANULADO</b> y así aparecerá si alguien lo verifica con el código QR. Después puedes emitir uno nuevo.</p>
          <AreaTexto etiqueta="Motivo (obligatorio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}

export function EnviarCertificadoWA({ id }: { id: number }) {
  const { ejecutar, cargando } = useAccion(mensajeCertificado, { silencioso: true });
  const { abrir, modal } = useEnvioWhatsApp();
  return (
    <>
      <Boton variante="whatsapp" cargando={cargando} textoCargando="Preparando..." onClick={async () => { const r = await ejecutar(id); if (r?.ok && r.datos) abrir({ ...r.datos.mensaje, titulo: "Enviar certificado por WhatsApp" }); }}>Enviar por WhatsApp</Boton>
      {modal}
    </>
  );
}

export function Imprimir({ url }: { url: string }) {
  return (
    <Boton variante="secundario" icono={<Printer className="size-5" />} onClick={() => {
      const w = window.open(url, "_blank");
      w?.addEventListener("load", () => w.print());
    }}>Imprimir</Boton>
  );
}
