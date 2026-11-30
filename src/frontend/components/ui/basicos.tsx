import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Tono } from "@/lib/constantes";
import { ComoFunciona } from "./ComoFunciona";
import { EtiquetasTabla } from "./EtiquetasTabla";
import { Deslizable } from "./simples";

export function Tarjeta({ children, className, destacada, as: Comp = "section" }: { children: ReactNode; className?: string; destacada?: boolean; as?: "section" | "div" | "article" }) {
  return (
    <Comp className={clsx("rounded-[18px] border border-borde/70 p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:p-5", destacada ? "bg-primario-suave" : "bg-superficie", className)}>
      {children}
    </Comp>
  );
}

const TONOS: Record<Tono, string> = {
  exito: "bg-exito-suave text-[#14663b] border-[#bfe5cf]",
  aviso: "bg-aviso-suave text-aviso-texto border-[#f2d9a2]",
  peligro: "bg-peligro-suave text-peligro-texto border-[#f1c4c4]",
  info: "bg-info-suave text-[#1f4f9e] border-[#c6d7f5]",
  neutro: "bg-fondo text-texto-2 border-borde",
  acento: "bg-acento-suave text-[#7a5200] border-[#f3dca6]",
  primario: "bg-primario-suave text-primario-oscuro border-[#c5e3d1]",
};

export function Chip({ tono = "neutro", children, icono: Icono, className }: { tono?: Tono; children: ReactNode; icono?: LucideIcon; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap", TONOS[tono], className)}>
      {Icono && <Icono className="size-4" aria-hidden />}
      {children}
    </span>
  );
}

export function EstadoVacio({ icono: Icono, titulo, texto, accion }: { icono: LucideIcon; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[12px] border border-dashed border-borde bg-superficie px-6 py-10 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-primario-suave text-primario">
        <Icono className="size-7" aria-hidden />
      </div>
      <h3 className="text-lg font-semibold">{titulo}</h3>
      {texto && <p className="max-w-md text-texto-2">{texto}</p>}
      {accion}
    </div>
  );
}

export interface Miga {
  texto: string;
  href?: string;
}

