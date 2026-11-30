"use client";
// Avisos tipo "toast" (con botón Deshacer) y confirmaciones con resumen en palabras.
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, CircleAlert, Info } from "lucide-react";
import clsx from "clsx";
import { Modal } from "./Modal";
import { Boton } from "./Boton";

type TonoAviso = "exito" | "error" | "info";

interface Aviso {
  id: number;
  texto: string;
  tono: TonoAviso;
  deshacer?: () => void | Promise<void>;
}

interface Confirmacion {
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar?: string;
  peligro?: boolean;
}

interface Ctx {
  avisar: (texto: string, opciones?: { tono?: TonoAviso; deshacer?: () => void | Promise<void>; duracion?: number }) => void;
  confirmar: (c: Confirmacion) => Promise<boolean>;
}

const Contexto = createContext<Ctx | null>(null);

export function useAvisos(): Ctx {
  const c = useContext(Contexto);
  if (!c) throw new Error("useAvisos fuera de ProveedorAvisos");
  return c;
}

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [conf, setConf] = useState<Confirmacion | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const sec = useRef(0);

  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);

  const avisar = useCallback<Ctx["avisar"]>((texto, o) => {
    const id = ++sec.current;
    setAvisos((a) => [...a.slice(-2), { id, texto, tono: o?.tono ?? "exito", deshacer: o?.deshacer }]);
    setTimeout(() => quitar(id), o?.duracion ?? (o?.deshacer ? 6000 : 4500));
  }, [quitar]);

  const confirmar = useCallback<Ctx["confirmar"]>((c) => {
    setConf(c);
    return new Promise<boolean>((res) => {
      resolver.current = res;
    });
  }, []);

  const responder = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setConf(null);
  };

  return (
    <Contexto.Provider value={{ avisar, confirmar }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[1100] flex flex-col items-center gap-2 px-3 md:bottom-6" aria-live="polite">
        {avisos.map((a) => {
          const Icono = a.tono === "error" ? CircleAlert : a.tono === "info" ? Info : CheckCircle2;
          return (
            <div key={a.id} className={clsx("pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[12px] px-4 py-3 text-white shadow-lg", a.tono === "error" ? "bg-peligro-texto" : "bg-texto")}>
              <Icono className="size-5 shrink-0" aria-hidden />
              <span className="flex-1">{a.texto}</span>
              {a.deshacer && (
                <button
                  type="button"
                  className="min-h-11 rounded-[10px] px-3 font-semibold text-[#9be7bd] underline-offset-2 hover:underline"
                  onClick={async () => {
                    quitar(a.id);
                    await a.deshacer?.();
                  }}
                >
                  Deshacer
                </button>
              )}
            </div>
          );
        })}
      </div>
      <Modal
        abierto={!!conf}
        onCerrar={() => responder(false)}
        titulo={conf?.titulo ?? ""}
        pie={
          <>
            <Boton variante="secundario" onClick={() => responder(false)}>No, volver</Boton>
            <Boton variante={conf?.peligro ? "peligro" : "primario"} onClick={() => responder(true)}>{conf?.textoConfirmar ?? "Sí, confirmo"}</Boton>
          </>
        }
      >
        <div className="text-lg">{conf?.mensaje}</div>
      </Modal>
    </Contexto.Provider>
  );
}
