import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";

/**
 * Fila de lista estilo app: ícono, título, una línea de detalle y a la derecha un valor y/o etiqueta.
 * Todo el renglón se puede tocar.
 */
export function FilaSimple({ href, icono, titulo, detalle, valor, etiqueta, extra }: { href?: string; icono?: ReactNode; titulo: ReactNode; detalle?: ReactNode; valor?: ReactNode; etiqueta?: ReactNode; extra?: ReactNode }) {
  const cuerpo = (
    <>
      {icono}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[16px] leading-tight">{titulo}</b>
        {detalle && <span className="mt-0.5 block truncate text-sm text-texto-2">{detalle}</span>}
      </span>
      {(valor || etiqueta) && (
        <span className="flex shrink-0 flex-col items-end gap-1 text-right">
          {valor && <b className="cifra leading-tight">{valor}</b>}
          {etiqueta}
        </span>
      )}
      {href && <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />}
    </>
  );
  const cls = "flex min-h-16 items-center gap-3 rounded-[18px] bg-superficie px-3 py-2.5 shadow-[0_2px_10px_rgba(20,40,30,0.06)]";
  return (
    <li className="list-none">
      {href ? <Link href={href} className={clsx(cls, "hover:bg-[#fafcf9] active:bg-fondo")}>{cuerpo}</Link> : <div className={cls}>{cuerpo}</div>}
      {extra}
    </li>
  );
}

/** Círculo de color con ícono (para filas). */
export function IconoCirculo({ icono: I, color = "#1b7a4b" }: { icono: LucideIcon; color?: string }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}1a`, color }}>
      <I className="size-5" aria-hidden />
    </span>
  );
}
