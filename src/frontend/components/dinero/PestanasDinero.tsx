import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { Encabezado, Pestanas } from "../ui/basicos";

export function CabeceraDinero({ activa, titulo = "Dinero", subtitulo, ayuda = "dinero" }: { activa: string; titulo?: string; subtitulo?: string; ayuda?: string }) {
  return (
    <>
      <Encabezado titulo={titulo} subtitulo={subtitulo ?? "Lo que entra, lo que sale y lo que ganas, peso a peso."} ayuda={ayuda} />
      {/* Las dos acciones de todos los días, grandes y con color: verde entra, rojo sale. */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:max-w-md">
        <Link href="/dinero/nuevo?tipo=ENTRADA" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-exito-suave text-lg font-bold text-[#14663b] shadow-sm">
          <ArrowDownCircle className="size-6" aria-hidden /> Entró
        </Link>
        <Link href="/dinero/nuevo?tipo=SALIDA" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-peligro-suave text-lg font-bold text-peligro-texto shadow-sm">
          <ArrowUpCircle className="size-6" aria-hidden /> Salió
        </Link>
      </div>
      <Pestanas activa={activa} items={[
        { clave: "resumen", texto: "Resumen", href: "/dinero" },
        { clave: "movimientos", texto: "Movimientos", href: "/dinero/movimientos" },
        { clave: "cuentas", texto: "Cuentas", href: "/dinero/cuentas" },
        { clave: "precios", texto: "Precios", href: "/dinero/precios" },
        { clave: "reportes", texto: "Contador", href: "/dinero/reportes" },
      ]} />
    </>
  );
}
