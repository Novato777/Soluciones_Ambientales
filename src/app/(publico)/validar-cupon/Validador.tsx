"use client";
import { useState } from "react";
import { BadgeCheck, CircleX, Ticket } from "lucide-react";
import { consultarCupon, marcarCuponUsado } from "@/lib/acciones/puntos";
import { Boton } from "@/components/ui/Boton";
import { Tarjeta } from "@/components/ui/basicos";
import { Entrada } from "@/components/ui/campos";

export function Validador() {
  const [pin, setPin] = useState("");
  const [codigo, setCodigo] = useState("");
  const [res, setRes] = useState<{ id: number; beneficio: string; cliente: string; estado: string; aliado: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [usado, setUsado] = useState<string | null>(null);

  const consultar = async () => {
    setCargando(true);
    setError(null);
    setRes(null);
    setUsado(null);
    const r = await consultarCupon(pin, codigo).catch(() => ({ ok: false as const, error: "Revisa tu conexión e inténtalo de nuevo." }));
    setCargando(false);
    if (!r.ok) setError(r.error);
    else setRes(r.datos!);
  };

  return (
    <div className="flex flex-col gap-4">
      <Tarjeta className="flex flex-col gap-4">
        <Entrada etiqueta="PIN de tu negocio" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} ayuda="Te lo entrega la empresa. En la demo: 1111, 2222 o 3333." />
        <Entrada etiqueta="Código del cupón" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="PV-7KQ2" className="text-xl tracking-widest uppercase" />
        <Boton tamano="xl" ancho cargando={cargando} textoCargando="Consultando..." disabled={!pin || codigo.length < 4} icono={<Ticket className="size-5" />} onClick={consultar}>Validar cupón</Boton>
        {error && <p className="flex items-start gap-2 font-semibold text-peligro-texto" role="alert"><CircleX className="mt-0.5 size-5 shrink-0" /> {error}</p>}
      </Tarjeta>
      {res && (
        <Tarjeta className={`flex flex-col items-center gap-2 text-center ${res.estado === "ACTIVO" && !usado ? "border-2 border-exito" : "border-2 border-peligro"}`}>
          {res.estado === "ACTIVO" && !usado ? <BadgeCheck className="size-14 text-exito" aria-hidden /> : <CircleX className="size-14 text-peligro" aria-hidden />}
          <p className="text-2xl font-bold">{usado ? "Cupón usado" : res.estado === "ACTIVO" ? `Cupón válido: ${res.beneficio}` : res.estado === "USADO" ? "Este cupón ya se usó" : "Este cupón fue anulado"}</p>
          <p className="text-texto-2">Cliente: {res.cliente} · {res.aliado}</p>
          {usado && <p className="font-semibold text-[#14663b]">{usado}</p>}
          {res.estado === "ACTIVO" && !usado && (
            <Boton tamano="xl" ancho cargando={cargando} onClick={async () => {
              setCargando(true);
              const r = await marcarCuponUsado(pin, res.id);
              setCargando(false);
              if (r.ok) setUsado(r.mensaje ?? "Listo.");
              else setError(r.error);
            }}>Marcar como usado</Boton>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
