import Link from "next/link";
import { Bell, LogOut, Search, UserRound } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { obtenerContexto, obtenerEmpresa } from "@/lib/datos";
import { avisosCampana } from "@/lib/consultas";
import { db } from "@/lib/db";
import { Marca } from "@/components/Logo";
import { MenuInferior, MenuLateral } from "@/components/panel/Navegacion";
import { Recorrido } from "@/components/panel/Recorrido";
import { salir } from "@/lib/acciones/sesion";
import { ROLES } from "@/lib/constantes";
import { AvisoSinConexion } from "@/components/panel/AvisoSinConexion";
import { RegistrarApp } from "@/components/panel/Notificaciones";
import { BarraCarga, CerrarDesplegables } from "@/components/panel/BarraCarga";
import { Suspense } from "react";
import { WhatsAppGlobal } from "@/components/ui/EnviarWhatsApp";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario("panel");
  const [empresa, ctx] = await Promise.all([obtenerEmpresa(), obtenerContexto()]);
  const esAdmin = u.rol === "ADMIN";
  const avisos = esAdmin ? await avisosCampana(ctx) : [];
  const nuevas = esAdmin ? await db.recoleccion.count({ where: { estado: "NUEVA" } }) : 0;

  return (
    <div className="min-h-dvh">
      <header className="no-imprimir sticky top-0 z-[800] border-b border-borde/70 bg-superficie/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-3 md:h-16 md:px-5">
          <Link href="/inicio" className="flex shrink-0 items-center gap-2" aria-label="Ir al inicio">
            <Marca url={empresa.logoUrl} nombre={empresa.nombre} compacta />
          </Link>
          <span className="rounded-full bg-acento-suave px-2 py-0.5 text-xs font-bold text-[#6b4a00]" title="Modo demostración: los datos son de ejemplo">Demo</span>
          {esAdmin && (
            <form action="/buscar" className="ml-auto hidden max-w-md flex-1 md:block" role="search">
              <label className="relative block">
                <span className="sr-only">Buscar</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
                <input name="q" placeholder="Buscar cliente, teléfono o código" className="min-h-11 w-full rounded-full border border-borde bg-fondo pr-3 pl-10" />
              </label>
            </form>
          )}
          <div className="ml-auto flex items-center gap-1">
            {esAdmin && (
              <Link href="/buscar" className="flex size-11 items-center justify-center rounded-full hover:bg-fondo md:hidden" aria-label="Buscar">
                <Search className="size-6" />
              </Link>
            )}
            {esAdmin && (
              <details className="relative" data-desplegable>
                <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full hover:bg-fondo" aria-label={`Avisos (${avisos.length})`}>
                  <Bell className="size-6" />
                  {avisos.length > 0 && <span className="absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-peligro px-1 text-xs font-bold text-white">{avisos.length}</span>}
                </summary>
                <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)] max-h-[75dvh] overflow-y-auto rounded-[18px] border border-borde bg-superficie p-2 shadow-xl md:absolute md:inset-x-auto md:top-auto md:right-0 md:mt-2 md:w-96">
                  <p className="px-2 py-1 text-lg font-bold">Avisos</p>
                  {avisos.length === 0 ? (
                    <p className="px-2 py-3 text-texto-2">Todo en orden. No tienes avisos pendientes.</p>
                  ) : (
                    <ul>
                      {avisos.map((a, i) => (
                        <li key={i}>
                          <Link href={a.href} className="flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 leading-snug hover:bg-fondo active:bg-fondo">
                            <span className={`size-2.5 shrink-0 rounded-full ${a.tono === "peligro" ? "bg-peligro" : a.tono === "aviso" ? "bg-aviso" : "bg-acento"}`} aria-hidden />
                            {a.texto}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            )}
            <details className="relative" data-desplegable>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full px-2 hover:bg-fondo" aria-label="Menú de usuario">
                <span className="flex size-9 items-center justify-center rounded-full bg-primario-suave text-primario"><UserRound className="size-5" /></span>
                <span className="hidden text-left leading-tight lg:block">
                  <span className="block font-semibold">{u.nombre.split(" ")[0]}</span>
                  <span className="block text-sm text-texto-2">{ROLES[u.rol]}</span>
                </span>
              </summary>
              <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)] rounded-[18px] border border-borde bg-superficie p-2 shadow-xl md:absolute md:inset-x-auto md:top-auto md:right-0 md:mt-2 md:w-64">
                <p className="px-2 pt-1 font-semibold">{u.nombre}</p>
                <p className="px-2 pb-2 text-sm text-texto-2">{u.cargo || ROLES[u.rol]}</p>
                <Link href="/ayuda" className="flex min-h-11 items-center rounded-[10px] px-2 hover:bg-fondo">Ayuda y recorrido</Link>
                <form action={salir}>
                  <button className="flex min-h-11 w-full items-center gap-2 rounded-[10px] px-2 text-left font-semibold text-peligro-texto hover:bg-peligro-suave">
                    <LogOut className="size-5" /> Salir
                  </button>
                </form>
              </div>
            </details>
          </div>
        </div>
      </header>
      <div className="flex">
        {esAdmin && (
          <aside className="no-imprimir sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-borde bg-superficie pt-3 md:block">
            <MenuLateral cuentas={{ "/recolecciones": nuevas }} />
          </aside>
        )}
        <main className={`w-full min-w-0 flex-1 px-3 pt-3 pb-32 sm:pt-4 sm:px-5 md:pb-10 lg:px-8 ${esAdmin ? "mx-auto max-w-[1280px]" : "mx-auto max-w-2xl"}`}>
          <AvisoSinConexion />
          {children}
        </main>
      </div>
      <MenuInferior rol={u.rol} cuentas={{ "/recolecciones": nuevas }} />
      {!u.tourVisto && <Recorrido rol={u.rol} />}
      <RegistrarApp />
      <CerrarDesplegables />
      <WhatsAppGlobal />
      <Suspense fallback={null}><BarraCarga /></Suspense>
    </div>
  );
}
