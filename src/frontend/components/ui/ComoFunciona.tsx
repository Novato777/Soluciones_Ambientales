"use client";
import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { COMO_FUNCIONA, GLOSARIO } from "@/lib/textos";
import { Modal } from "./Modal";
import { Boton } from "./Boton";

/** Botón "¿Cómo funciona?" con una explicación corta de 3 pasos. */
export function ComoFunciona({ clave }: { clave: string }) {
  const [abierto, setAbierto] = useState(false);
  const a = COMO_FUNCIONA[clave];
  if (!a) return null;
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} aria-label="¿Cómo funciona?" title="¿Cómo funciona?"
        className="flex size-11 items-center justify-center rounded-full bg-superficie text-primario-oscuro shadow-sm hover:bg-primario-suave">
        <CircleHelp className="size-6" aria-hidden />
      </button>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={a.titulo} pie={<Boton onClick={() => setAbierto(false)}>Entendido</Boton>}>
        <ol className="flex flex-col gap-4">
          {a.pasos.map((p, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primario text-sobre-primario font-semibold">{i + 1}</span>
              <span className="pt-1">{p}</span>
            </li>
          ))}
        </ol>
      </Modal>
    </>
  );
}

/** Palabra técnica con ícono (?) que la explica en una frase. */
export function Termino({ palabra, clave, children }: { palabra?: string; clave: string; children?: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const def = GLOSARIO[clave];
  return (
    <span className="relative inline-flex items-center gap-1">
      {children ?? palabra}
      <button
        type="button"
        className="inline-flex size-7 items-center justify-center rounded-full text-texto-2 hover:bg-fondo hover:text-primario"
        aria-label={`¿Qué es ${palabra ?? clave}?`}
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
        onBlur={() => setAbierto(false)}
      >
        <CircleHelp className="size-4" aria-hidden />
      </button>
      {abierto && def && (
        <span role="tooltip" className="absolute top-full left-0 z-50 mt-1 w-64 rounded-[10px] bg-texto px-3 py-2 text-sm font-normal text-white shadow-lg">
          {def}
        </span>
      )}
    </span>
  );
}
