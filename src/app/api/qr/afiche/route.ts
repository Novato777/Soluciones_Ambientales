import { obtenerEmpresa, urlBase } from "@/lib/datos";
import { usuarioActual } from "@/lib/sesion";
import { generarAfiche } from "@/lib/pdf/afiche";

export async function GET() {
  if (!(await usuarioActual())) return new Response("Necesitas iniciar sesión.", { status: 401 });
  const e = await obtenerEmpresa();
  const pdf = await generarAfiche({ empresa: e.nombre, url: `${await urlBase()}/solicitar`, whatsapp: e.whatsapp, color: e.colorPrimario, acento: e.colorAcento, logoUrl: e.logoUrl });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="afiche-pedir-recoleccion.pdf"' } });
}
