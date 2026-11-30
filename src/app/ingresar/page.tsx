import { redirect } from "next/navigation";
import { ShieldCheck, Truck } from "lucide-react";
import { obtenerEmpresa } from "@/lib/datos";
import { usuarioActual } from "@/lib/sesion";
import { entrarDemo } from "@/lib/acciones/sesion";
import { Logo } from "@/components/Logo";
import { FormIngreso } from "./FormIngreso";

export const metadata = { title: "Ingresar" };

export default async function Ingresar() {
  if (await usuarioActual()) redirect("/inicio");
  const e = await obtenerEmpresa();
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-acento-suave px-4 py-1 text-center text-sm font-semibold text-[#6b4a00]">Modo demostración — los datos son de ejemplo</div>
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <Logo url={e.logoUrl} nombre={e.nombre} className="size-20 rounded-[16px]" />
            <h1 className="text-[28px] font-bold">{e.nombre} · Gestión</h1>
            <p className="text-texto-2">Entra para gestionar recolecciones, inventario, ventas y más.</p>
          </div>
          <div className="rounded-[16px] border border-borde bg-superficie p-5 shadow-sm">
            <h2 className="mb-1 text-xl font-semibold">Entrar a la demostración</h2>
            <p className="mb-4 text-texto-2">Toca un botón para entrar sin contraseña.</p>
            <div className="flex flex-col gap-3">
              <form action={entrarDemo.bind(null, "ADMIN")}>
                <button className="flex min-h-16 w-full items-center gap-3 rounded-[12px] bg-primario px-4 text-left text-sobre-primario hover:bg-primario-oscuro">
                  <ShieldCheck className="size-7 shrink-0" aria-hidden />
                  <span>
                    <span className="block text-lg font-semibold">Entrar como Administrador (demo)</span>
                    <span className="block text-sm opacity-90">Ves y haces todo: dinero, ventas, configuración</span>
                  </span>
                </button>
              </form>
              <form action={entrarDemo.bind(null, "OPERARIO")}>
                <button className="flex min-h-16 w-full items-center gap-3 rounded-[12px] bg-acento px-4 text-left text-sobre-acento hover:brightness-95">
                  <Truck className="size-7 shrink-0" aria-hidden />
                  <span>
                    <span className="block text-lg font-semibold">Entrar como Operario (demo)</span>
                    <span className="block text-sm opacity-90">La vista del celular: ruta y recolecciones del día</span>
                  </span>
                </button>
              </form>
            </div>
            <div className="my-5 flex items-center gap-3 text-sm text-texto-2">
              <span className="h-px flex-1 bg-borde" /> o entra con tu correo <span className="h-px flex-1 bg-borde" />
            </div>
            <FormIngreso />
          </div>
          <p className="mt-4 text-center text-sm text-texto-2">¿Eres cliente? <a href="/solicitar" className="font-semibold text-primario-oscuro underline">Pide tu recolección aquí</a></p>
        </div>
      </main>
    </div>
  );
}
