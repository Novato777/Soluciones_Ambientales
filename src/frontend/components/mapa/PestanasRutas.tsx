import { Map as MapaIcono, Route, Truck } from "lucide-react";
import { Pestanas } from "@/components/ui/basicos";

/** Pestañas del módulo de rutas: Mapa · Rutas de hoy · Armar ruta. */
export function PestanasRutas({ activa }: { activa: "mapa" | "rutas" | "ruta" }) {
  return (
    <Pestanas llenar activa={activa} items={[
      { clave: "mapa", texto: "Mapa", href: "/mapa", icono: MapaIcono },
      { clave: "rutas", texto: "En ruta", href: "/mapa?vista=rutas", icono: Truck },
      { clave: "ruta", texto: "Armar", href: "/mapa/ruta", icono: Route },
    ]} />
  );
}
