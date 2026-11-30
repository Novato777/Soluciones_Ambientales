// Recorre las pantallas nuevas (V2) en un celular de 360 px y guarda capturas + errores de consola.
// Uso: node scripts/capturas-v2.mjs [http://localhost:3000] [carpeta]
import { chromium } from "playwright-core";
import { existsSync, mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CAPT = process.argv[3] ?? "capturas/v2";
mkdirSync(CAPT, { recursive: true });
const executablePath = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
].find((r) => existsSync(r));

const errores = [];
const navegador = await chromium.launch({ executablePath, headless: true });
const celular = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-CO", timezoneId: "America/Bogota", geolocation: { latitude: 4.8133, longitude: -75.6961 }, permissions: ["geolocation"] };

async function recorrer(rol, pantallas) {
  const ctx = await navegador.newContext(celular);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errores.push(`[${rol}] ${p.url().replace(BASE, "")}: ${e.message.slice(0, 300)}`));
  p.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|openstreetmap|osrm|open-meteo|net::|nominatim/i.test(m.text())) errores.push(`[${rol}] consola ${p.url().replace(BASE, "")}: ${m.text().slice(0, 300)}`);
  });
  await p.goto(`${BASE}/ingresar`);
  await p.getByRole("button", { name: rol === "admin" ? "Entrar como Administrador" : "Entrar como Operario" }).click();
  await p.waitForURL("**/inicio", { timeout: 60000 });
  // Cerrar el recorrido guiado si aparece
  const saltar = p.getByRole("button", { name: /saltar|omitir|cerrar recorrido|ahora no/i }).first();
  if (await saltar.isVisible().catch(() => false)) await saltar.click();
  for (const [nombre, ruta, accion] of pantallas) {
    await p.goto(`${BASE}${ruta}`, { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
    if (accion) await accion(p).catch((e) => errores.push(`[${rol}] acción ${nombre}: ${e.message.slice(0, 200)}`));
    await p.waitForTimeout(1200);
    // ¿Algo se sale de la pantalla a lo ancho?
    const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
    if (ancho > 362) errores.push(`[${rol}] ${ruta}: la página es más ancha que el celular (${ancho}px)`);
    await p.screenshot({ path: `${CAPT}/${rol}-${nombre}.png`, fullPage: nombre !== "navegar" });
    console.log(`✓ ${rol} ${nombre}`);
  }
  await ctx.close();
}

try {
  await recorrer("admin", [
    ["inicio", "/inicio"],
    ["crear", "/inicio", (p) => p.getByRole("button", { name: "Crear" }).click()],
    ["pedidos", "/recolecciones"],
    ["clientes", "/clientes"],
    ["clientes-buscar", "/clientes?q=fog"],
    ["ficha", "/clientes/1"],
    ["ficha-historial", "/clientes/1?tab=historial"],
    ["mapa", "/mapa"],
    ["ruta", "/mapa/ruta"],
    ["ruta-agregar", "/mapa/ruta", (p) => p.getByRole("button", { name: "Cliente" }).first().click()],
    ["ruta-enviada", "/mapa/ruta", async (p) => { await p.getByRole("button", { name: /Enviar ruta a/ }).click(); await p.getByText("Ruta enviada").first().waitFor({ timeout: 20000 }); }],
    ["mas", "/mas"],
    ["dinero", "/dinero"],
    ["inventario", "/inventario"],
  ]);
  await recorrer("operario", [
    ["inicio", "/inicio"],
    ["navegar", "/ruta", (p) => p.waitForTimeout(6000)],
    ["navegar-lista", "/ruta", async (p) => { await p.waitForTimeout(3000); await p.getByRole("button", { name: "Ver todas las paradas" }).click(); }],
    ["mas", "/mas"],
  ]);
} finally {
  await navegador.close();
}
console.log(errores.length ? `\n${errores.length} problemas:\n- ${errores.join("\n- ")}` : "\nSin errores de consola ni desbordes.");
