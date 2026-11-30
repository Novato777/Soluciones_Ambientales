import type { MetadataRoute } from "next";
import { obtenerEmpresa } from "@/lib/datos";

// App instalable (PWA): nombre, colores e íconos de la empresa.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const e = await obtenerEmpresa().catch(() => null);
  const nombre = e?.nombre ?? "EcoGestor";
  return {
    name: `${nombre} · Gestión`,
    short_name: nombre.slice(0, 12),
    description: `Recolecciones, rutas y clientes de ${nombre}`,
    id: "/inicio",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f6f2",
    theme_color: e?.colorPrimario ?? "#1B7A4B",
    lang: "es-CO",
    categories: ["business", "productivity"],
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/iconos/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Pedidos", url: "/recolecciones", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
      { name: "Rutas", url: "/mapa", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
      { name: "Navegar", url: "/ruta", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
    ],
  };
}
