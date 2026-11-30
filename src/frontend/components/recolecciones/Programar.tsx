"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck } from "lucide-react";
import { programar } from "@/lib/acciones/recolecciones";
import { fechaLarga, relativo } from "@/lib/fechas";
import { Boton, type Tamano, type Variante } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { OpcionesTarjeta, Selector, Entrada } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { abrirWhatsAppGlobal } from "../ui/EnviarWhatsApp";

export interface OpcionesProgramar {
  operarios: { id: number; nombre: string }[];
  vehiculos: { id: number; placa: string; tipo: string; conductorId: number | null }[];
  dias: string[];
}

export function Programar({ recoleccion, opciones, tamano, ancho, texto = "Programar", variante }: {
  recoleccion: { id: number; codigo: string; cliente: string; fechaSolicitada: string | null; franja: string | null; operarioId: number | null; vehiculoId: number | null };
  opciones: OpcionesProgramar;
  tamano?: Tamano;
  ancho?: boolean;
  texto?: string;
  variante?: Variante;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const sugeridaFecha = recoleccion.fechaSolicitada && opciones.dias.includes(recoleccion.fechaSolicitada) ? recoleccion.fechaSolicitada : opciones.dias[0];
  const veh0 = opciones.vehiculos.find((v) => v.id === recoleccion.vehiculoId) ?? opciones.vehiculos[0];
  const [fecha, setFecha] = useState(sugeridaFecha);
  const [otra, setOtra] = useState("");
  const [franja, setFranja] = useState(recoleccion.franja ?? "MANANA");
  const [vehiculoId, setVehiculoId] = useState<number | null>(veh0?.id ?? null);
  const [operarioId, setOperarioId] = useState<number | null>(recoleccion.operarioId ?? veh0?.conductorId ?? opciones.operarios[0]?.id ?? null);
  const { ejecutar, cargando } = useAccion(programar);
  const fechaFinal = fecha === "otra" ? otra : fecha;

  return (
    <>
      <Boton variante={variante} tamano={tamano} ancho={ancho} onClick={() => setAbierto(true)} icono={<CalendarCheck className="size-5" />}>{texto}</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={`Programar ${recoleccion.codigo}`}
        pie={<>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton>
          <Boton cargando={cargando} onClick={async () => {
            const r = await ejecutar({ recoleccionId: recoleccion.id, fecha: fechaFinal, franja, operarioId, vehiculoId });
            if (r?.ok && r.datos) {
              setAbierto(false);
              // Ventana global: al programar, esta tarjeta sale de "Nuevas" y se desmonta.
              abrirWhatsAppGlobal({ ...r.datos.mensaje, titulo: "¿Enviar confirmación por WhatsApp?" });
              router.refresh();
            }
          }}>Programar</Boton>
        </>}>
        <div className="flex flex-col gap-4">
          <p className="text-lg"><b>{recoleccion.cliente}</b>{recoleccion.fechaSolicitada && <> pidió para el {fechaLarga(recoleccion.fechaSolicitada, false)}</>}.</p>
          <OpcionesTarjeta etiqueta="¿Qué día?" columnas={2} valor={fecha} onCambio={(v) => setFecha(v as string)}
            opciones={[...opciones.dias.slice(0, 5).map((d) => ({ valor: d, texto: fechaLarga(d, false).replace(/^./, (c) => c.toUpperCase()), detalle: relativo(d) + (d === recoleccion.fechaSolicitada ? " · la que pidió" : "") })), { valor: "otra", texto: "Otro día" }]} />
          {fecha === "otra" && <Entrada etiqueta="Elige el día" type="date" value={otra} onChange={(e) => setOtra(e.target.value)} />}
          <OpcionesTarjeta etiqueta="Franja" columnas={2} valor={franja} onCambio={(v) => setFranja(v as string)} opciones={[{ valor: "MANANA", texto: "Mañana", detalle: "8 a 12" }, { valor: "TARDE", texto: "Tarde", detalle: "2 a 6" }]} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Selector etiqueta="Vehículo" value={String(vehiculoId ?? "")} vacio="Sin vehículo" onChange={(e) => {
              const id = e.target.value ? Number(e.target.value) : null;
              setVehiculoId(id);
              const c = opciones.vehiculos.find((v) => v.id === id)?.conductorId;
              if (c) setOperarioId(c);
            }} opciones={opciones.vehiculos.map((v) => ({ valor: v.id, texto: `${v.placa} · ${v.tipo}` }))} />
            <Selector etiqueta="Operario" value={String(operarioId ?? "")} vacio="Elige el operario" onChange={(e) => setOperarioId(e.target.value ? Number(e.target.value) : null)} opciones={opciones.operarios.map((o) => ({ valor: o.id, texto: o.nombre }))} />
          </div>
        </div>
      </Modal>
    </>
  );
}
