import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NoEncontrado() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <SearchX className="size-14 text-texto-2" aria-hidden />
      <h1 className="text-2xl font-bold">No encontramos esta página</h1>
      <p className="text-texto-2">Puede que el enlace esté mal escrito o que el registro ya no exista.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/inicio" className="flex min-h-11 items-center rounded-[10px] bg-primario px-4 font-semibold text-sobre-primario">Ir al inicio</Link>
        <Link href="/solicitar" className="flex min-h-11 items-center rounded-[10px] border border-borde bg-superficie px-4 font-semibold">Pedir recolección</Link>
      </div>
    </main>
  );
}
