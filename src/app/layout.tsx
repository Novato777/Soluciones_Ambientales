import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { obtenerEmpresa } from "@/lib/datos";
import { variablesMarca } from "@/lib/color";
import { ProveedorAvisos } from "@/components/ui/Avisos";

const fuente = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--fuente-base", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const e = await obtenerEmpresa().catch(() => null);
  const nombre = e?.nombre ?? "EcoGestor";
  return {
    title: { default: `${nombre} · Gestión`, template: `%s · ${nombre}` },
    description: `Sistema de gestión de ${nombre}`,
    applicationName: nombre,
    appleWebApp: { capable: true, title: nombre, statusBarStyle: "default" },
    icons: { apple: "/iconos/apple-180.png" },
    formatDetection: { telephone: false },
  };
}

// La identidad de la empresa (nombre, logo, colores) se lee en cada visita: siempre al día.
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const e = await obtenerEmpresa().catch(() => null);
  const estilo = variablesMarca(e?.colorPrimario ?? "#1B7A4B", e?.colorAcento ?? "#E8A317");
  return (
    <html lang="es-CO" className={fuente.variable}>
      <head>
        <style>{`:root{${estilo}}`}</style>
      </head>
      <body className="min-h-dvh antialiased">
        <ProveedorAvisos>{children}</ProveedorAvisos>
      </body>
    </html>
  );
}
