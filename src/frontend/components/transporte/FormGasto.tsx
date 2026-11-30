"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, CircleCheck, Plus } from "lucide-react";
import { registrarGastoCamino, agregarCostoViaje } from "@/lib/acciones/transporte";
import { TIPOS_GASTO_CAMINO, MEDIOS_PAGO } from "@/lib/constantes";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { Tarjeta } from "../ui/basicos";
import { CampoDinero, CampoFoto, OpcionesTarjeta } from "../ui/campos";
import { useAccion } from "../ui/ganchos";

const TIPOS_OPERARIO = ["COMBUSTIBLE", "PEAJE", "PARQUEADERO", "ALIMENTACION", "OTRO"];
const MEDIOS = Object.entries(MEDIOS_PAGO).filter(([k]) => k !== "PENDIENTE").map(([valor, texto]) => ({ valor, texto: texto.replace("Pagado ", "").replace(/^./, (c) => c.toUpperCase()) }));

/** Gasto del camino del operario (9.3). */
export function FormGastoCamino() {
  const router = useRouter();
  const [tipo, setTipo] = useState<string | null>(null);
  const [valor, setValor] = useState<number | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [medio, setMedio] = useState("EFECTIVO");
  const [listo, setListo] = useState<string | null>(null);
  const { ejecutar, cargando, error } = useAccion(registrarGastoCamino);
  if (listo) {
    return (
      <Tarjeta destacada className="flex flex-col items-center gap-3 py-6 text-center">
        <CircleCheck className="size-12 text-exito" aria-hidden />
        <p className="text-lg font-semibold">{listo}</p>
        <Boton tamano="xl" ancho icono={<Plus className="size-5" />} onClick={() => { setListo(null); setTipo(null); setValor(null); setFoto(null); }}>Registrar otro gasto</Boton>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta className="flex flex-col gap-4">
      <OpcionesTarjeta etiqueta="¿Qué pagaste?" columnas={2} valor={tipo} onCambio={(v) => setTipo(v as string)} opciones={TIPOS_OPERARIO.map((k) => ({ valor: k, texto: TIPOS_GASTO_CAMINO[k].texto }))} />
      <CampoDinero etiqueta="Valor" valor={valor} onCambio={setValor} />
      <OpcionesTarjeta etiqueta="¿Cómo lo pagaste?" columnas={2} valor={medio} onCambio={(v) => setMedio(v as string)} opciones={MEDIOS} />
      <CampoFoto etiqueta="Foto del recibo" valor={foto} onCambio={setFoto} />
      {error && <p className="font-semibold text-peligro-texto" role="alert">{error}</p>}
      <Boton tamano="xl" ancho cargando={cargando} disabled={!tipo || !valor} icono={<Save className="size-5" />} onClick={async () => {
        const r = await ejecutar({ tipo: tipo!, valor: valor!, soporteUrl: foto, medio });
        if (r?.ok) { setListo(r.mensaje ?? "Gasto registrado."); router.refresh(); }
      }}>Guardar gasto</Boton>
    </Tarjeta>
  );
}

export function AgregarCosto({ viajeId }: { viajeId: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState("COMBUSTIBLE");
  const [valor, setValor] = useState<number | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [medio, setMedio] = useState("EFECTIVO");
  const { ejecutar, cargando } = useAccion(agregarCostoViaje);
  return (
    <>
      <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setAbierto(true)}>Agregar costo</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Agregar costo al viaje"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} disabled={!valor} onClick={async () => { if ((await ejecutar({ viajeId, tipo, valor: valor!, soporteUrl: foto, medio }))?.ok) { setAbierto(false); setValor(null); router.refresh(); } }}>Guardar</Boton></>}>
        <div className="flex flex-col gap-4">
          <OpcionesTarjeta columnas={2} valor={tipo} onCambio={(v) => setTipo(v as string)} opciones={Object.entries(TIPOS_GASTO_CAMINO).map(([valor, x]) => ({ valor, texto: x.texto }))} />
          <CampoDinero etiqueta="Valor" valor={valor} onCambio={setValor} />
          <OpcionesTarjeta etiqueta="Se pagó con" columnas={2} valor={medio} onCambio={(v) => setMedio(v as string)} opciones={MEDIOS} />
          <CampoFoto etiqueta="Soporte" valor={foto} onCambio={setFoto} />
        </div>
      </Modal>
    </>
  );
}
