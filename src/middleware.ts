import { NextResponse, type NextRequest } from "next/server";

// Páginas que no necesitan iniciar sesión.
const PUBLICAS = ["/ingresar", "/solicitar", "/seguimiento", "/mis-puntos", "/verificar", "/aliados", "/validar-cupon", "/api/publico", "/api/certificados"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.get("eg_sesion")) {
    const url = req.nextUrl.clone();
    url.pathname = "/ingresar";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|offline.html|.*\\.(?:png|jpg|jpeg|webp|avif|svg|ico|css|js|wav|mp3)$).*)"],
};
