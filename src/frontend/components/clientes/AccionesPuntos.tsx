"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift, KeyRound, Ticket, X } from "lucide-react";
import { canjearDesdePanel, anularCanjePanel } from "@/lib/acciones/puntos";
import { generarCodigoPortal } from "@/lib/acciones/clientes";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { OpcionesTarjeta } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

export function CanjearBeneficio({ clienteId, saldo, beneficios }: { clienteId: number; saldo: number; beneficios: { id: number; nombre: string; puntos: number; aliado: string; disponibles: number }[] }) {
  const [abierto, setAbierto] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [cupon, setCupon] = useState<string | null>(null);
  const router = useRouter();
  const { confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(canjearDesdePanel);
  const b = beneficios.find((x) => x.id === sel);
  return (
    <>
      <Boton onClick={() => { setAbierto(true); setCupon(null); setSel(null); }} icono={<Gift className="size-5" />}>Canjear beneficio</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={cupon ? "¡Canje listo!" : "Canjear beneficio"}
        pie={cupon ? <Boton onClick={() => setAbierto(false)}>Listo</Boton> : <>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton>
          <Boton disabled={!b || b.puntos > saldo} cargando={cargando} onClick={async () => {
            if (!b) return;
            if (!(await confirmar({ titulo: "¿Confirmas el canje?", mensaje: <>Vas a canjear <b>{b.nombre}</b> por <b>{b.puntos} puntos</b>. Al cliente le quedarán {saldo - b.puntos} puntos.</> }))) return;
            const r = await ejecutar(clienteId, b.id);
            if (r?.ok && r.datos) { setCupon(r.datos.codigo); router.refresh(); }
          }}>Canjear</Boton>
        </>}>
        {cupon ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <Ticket className="size-12 text-primario" aria-hidden />
            <p>Código del cupón:</p>
            <p className="text-4xl font-bold tracking-widest">{cupon}</p>
            <p className="text-texto-2">El aliado lo valida en la página &quot;Validar cupón&quot;.</p>
          </div>
        ) : (
          <>
            <p className="mb-3">Saldo disponible: <b>{saldo} puntos</b></p>
            <OpcionesTarjeta columnas={1} valor={sel} onCambio={(v) => setSel(v as number)}
              opciones={beneficios.map((x) => ({ valor: x.id, texto: x.nombre, detalle: `${x.puntos} puntos · ${x.aliado}${x.puntos > saldo ? ` · faltan ${x.puntos - saldo} puntos` : ""}`, desactivado: x.puntos > saldo || x.disponibles <= 0 }))} />
          </>
        )}
      </Modal>
    </>
  );
}

export function AnularCanje({ canjeId, codigo }: { canjeId: number; codigo: string }) {
  const router = useRouter();
  const { confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(anularCanjePanel);
  return (
    <Boton variante="fantasma" cargando={cargando} textoCargando="..." icono={<X className="size-4" />} onClick={async () => {
      if (!(await confirmar({ titulo: "¿Anular el cupón?", mensaje: `Vas a anular el cupón ${codigo}. Los puntos se devuelven al cliente.`, textoConfirmar: "Sí, anular", peligro: true }))) return;
      const r = await ejecutar(canjeId);
      if (r?.ok) router.refresh();
    }}>Anular</Boton>
  );
}

export function CodigoPortal({ clienteId }: { clienteId: number }) {
  const [codigo, setCodigo] = useState<string | null>(null);
  const { ejecutar, cargando } = useAccion(generarCodigoPortal);
  return (
    <div className="flex flex-col gap-2">
      <Boton variante="secundario" cargando={cargando} textoCargando="Generando..." icono={<KeyRound className="size-5" />} onClick={async () => { const r = await ejecutar(clienteId); if (r?.ok && r.datos) setCodigo(r.datos.codigo); }}>
        Código para su portal
      </Boton>
      {codigo && <p className="rounded-[10px] bg-primario-suave p-3">Código de 6 dígitos (vale 30 minutos): <b className="text-xl tracking-widest">{codigo}</b><br /><span className="text-sm text-texto-2">En la versión final se le envía por WhatsApp. En la demo también sirve el código 123456.</span></p>}
    </div>
  );
}
