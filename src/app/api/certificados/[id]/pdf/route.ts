import { usuarioActual, clientePortal } from "@/lib/sesion";
import { db } from "@/lib/db";
import { datosParaPdf } from "@/lib/certificados-datos";
import { generarPdfCertificado } from "@/lib/pdf/certificado";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [u, portal] = await Promise.all([usuarioActual(), clientePortal()]);
  const cert = await db.certificado.findUnique({ where: { id }, select: { clienteId: true, estado: true } });
  if (!cert) return new Response("No encontramos ese certificado.", { status: 404 });
  // El administrador ve todos; el cliente desde su portal solo los suyos ya emitidos.
  const permitido = u?.rol === "ADMIN" || (portal === cert.clienteId && cert.estado !== "BORRADOR");
  if (!permitido) return new Response("Necesitas iniciar sesión.", { status: 401 });
  const p = await datosParaPdf(id);
  if (!p) return new Response("No encontramos ese certificado.", { status: 404 });
  const pdf = await generarPdfCertificado(p);
  const descargar = new URL(req.url).searchParams.get("descargar") === "1";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${descargar ? "attachment" : "inline"}; filename="certificado-${p.consecutivo ?? "borrador"}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
