"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift, KeyRound, LogIn, LogOut, Ticket } from "lucide-react";
import { entrarPortal, pedirCodigoPortal, salirPortal } from "@/lib/acciones/publico";
import { canjearDesdePortal } from "@/lib/acciones/puntos";
import { MSG_CELULAR, normalizarCelular } from "@/lib/formato";
import { Boton } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { Tarjeta } from "@/components/ui/basicos";
import { CampoTelefono, Entrada } from "@/components/ui/campos";

export function IngresoPortal() {
  const router = useRouter();
  const [tel, setTel] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  return (
    <Tarjeta className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Mis puntos</h1>
      <p className="text-texto-2">Mira tus puntos, tu impacto en el planeta, tus certificados y canjea beneficios.</p>
      <CampoTelefono etiqueta="Tu WhatsApp" valor={tel} onCambio={(v) => { setTel(v); setEnviado(false); }} />
      {!enviado ? (
        <Boton tamano="xl" ancho cargando={cargando} icono={<KeyRound className="size-5" />} onClick={async () => {
          if (!normalizarCelular(tel)) return setError(MSG_CELULAR);
          setCargando(true); setError(null);
          const r = await pedirCodigoPortal(tel);
          setCargando(false);
          if (r.ok) setEnviado(true); else setError(r.error);
        }}>Enviarme el código</Boton>
      ) : (
        <>
          <p className="rounded-[10px] bg-primario-suave p-3">Te enviamos un código de 6 números por WhatsApp. <b>En la demostración usa el código 123456</b> (o el que genere el administrador en tu ficha).</p>
          <Entrada etiqueta="Código" inputMode="numeric" autoComplete="one-time-code" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} className="text-center text-2xl tracking-[0.4em]" />
          <Boton tamano="xl" ancho cargando={cargando} disabled={codigo.length !== 6} icono={<LogIn className="size-5" />} onClick={async () => {
            setCargando(true); setError(null);
            const r = await entrarPortal(tel, codigo);
            setCargando(false);
            if (r.ok) router.refresh(); else setError(r.error);
          }}>Entrar</Boton>
        </>
      )}
      {error && <p className="font-semibold text-peligro-texto" role="alert">{error}</p>}
      <p className="text-sm text-texto-2">Para la demo puedes usar el WhatsApp de un cliente de ejemplo, por ejemplo: 311 000 0000 (Restaurante El Fogón).</p>
    </Tarjeta>
  );
}

export function SalirPortal() {
  const router = useRouter();
  return <Boton variante="fantasma" icono={<LogOut className="size-5" />} onClick={async () => { await salirPortal(); router.refresh(); }}>Salir</Boton>;
}

export function CanjearPortal({ beneficio, saldo }: { beneficio: { id: number; nombre: string; puntos: number; aliado: string }; saldo: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cupon, setCupon] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const alcanza = saldo >= beneficio.puntos;
  return (
    <>
      <Boton variante={alcanza ? "primario" : "secundario"} disabled={!alcanza} ancho icono={<Gift className="size-5" />} onClick={() => { setAbierto(true); setCupon(null); setError(null); }}>
        {alcanza ? "Canjear" : `Te faltan ${beneficio.puntos - saldo} puntos`}
      </Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={cupon ? "¡Listo!" : "¿Canjear este beneficio?"}
        pie={cupon ? <Boton onClick={() => { setAbierto(false); router.refresh(); }}>Cerrar</Boton> : <>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>No, volver</Boton>
          <Boton cargando={cargando} onClick={async () => {
            setCargando(true);
            const r = await canjearDesdePortal(beneficio.id);
            setCargando(false);
            if (r.ok && r.datos) setCupon(r.datos.codigo); else if (!r.ok) setError(r.error);
          }}>Sí, canjear</Boton>
        </>}>
        {cupon ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <Ticket className="size-12 text-primario" aria-hidden />
            <p>Muestra este código en {beneficio.aliado}:</p>
            <p className="text-4xl font-bold tracking-widest">{cupon}</p>
            <p className="text-sm text-texto-2">También lo verás en &quot;Mis cupones&quot;.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-lg">Vas a canjear <b>{beneficio.nombre}</b> por <b>{beneficio.puntos} puntos</b>. Te quedarán {saldo - beneficio.puntos} puntos.</p>
            {error && <p className="font-semibold text-peligro-texto" role="alert">{error}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
