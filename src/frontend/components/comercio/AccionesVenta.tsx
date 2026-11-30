"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, HandCoins } from "lucide-react";
import { anular, registrarPagoRecibido } from "@/lib/acciones/comercio";
import { dinero } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { AreaTexto, Entrada, OpcionesTarjeta } from "../ui/campos";
import { useAccion } from "../ui/ganchos";

export function PagoRecibido({ ventaId, total, comprador, cuentas, hoy }: { ventaId: number; total: number; comprador: string; cuentas: { id: number; nombre: string }[]; hoy: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cuentaId, setCuentaId] = useState(cuentas.find((c) => /banc/i.test(c.nombre))?.id ?? cuentas[0]?.id);
  const [fecha, setFecha] = useState(hoy);
  const { ejecutar, cargando } = useAccion(registrarPagoRecibido);
  return (
    <>
      <Boton variante="secundario" icono={<HandCoins className="size-5" />} onClick={() => setAbierto(true)}>Registrar pago recibido</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Pago recibido"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} onClick={async () => { if ((await ejecutar({ ventaId, cuentaId: cuentaId!, fecha }))?.ok) { setAbierto(false); router.refresh(); } }}>Guardar pago</Boton></>}>
        <div className="flex flex-col gap-4">
          <p className="text-lg">{comprador} te pagó <b>{dinero(total)}</b>.</p>
          <OpcionesTarjeta etiqueta="¿A qué cuenta entró?" columnas={1} valor={cuentaId ?? null} onCambio={(v) => setCuentaId(v as number)} opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))} />
          <Entrada etiqueta="Fecha del pago" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}

export function AnularVenta({ ventaId, resumen }: { ventaId: number; resumen: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { ejecutar, cargando } = useAccion(anular);
  return (
    <>
      <Boton variante="fantasma" icono={<Ban className="size-5" />} onClick={() => setAbierto(true)}>Anular venta</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="¿Anular la venta?"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>No, volver</Boton><Boton variante="peligro" cargando={cargando} disabled={!motivo.trim()} onClick={async () => { if ((await ejecutar({ ventaId, motivo }))?.ok) { setAbierto(false); router.refresh(); } }}>Sí, anular</Boton></>}>
        <div className="flex flex-col gap-3">
          <p className="text-lg">{resumen}</p>
          <p className="rounded-[10px] bg-aviso-suave p-3 text-aviso-texto">El material vuelve al inventario y se anulan la entrada de dinero y los fletes de esta venta.</p>
          <AreaTexto etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}
