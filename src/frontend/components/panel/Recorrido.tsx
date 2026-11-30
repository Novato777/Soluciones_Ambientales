"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { TOUR_ADMIN, TOUR_OPERARIO } from "@/lib/textos";
import { marcarTourVisto } from "@/lib/acciones/sesion";
import { Modal } from "../ui/Modal";
import { Boton } from "../ui/Boton";

/** Recorrido de bienvenida (se puede saltar y volver a ver desde Ayuda). */
export function Recorrido({ rol, abiertoInicial = true, onCerrar }: { rol: string; abiertoInicial?: boolean; onCerrar?: () => void }) {
  const pasos = rol === "OPERARIO" ? TOUR_OPERARIO : TOUR_ADMIN;
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [i, setI] = useState(0);
  const cerrar = () => {
    setAbierto(false);
    marcarTourVisto(true);
    onCerrar?.();
  };
  const p = pasos[i];
  return (
    <Modal
      abierto={abierto}
      onCerrar={cerrar}
      titulo={`Bienvenida · ${i + 1} de ${pasos.length}`}
      pie={
        <>
          <Boton variante="fantasma" onClick={cerrar}>Saltar</Boton>
          {i > 0 && <Boton variante="secundario" onClick={() => setI(i - 1)}>Atrás</Boton>}
          {i < pasos.length - 1 ? <Boton onClick={() => setI(i + 1)}>Siguiente</Boton> : <Boton onClick={cerrar}>¡Empezar!</Boton>}
        </>
      }
    >
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primario-suave text-primario"><Sparkles className="size-7" /></span>
        <h3 className="text-xl font-semibold">{p.titulo}</h3>
        <p className="text-lg text-texto-2">{p.texto}</p>
        <div className="flex gap-1.5 pt-2" aria-hidden>
          {pasos.map((_, k) => <span key={k} className={`h-2 w-6 rounded-full ${k <= i ? "bg-primario" : "bg-borde"}`} />)}
        </div>
      </div>
    </Modal>
  );
}
