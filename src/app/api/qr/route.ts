import QRCode from "qrcode";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const texto = (u.searchParams.get("texto") ?? "").slice(0, 500);
  if (!texto) return new Response("Falta el texto del código QR.", { status: 400 });
  const png = await QRCode.toBuffer(texto, { width: 600, margin: 2, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" } });
}
