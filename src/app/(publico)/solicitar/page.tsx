import { Droplets, Factory, Leaf, MessageCircle } from "lucide-react";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { proximosHabiles, reglasDesde } from "@/lib/fechas";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { Asistente } from "./Asistente";

export const metadata = { title: "Pedir recolección" };
export const dynamic = "force-dynamic";

/** Por qué vale la pena: tres ideas cortas, cada una con su ícono. */
const RAZONES = [
  { icono: Droplets, color: "#2a7ab8", titulo: "Cuidas el agua", texto: "1 litro de aceite puede dañar 1.000 litros de agua." },
  { icono: Factory, color: "#d98e04", titulo: "Se vuelve algo útil", texto: "El aceite se convierte en biodiésel o jabón." },
  { icono: Leaf, color: "#1b7a4b", titulo: "Ganas puntos", texto: "Puedes sumar puntos y cambiarlos por premios." },
];

export default async function Solicitar() {
  const [e, materiales] = await Promise.all([obtenerEmpresa(), obtenerMateriales(true)]);
  const dias = proximosHabiles(6, reglasDesde(e.diasSinRecoleccion, e.usarFestivos));

  // Portada: imagen, una pregunta grande y una frase. El botón grande lo pone el asistente justo debajo.
  const portada = (
    <section className="overflow-hidden rounded-[28px] bg-superficie shadow-[0_8px_24px_rgba(20,60,40,0.12)]">
      <picture>
        <source media="(min-width: 640px)" srcSet="/img/reciclaje-armonia-1600.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/reciclaje-armonia-800.webp" alt="Botella de aceite usado y caneca de reciclaje junto a un planeta verde"
          width={800} height={450} fetchPriority="high" className="aspect-[16/9] w-full object-cover object-[70%_center] sm:aspect-[21/9]" />
      </picture>
      <div className="p-5 sm:p-6">
        <h1 className="text-[28px] leading-[1.15] font-bold text-balance sm:text-[34px]">¿Te recogemos el aceite o el reciclaje?</h1>
        <p className="mt-2 text-lg text-texto-2">Pasamos por tu casa o negocio en {e.ciudadBase}. Es fácil y toma menos de un minuto.</p>
      </div>
    </section>
  );

  const extras = (
    <>
      {/* Mensaje sobre el reciclaje */}
      <section className="mt-8" aria-labelledby="por-que">
        <div className="mb-3 rounded-[24px] bg-gradient-to-br from-primario to-primario-oscuro p-5 text-sobre-primario sm:p-6">
          <h2 id="por-que" className="text-[24px] leading-tight font-bold sm:text-[28px]">Lo que tú separas, nosotros lo convertimos en futuro.</h2>
          <p className="mt-2 text-lg opacity-90">Gracias por no botar el aceite por el lavaplatos. 💚</p>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {RAZONES.map((r) => (
            <li key={r.titulo} className="flex items-center gap-4 rounded-[20px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full" style={{ background: `${r.color}1a`, color: r.color }}><r.icono className="size-7" aria-hidden /></span>
              <span>
                <b className="block text-lg leading-tight">{r.titulo}</b>
                <span className="text-texto-2">{r.texto}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ¿Dudas? */}
      <section className="mt-6 flex flex-col items-center gap-3 rounded-[24px] bg-superficie p-5 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <p className="text-xl font-bold">¿Prefieres que te ayudemos?</p>
        <p className="text-lg text-texto-2">Escríbenos y lo hacemos por ti.</p>
        <a href={enlaceWhatsApp(e.whatsapp, `Hola, ${e.nombre}. Quiero pedir una recolección.`)} target="_blank" rel="noopener noreferrer"
          className="flex min-h-16 w-full max-w-sm items-center justify-center gap-2 rounded-full bg-[#1DA851] text-xl font-bold text-white shadow-sm">
          <MessageCircle className="size-7" aria-hidden /> Escribir por WhatsApp
        </a>
      </section>
    </>
  );

  return (
    <Asistente
      materiales={materiales.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, icono: m.icono, color: m.color, clave: m.clave }))}
      dias={dias}
      base={{ lat: e.baseLat, lng: e.baseLng }}
      empresa={e.nombre}
      whatsappEmpresa={e.whatsapp}
      ciudad={e.ciudadBase}
      portada={portada}
      extras={extras}
    />
  );
}
