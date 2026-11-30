import Link from "next/link";
import { Mail, MapPin, MessageCircle, Recycle, ShieldCheck } from "lucide-react";
import { obtenerEmpresa } from "@/lib/datos";
import { Logo } from "@/components/Logo";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { mostrarCelular } from "@/lib/formato";

export default async function LayoutPublico({ children }: { children: React.ReactNode }) {
  const e = await obtenerEmpresa();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-primario text-sobre-primario">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/solicitar" className="flex items-center gap-2.5">
            <Logo url={e.logoUrl} nombre={e.nombre} className="size-10 rounded-[10px] bg-white/10" />
            <span className="text-lg font-bold">{e.nombre}</span>
          </Link>
          <a href={enlaceWhatsApp(e.whatsapp, `Hola, ${e.nombre}.`)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-3 font-semibold hover:bg-white/25">
            <MessageCircle className="size-5" aria-hidden /> <span className="hidden min-[400px]:inline">Escríbenos</span>
          </a>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
      <footer className="mt-8 bg-primario-oscuro text-white">
        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 px-4 pt-8 pb-6 sm:grid-cols-2">
          {/* Marca y mensaje */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <Logo url={e.logoUrl} nombre={e.nombre} className="size-11 rounded-[12px] bg-white/10" />
              <span className="text-xl font-bold">{e.nombre}</span>
            </div>
            <p className="text-white/80">Recolectamos aceite de cocina usado y material reciclable para que no termine en el agua ni en la basura.</p>
            <p className="flex items-center gap-2 font-semibold text-[#bfe5cf]"><Recycle className="size-5" aria-hidden /> Separar en casa también es cuidar el planeta.</p>
          </div>
          {/* Contacto */}
          <ul className="flex flex-col gap-2.5 text-white/90">
            <li>
              <a href={enlaceWhatsApp(e.whatsapp, `Hola, ${e.nombre}.`)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2.5 hover:underline">
                <MessageCircle className="size-5 shrink-0" aria-hidden /> {mostrarCelular(e.whatsapp)}
              </a>
            </li>
            {e.correo && <li><a href={`mailto:${e.correo}`} className="flex min-h-11 items-center gap-2.5 break-all hover:underline"><Mail className="size-5 shrink-0" aria-hidden /> {e.correo}</a></li>}
            {(e.direccion || e.ciudadBase) && <li className="flex items-start gap-2.5 py-2"><MapPin className="mt-0.5 size-5 shrink-0" aria-hidden /> <span>{[e.direccion, e.ciudadBase].filter(Boolean).join(", ")}</span></li>}
            {e.inscripcionGestor && <li className="flex items-start gap-2.5 py-2 text-sm text-white/75"><ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden /> <span>{e.inscripcionGestor}</span></li>}
          </ul>
        </div>
        <nav aria-label="Enlaces" className="mx-auto flex max-w-3xl flex-wrap gap-2 px-4 pb-6">
          {[["/solicitar", "Pedir recolección"], ["/mis-puntos", "Mis puntos"], ["/aliados", "Negocios responsables"], ["/verificar", "Verificar certificado"]].map(([href, texto]) => (
            <Link key={href} href={href} className="flex min-h-11 items-center rounded-full bg-white/10 px-4 font-semibold hover:bg-white/20">{texto}</Link>
          ))}
        </nav>
        <div className="border-t border-white/15">
          <p className="mx-auto max-w-3xl px-4 py-4 text-center text-sm text-white/70">© {new Date().getFullYear()} {e.nombre}{e.nit ? ` · NIT ${e.nit}` : ""}</p>
        </div>
      </footer>
    </div>
  );
}
