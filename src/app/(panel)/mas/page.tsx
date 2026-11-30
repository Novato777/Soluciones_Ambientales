import { CircleHelp, LogOut, Receipt, UserRound, Sparkles, Navigation, Users, BellRing } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { salir } from "@/lib/acciones/sesion";
import { ROLES } from "@/lib/constantes";
import { PROXIMAMENTE } from "@/lib/textos";
import { Tarjeta } from "@/components/ui/basicos";
import { MENU_ADMIN } from "@/components/panel/menu";
import { CuadriculaIconos } from "@/components/panel/CuadriculaIconos";
import { ActivarNotificaciones } from "@/components/panel/Notificaciones";

export const metadata = { title: "Más" };

export default async function Mas() {
  const u = await requerirUsuario();
  const esAdmin = u.rol === "ADMIN";
  const nuevas = esAdmin ? await db.recoleccion.count({ where: { estado: "NUEVA" } }) : 0;
  return (
    <>
      <Tarjeta className="mb-5 flex items-center gap-3 border-0 bg-gradient-to-br from-primario to-primario-oscuro text-sobre-primario">
        <span className="flex size-14 items-center justify-center rounded-full bg-white/20"><UserRound className="size-7" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{u.nombre}</p>
          <p className="text-sm opacity-85">{u.cargo || ROLES[u.rol]}</p>
        </div>
        <form action={salir}>
          <button className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/20 px-3 font-semibold" aria-label="Salir">
            <LogOut className="size-5" aria-hidden /> Salir
          </button>
        </form>
      </Tarjeta>

      {esAdmin ? (
        MENU_ADMIN.map((g) => (
          <section key={g.grupo} className="mb-5">
            <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase">{g.grupo}</h2>
            <Tarjeta>
              <CuadriculaIconos items={g.items.map((i) => ({ ...i, cuenta: i.href === "/recolecciones" ? nuevas : undefined }))} />
            </Tarjeta>
          </section>
        ))
      ) : (
        <Tarjeta className="mb-5">
          <CuadriculaIconos items={[
            { href: "/ruta", texto: "Navegar", icono: Navigation, color: "#1b7a4b" },
            { href: "/gastos", texto: "Gastos", icono: Receipt, color: "#d98e04" },
            { href: "/clientes", texto: "Clientes", icono: Users, color: "#2a7ab8" },
            { href: "/ayuda", texto: "Ayuda", icono: CircleHelp, color: "#2f6fdb" },
          ]} />
        </Tarjeta>
      )}

      <section className="mb-5">
        <h2 className="mb-2 flex items-center gap-1.5 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase"><BellRing className="size-4" aria-hidden /> Notificaciones</h2>
        <ActivarNotificaciones />
      </section>

      <details className="rounded-[18px] border border-dashed border-borde bg-superficie p-4">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><Sparkles className="size-5 text-acento" aria-hidden /> Próximamente</summary>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {PROXIMAMENTE.slice(0, esAdmin ? 8 : 2).map((p) => (
            <li key={p.titulo} className="rounded-[12px] bg-fondo p-3">
              <p className="font-semibold">{p.titulo}</p>
              <p className="text-sm text-texto-2">{p.texto}</p>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