export function Encabezado({
  titulo, subtitulo, acciones, ayuda, volver, migas,
}: { titulo: string; subtitulo?: ReactNode; acciones?: ReactNode; ayuda?: string; volver?: string; migas?: Miga[] }) {
  return (
    <header className="mb-4 flex flex-col gap-2 sm:mb-5 sm:gap-3">
      {migas && migas.length > 0 && (
        <nav aria-label="Ruta de navegación" className="hidden text-sm text-texto-2 md:block">
          <ol className="flex flex-wrap items-center gap-1">
            {migas.map((m, i) => (
              <li key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-4" aria-hidden />}
                {m.href ? <Link href={m.href} className="hover:text-primario hover:underline">{m.texto}</Link> : <span>{m.texto}</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}
      {volver && (
        <Link href={volver} aria-label="Volver" className="-ml-1 inline-flex size-11 items-center justify-center rounded-full bg-superficie text-primario-oscuro shadow-sm md:hidden">
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-32">
          <h1 className="text-[22px] leading-tight font-bold text-balance sm:text-[28px]">{titulo}</h1>
          {subtitulo && <p className="mt-1 hidden text-base text-texto-2 sm:block">{subtitulo}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {ayuda && <ComoFunciona clave={ayuda} />}
          {acciones}
        </div>
      </div>
    </header>
  );
}

export function Pestanas({ items, activa, llenar }: { items: { clave: string; texto: string; href: string; cuenta?: number; icono?: LucideIcon }[]; activa: string; llenar?: boolean }) {
  // "llenar": pocas pestañas que se reparten todo el ancho (control segmentado), sin deslizar.
  if (llenar) {
    return (
      <nav aria-label="Secciones" className="mb-4 grid gap-1 rounded-full bg-superficie p-1 shadow-[0_2px_10px_rgba(20,40,30,0.06)]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((p) => {
          const a = p.clave === activa;
          return (
            <Link key={p.clave} href={p.href} aria-current={a ? "page" : undefined}
              className={clsx("flex min-h-11 items-center justify-center gap-1 rounded-full px-1.5 text-[15px] font-semibold whitespace-nowrap transition-colors", a ? "bg-primario text-sobre-primario shadow-sm" : "text-texto-2 hover:text-texto")}>
              {p.icono && <p.icono className="size-5 shrink-0" aria-hidden />}
              <span className="truncate">{p.texto}</span>
              {!!p.cuenta && <span className={clsx("rounded-full px-1.5 text-xs", a ? "bg-white/25" : "bg-fondo")}>{p.cuenta}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }
  return (
    <nav aria-label="Secciones" className="-mx-3 mb-4 sm:mx-0">
      <Deslizable className="px-3 pb-1 sm:px-0">
      {items.map((p) => {
        const a = p.clave === activa;
        return (
          <Link
            key={p.clave}
            href={p.href}
            aria-current={a ? "page" : undefined}
            className={clsx(
              "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap transition-colors",
              a ? "bg-primario text-sobre-primario shadow-sm" : "border border-borde bg-superficie text-texto-2 hover:text-texto",
            )}
          >
            {p.icono && <p.icono className="size-5" aria-hidden />}
            {p.texto}
            {p.cuenta !== undefined && <span className={clsx("rounded-full px-2 text-sm", a ? "bg-white/25" : "bg-fondo")}>{p.cuenta}</span>}
          </Link>
        );
      })}
      </Deslizable>
    </nav>
  );
}

export function Dato({ titulo, valor, detalle, icono: Icono, tono, accion }: { titulo: string; valor: ReactNode; detalle?: ReactNode; icono?: LucideIcon; tono?: "primario" | "acento" | "agua" | "peligro"; accion?: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-texto-2">
        {Icono && (
          <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-full",
            tono === "acento" ? "bg-acento-suave text-[#9a6700]" : tono === "agua" ? "bg-agua-suave text-agua" : tono === "peligro" ? "bg-peligro-suave text-peligro" : "bg-primario-suave text-primario")}>
            <Icono className="size-5" aria-hidden />
          </span>
        )}
        <span className="min-w-0 truncate font-semibold">{titulo}</span>
      </div>
      <div className="cifra text-[20px] leading-tight font-bold break-words sm:text-[26px]">{valor}</div>
      {detalle && <div className="text-sm text-texto-2 sm:text-base">{detalle}</div>}
      {accion && <div className="mt-auto pt-1">{accion}</div>}
    </Tarjeta>
  );
}

export function Barra({ valor, max, color, etiqueta }: { valor: number; max: number; color?: string; etiqueta?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (valor / max) * 100)) : 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-fondo" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color ?? "var(--primario)" }} />
    </div>
  );
}

export function Seccion({ titulo, children, accion, className }: { titulo: string; children: ReactNode; accion?: ReactNode; className?: string }) {
  return (
    <section className={clsx("mb-6", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-borde py-2 last:border-0">
      <dt className="text-texto-2">{etiqueta}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}

export function Alerta({ tono = "info", icono: Icono, children, accion }: { tono?: Tono; icono?: LucideIcon; children: ReactNode; accion?: ReactNode }) {
  return (
    <div className={clsx("flex flex-wrap items-center gap-3 rounded-[12px] border p-3", TONOS[tono])} role="status">
      {Icono && <Icono className="size-5 shrink-0" aria-hidden />}
      <div className="min-w-0 flex-1 font-normal">{children}</div>
      {accion}
    </div>
  );
}

export function Tabla({ children }: { children: ReactNode }) {
  return (
    <div className="tabla-adaptable overflow-x-auto rounded-[16px] border border-borde bg-superficie">
      <EtiquetasTabla />
      <table className="w-full sm:min-w-[560px] text-left [&_td]:border-t [&_td]:border-borde [&_td]:px-3 [&_td]:py-2.5 [&_th]:bg-fondo [&_th]:px-3 [&_th]:py-2 [&_th]:text-sm [&_th]:font-semibold [&_th]:text-texto-2">
        {children}
      </table>
    </div>
  );
}
