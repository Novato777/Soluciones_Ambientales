"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarClock } from "lucide-react";
import { guardarNoSePudo, reprogramar } from "@/lib/acciones/recolecciones";
import { MOTIVOS_NO_SE_PUDO } from "@/lib/constantes";
import { fechaLarga, relativo } from "@/lib/fechas";
import { Boton, BotonEnlace } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { Entrada, OpcionesTarjeta } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useEnvioWhatsApp } from "../ui/EnviarWhatsApp";

export function FormNoSePudo({ id, dias, franjaActual, siguiente }: { id: number; dias: string[]; franjaActual: string | null; siguiente: string }) {
  const router = useRouter();
  const [motivo, setMotivo] = useState<string | null>(null);
  const [otro, setOtro] = useState("");
  const [guardado, setGuardado] = useState(false);
  const [fecha, setFecha] = useState(dias.find((d) => relativo(d) !== "hoy") ?? dias[0]);
  const [franja, setFranja] = useState(franjaActual ?? "MANANA");
  const guardar = useAccion(guardarNoSePudo);
  const repro = useAccion(reprogramar);
  const { abrir, modal } = useEnvioWhatsApp(() => router.push(siguiente));
  const motivoFinal = motivo === "Otro" ? (otro.trim() ? `Otro: ${otro.trim()}` : "") : motivo ?? "";

  if (!guardado) {
    return (
      <Tarjeta className="flex flex-col gap-4">
        <OpcionesTarjeta etiqueta="¿Por qué no se pudo?" columnas={1} valor={motivo} onCambio={(v) => setMotivo(v as string)} opciones={MOTIVOS_NO_SE_PUDO.map((m) => ({ valor: m, texto: m }))} />
        {motivo === "Otro" && <Entrada etiqueta="Cuéntanos qué pasó" value={otro} onChange={(e) => setOtro(e.target.value)} />}
        <Boton tamano="xl" ancho disabled={!motivoFinal} cargando={guardar.cargando} onClick={async () => { if ((await guardar.ejecutar({ recoleccionId: id, motivo: motivoFinal }))?.ok) { setGuardado(true); router.refresh(); } }}>Guardar</Boton>
      </Tarjeta>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Tarjeta className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarClock className="size-6 text-primario" aria-hidden /> ¿Reprogramamos?</h2>
        <OpcionesTarjeta columnas={2} valor={fecha} onCambio={(v) => setFecha(v as string)} opciones={dias.slice(0, 6).map((d) => ({ valor: d, texto: fechaLarga(d, false).replace(/^./, (c) => c.toUpperCase()), detalle: relativo(d) }))} />
        <OpcionesTarjeta etiqueta="Franja" columnas={2} valor={franja} onCambio={(v) => setFranja(v as string)} opciones={[{ valor: "MANANA", texto: "Mañana" }, { valor: "TARDE", texto: "Tarde" }]} />
        <Boton tamano="xl" ancho cargando={repro.cargando} onClick={async () => { const r = await repro.ejecutar({ recoleccionId: id, fecha, franja }); if (r?.ok && r.datos) abrir({ ...r.datos.mensaje, titulo: "Avisarle al cliente por WhatsApp" }); }}>Reprogramar</Boton>
      </Tarjeta>
      <BotonEnlace href={siguiente} variante="secundario" tamano="xl" ancho icono={<ArrowRight className="size-6" />}>Ahora no, siguiente parada</BotonEnlace>
      {modal}
    </div>
  );
}
