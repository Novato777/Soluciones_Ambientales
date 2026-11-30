"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { Plus, ClipboardPlus, UserPlus, UserCog, Route, ShoppingCart, ArrowDownCircle, ArrowUpCircle, X } from "lucide-react";
import { MENU_ADMIN, INFERIOR_ADMIN, INFERIOR_OPERARIO, CENTRAL_OPERARIO, type ItemMenu } from "./menu";
import { CuadriculaIconos } from "./CuadriculaIconos";

function activo(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function MenuLateral({ cuentas }: { cuentas: Record<string, number> }) {
  const p = usePathname();
  // Solo se marca el enlace más específico (ej.: "Usuarios" y no también "Ajustes").
  const mejor = MENU_ADMIN.flatMap((g) => g.items).filter((i) => activo(p, i.href)).sort((x, y) => y.href.length - x.href.length)[0]?.href;
  return (
    <nav aria-label="Menú principal" className="flex flex-col gap-3 px-3 pb-4">
      {MENU_ADMIN.map((g) => (
        <div key={g.grupo}>
          <p className="px-3 pb-0.5 text-[11px] font-bold tracking-wider text-texto-2 uppercase">{g.grupo}</p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((i) => {
              const a = i.href === mejor;
              const n = cuentas[i.href];
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={a ? "page" : undefined}
                    className={clsx("flex min-h-10 items-center gap-3 rounded-full px-3 font-semibold", a ? "bg-primario text-sobre-primario" : "text-texto hover:bg-primario-suave")}
                  >
                    <i.icono className="size-5 shrink-0" aria-hidden />
                    <span className="flex-1">{i.texto}</span>
                    {!!n && <span className={clsx("rounded-full px-2 text-sm", a ? "bg-white/25" : "bg-acento text-sobre-acento")}>{n}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export const ACCIONES_RAPIDAS = [
  { href: "/recolecciones/nueva", texto: "Recolección", icono: ClipboardPlus, color: "#1b7a4b" },
  { href: "/clientes/nuevo", texto: "Cliente", icono: UserPlus, color: "#2a7ab8" },
  { href: "/mapa/ruta", texto: "Armar ruta", icono: Route, color: "#d98e04" },
  { href: "/comercio/vender", texto: "Venta", icono: ShoppingCart, color: "#1e9e5a" },
  { href: "/dinero/nuevo?tipo=ENTRADA", texto: "Entró $", icono: ArrowDownCircle, color: "#0f8a6a" },
  { href: "/dinero/nuevo?tipo=SALIDA", texto: "Salió $", icono: ArrowUpCircle, color: "#d64545" },
  { href: "/configuracion/usuarios?nuevo=1", texto: "Conductor", icono: UserCog, color: "#475569" },
];

const claseCentral = "flex size-16 -translate-y-4 items-center justify-center rounded-full bg-primario text-sobre-primario shadow-[0_6px_16px_rgba(20,60,40,0.35)] ring-4 ring-superficie";

function BotonCentral({ rol }: { rol: string }) {
  const [abierto, setAbierto] = useState(false);
  if (rol === "OPERARIO") {
    return (
      <Link href={CENTRAL_OPERARIO.href} className="flex flex-col items-center text-xs font-bold text-primario">
        <span className={claseCentral}><CENTRAL_OPERARIO.icono className="size-7" aria-hidden /></span>
        <span className="-mt-3">{CENTRAL_OPERARIO.texto}</span>
      </Link>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="flex w-full flex-col items-center text-xs font-bold text-primario" aria-haspopup="dialog">
        <span className={claseCentral}><Plus className="size-8" aria-hidden /></span>
        <span className="-mt-3">Crear</span>
      </button>
      {abierto && (
        <div className="fixed inset-0 z-[1000] flex items-end bg-black/40" onClick={(e) => e.target === e.currentTarget && setAbierto(false)}>
          <div role="dialog" aria-modal="true" aria-label="Crear" className="animar-subir w-full rounded-t-[28px] bg-superficie px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)]">
            <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-borde" aria-hidden />
            <div className="mb-3 flex items-center justify-between">
              <p className="text-lg font-bold">¿Qué quieres crear?</p>
              <button type="button" onClick={() => setAbierto(false)} className="flex size-11 items-center justify-center rounded-full bg-fondo" aria-label="Cerrar"><X className="size-6" /></button>
            </div>
            <CuadriculaIconos items={ACCIONES_RAPIDAS} onElegir={() => setAbierto(false)} />
          </div>
        </div>
      )}
    </>
  );
}

export function MenuInferior({ rol, cuentas = {} }: { rol: string; cuentas?: Record<string, number> }) {
  const p = usePathname();
  // La navegación en vivo usa toda la pantalla.
  if (p === "/ruta") return null;
  const items = rol === "OPERARIO" ? INFERIOR_OPERARIO : INFERIOR_ADMIN;
  const celda = (i: ItemMenu) => {
    const a = activo(p, i.href) || (i.href === "/mas" && activo(p, "/ayuda"));
    const n = cuentas[i.href];
    return (
      <li key={i.href}>
        <Link href={i.href} aria-current={a ? "page" : undefined} className={clsx("flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold", a ? "text-primario" : "text-texto-2")}>
          <span className={clsx("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors", a && "bg-primario-suave")}>
            <i.icono className="size-6" strokeWidth={a ? 2.4 : 2} aria-hidden />
            {!!n && <span className="absolute -top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-peligro px-1 text-[11px] font-bold text-white">{n}</span>}
          </span>
          {i.texto}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Menú" className="no-imprimir fixed inset-x-0 bottom-0 z-[900] rounded-t-[22px] border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(20,40,30,0.08)] md:hidden">
      <ul className="grid grid-cols-5 items-end">
        {celda(items[0])}
        {celda(items[1])}
        <li className="flex justify-center"><BotonCentral rol={rol} /></li>
        {celda(items[2])}
        {celda(items[3])}
      </ul>
    </nav>
  );
}
