// Prueba de punta a punta del guion de la demo (sección 25), en un celular de 360 px.
// Uso: node scripts/e2e.mjs [http://localhost:3000] [carpeta-capturas]
// Usa el navegador Edge o Chrome ya instalado (playwright-core no descarga navegadores).
import { chromium } from "playwright-core";
import { existsSync, mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CAPT = process.argv[3] ?? "capturas";
mkdirSync(CAPT, { recursive: true });
const rutas = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
];
const executablePath = rutas.find((r) => existsSync(r));

const errores = [];
let pasos = 0;
const paso = (t) => console.log(`\n[${++pasos}] ${t}`);
const ok = (t) => console.log(`   ✓ ${t}`);

const navegador = await chromium.launch({ executablePath, headless: true });
const celular = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-CO", timezoneId: "America/Bogota", geolocation: { latitude: 4.81, longitude: -75.69 }, permissions: ["geolocation"] };

async function nuevaPagina(ctx, nombre) {
  const p = await ctx.newPage();
  p.on("console", (m) => {
    const t = m.text();
    if (m.type() !== "error" || /Failed to load resource|tile\.openstreetmap|ERR_INTERNET|net::|open-meteo|osrm|nominatim/i.test(t)) return;
    // En los avisos de hidratación solo interesan las líneas que muestran la diferencia (+ / -).
    // Las capturas de pantalla de Playwright agregan "caret-color" a los campos: no es un error de la app.
    const diferencias = t.split("\n").filter((l) => /^\s*[+-] /.test(l) && !/A server\/client|Variable input|Date formatting|External changing|Invalid HTML/.test(l));
    if (/hydrat/i.test(t) && diferencias.length && diferencias.every((l) => /caret-color/.test(l))) return;
    const detalle = /hydrat/i.test(t) ? "hidratación: " + t.split("\n").filter((l) => /^\s*[+-] /.test(l)).join(" | ") : t.slice(0, 300);
    errores.push(`[${nombre}] consola en ${p.url().replace(BASE, "")}: ${detalle}`);
  });
  p.on("pageerror", (e) => errores.push(`[${nombre}] error de página en ${p.url().replace(BASE, "")}: ${e.message.slice(0, 300)}`));
  p.on("dialog", (d) => d.accept());
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${CAPT}/${n}.png`, fullPage: true });
const clic = (p, texto, opts = {}) => p.getByRole("button", { name: texto, exact: false, ...opts }).first().click();
const esperarTexto = (p, t, timeout = 20000) => p.getByText(t, { exact: false }).first().waitFor({ timeout });

try {
  // 1. Cliente pide recolección desde el celular
  paso("Un restaurante nuevo pide una recolección desde /solicitar");
  const cli = await navegador.newContext(celular);
  const pc = await nuevaPagina(cli, "cliente");
  const t0 = Date.now();
  await pc.goto(`${BASE}/solicitar`);
  await clic(pc, "Pedir recolección");
  const tel = `3${String(Date.now()).slice(-9)}`;
  await pc.getByLabel("Tu número de WhatsApp").fill(tel);
  await clic(pc, "Siguiente");
  await pc.getByLabel("Tu nombre o el de tu negocio").fill("Restaurante La Prueba");
  await clic(pc, "Restaurante, panadería");
  await clic(pc, "Siguiente");
  await clic(pc, "Aceite de cocina usado");
  await clic(pc, "Sumar 1");
  await clic(pc, "Siguiente");
  await pc.getByLabel("Dirección").fill("Carrera 8 # 20-15");
  await pc.getByLabel("Barrio").fill("Centro");
  await clic(pc, "Usar mi ubicación actual");
  await esperarTexto(pc, "usamos tu ubicación");
  await clic(pc, "Siguiente");
  await pc.locator("fieldset").first().getByRole("button").first().click();
  await clic(pc, /^Mañana/);
  await foto(pc, "01-solicitar-paso4");
  await clic(pc, "Revisar y pedir");
  await clic(pc, "Pedir recolección");
  await esperarTexto(pc, "Recibimos tu solicitud");
  const codigo = (await pc.getByText(/RC-\d+/).first().textContent()).match(/RC-\d+/)[0];
  ok(`Solicitud ${codigo} creada en ${Math.round((Date.now() - t0) / 1000)} s`);
  await foto(pc, "02-solicitar-listo");
  await pc.getByRole("link", { name: /Ver mi solicitud/ }).click();
  await esperarTexto(pc, "Recibida");
  ok("Página de seguimiento con línea de tiempo");

  // 2. Administrador programa la solicitud
  paso("El administrador la ve en la bandeja y la programa");
  const adm = await navegador.newContext(celular);
  const pa = await nuevaPagina(adm, "admin");
  await pa.goto(`${BASE}/ingresar`);
  await clic(pa, "Entrar como Administrador");
  await pa.waitForURL(/inicio/);
  const saltar = pa.getByRole("button", { name: "Saltar" });
  await saltar.waitFor({ timeout: 4000 }).catch(() => {});
  if (await saltar.isVisible().catch(() => false)) await saltar.click();
  await esperarTexto(pa, "recolecciones hechas hoy");
  await foto(pa, "03-inicio-admin");
  ok("Panel Hoy");
  await pa.goto(`${BASE}/recolecciones`);
  const tarjeta = pa.locator("li").filter({ hasText: "Restaurante La Prueba" }).first();
  await tarjeta.getByRole("button", { name: "Programar" }).click();
  await pa.getByRole("dialog").getByRole("button", { name: "Programar" }).click();
  await esperarTexto(pa, "¿Enviar confirmación por WhatsApp?");
  ok("Programada; ofrece confirmación por WhatsApp");
  await foto(pa, "04-confirmacion-wa");
  await pa.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();

  // 3. Ruta del día
  paso("Organiza la mejor ruta de hoy y la asigna");
  await pa.goto(`${BASE}/mapa/ruta`);
  // La ruta se ordena sola: solo hay que enviarla.
  await clic(pa, "Enviar ruta a");
  await esperarTexto(pa, "Ruta enviada");
  ok("Ruta ordenada sola y enviada al conductor");
  await foto(pa, "05-ruta");

  // 4. Operario recolecta
  paso("El operario marca Recolectado desde su celular");
  const op = await navegador.newContext(celular);
  const po = await nuevaPagina(op, "operario");
  await po.goto(`${BASE}/ingresar`);
  await clic(po, "Entrar como Operario");
  await po.waitForURL(/inicio/);
  const saltarO = po.getByRole("button", { name: "Saltar" });
  await saltarO.waitFor({ timeout: 4000 }).catch(() => {});
  if (await saltarO.isVisible().catch(() => false)) await saltarO.click();
  await esperarTexto(po, "Navegar ruta");
  await foto(po, "06-operario-hoy");
  await po.goto(`${BASE}/ruta`);
  await esperarTexto(po, "Parada");
  ok("Navegación en vivo abierta");
  await foto(po, "06b-navegar");
  await po.goto(`${BASE}/inicio`);
  const t1 = Date.now();
  await po.getByRole("link", { name: "Recolectado" }).first().click();
  await po.getByRole("button", { name: "Guardar recolección" }).click();
  await esperarTexto(po, "¡Recolección guardada!");
  ok(`Recolectado en ${Math.round((Date.now() - t1) / 1000)} s`);
  await foto(po, "07-recolectado");
  await po.goto(`${BASE}/gastos`);
  await clic(po, "Peaje");
  await po.getByLabel("Valor").fill("11800");
  await clic(po, "Guardar gasto");
  await esperarTexto(po, "Ya aparece en Dinero");
  ok("Gasto del camino registrado");

  // 5. Comparador y venta
  paso("¿A quién me conviene vender? y registrar la venta");
  await pa.goto(`${BASE}/comercio/comparador`);
  await esperarTexto(pa, "Te conviene");
  await foto(pa, "08-comparador");
  await pa.getByRole("link", { name: "Vender a este comprador" }).first().click();
  await esperarTexto(pa, "Ganancia neta");
  await clic(pa, "Registrar venta");
  await pa.getByRole("dialog").getByRole("button", { name: "Sí, vender" }).click();
  await pa.waitForURL(/comercio\/ventas\/\d+/, { timeout: 30000 });
  ok("Venta registrada");

  // 6. Certificado
  paso("Certificado de disposición final y verificación");
  await pa.goto(`${BASE}/certificados/nuevo`);
  await pa.getByRole("link", { name: /Restaurante El Fog/ }).click();
  await clic(pa, "Siguiente");
  await clic(pa, "Ver vista previa");
  await esperarTexto(pa, "Vista previa");
  await clic(pa, "Emitir certificado");
  await pa.getByRole("dialog").getByRole("button", { name: "Sí, emitir" }).click();
  await esperarTexto(pa, "emitido");
  ok(await pa.getByRole("heading", { name: /CDF-/ }).textContent());
  await pa.getByRole("link", { name: "Ver certificado" }).click();
  const verif = await pa.getByRole("link", { name: "Ver página de verificación" }).getAttribute("href");
  const pv = await nuevaPagina(cli, "verificar");
  await pv.goto(verif);
  await esperarTexto(pv, "AUTÉNTICO");
  ok("La verificación dice AUTÉNTICO");
  await foto(pv, "09-verificar");

  // 7. Dinero
  paso("Dinero del mes");
  await pa.goto(`${BASE}/dinero`);
  await esperarTexto(pa, "GANANCIA");
  await foto(pa, "10-dinero");
  ok("Resumen de dinero");

  // 8. Recordatorios
  paso("Recordatorios: enviar por WhatsApp");
  await pa.goto(`${BASE}/recordatorios`);
  await clic(pa, "Enviar recordatorio por WhatsApp");
  await esperarTexto(pa, "Te recordamos que");
  ok("Mensaje listo con el nombre del cliente");
  await foto(pa, "11-recordatorio");
  await pa.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();

  // 9. Portal y cupón
  paso("Portal del cliente: canjear y validar cupón");
  await pc.goto(`${BASE}/mis-puntos`);
  await pc.getByLabel("Tu WhatsApp").fill("3110000000");
  await clic(pc, "Enviarme el código");
  await pc.getByLabel("Código").fill("123456");
  await clic(pc, "Entrar");
  await esperarTexto(pc, "Tus puntos");
  await foto(pc, "12-portal");
  const canjear = pc.getByRole("button", { name: "Canjear", exact: true }).first();
  await canjear.click();
  await clic(pc, "Sí, canjear");
  await esperarTexto(pc, "Muestra este código");
  const cupon = (await pc.getByText(/PV-[A-Z0-9]{4}/).first().textContent()).match(/PV-[A-Z0-9]{4}/)[0];
  ok(`Cupón ${cupon}`);
  const aliado = (await pc.getByText(/Muestra este código en/).textContent()).replace("Muestra este código en ", "").replace(":", "").trim();
  const pines = { "Panadería La Espiga": "1111", "Café de la Montaña": "2222", "Tienda Natural Verde Vida": "3333" };
  await pc.goto(`${BASE}/validar-cupon`);
  await pc.getByLabel("PIN de tu negocio").fill(pines[aliado] ?? "4444");
  await pc.getByLabel("Código del cupón").fill(cupon);
  await clic(pc, "Validar cupón");
  await esperarTexto(pc, "Cupón válido");
  await clic(pc, "Marcar como usado");
  await esperarTexto(pc, "Cupón marcado como usado");
  ok("El aliado validó el cupón");

  // 10. Colores de marca
  paso("Cambiar el color de la marca en Configuración");
  await pa.goto(`${BASE}/configuracion/identidad`);
  await pa.waitForLoadState("networkidle");
  // Simula la selección en el selector de color (dispara el evento "input" como lo hace el navegador).
  await pa.locator('input[type="color"]').first().evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, "#7a1b6b");
  await clic(pa, "Guardar cambios");
  await esperarTexto(pa, "Los cambios ya se ven");
  await pc.goto(`${BASE}/aliados`);
  const prim = await pc.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primario").trim());
  if (prim.toLowerCase() !== "#7a1b6b") errores.push(`El color no cambió en las páginas públicas (${prim})`);
  else ok("El nuevo color se ve en las páginas públicas");
  await pa.goto(`${BASE}/configuracion/identidad`);
  await clic(pa, "Volver a los colores originales");
  await clic(pa, "Guardar cambios");
  await esperarTexto(pa, "Los cambios ya se ven");

  // 11. Desbordes a 360 px
  paso("Revisión de desbordes horizontales a 360 px");
  const paginas = ["/inicio", "/recolecciones", "/comercio/comparador", "/comercio/vender", "/recolecciones/nueva", "/mapa/ruta", "/certificados/nuevo", "/configuracion/identidad", "/clientes", "/inventario", "/comercio", "/transporte", "/dinero", "/dinero/movimientos", "/dinero/precios", "/certificados", "/recordatorios", "/puntos", "/configuracion", "/mapa", "/mas"];
  for (const r of paginas) {
    await pa.goto(`${BASE}${r}`);
    const ancho = await pa.evaluate(() => document.documentElement.scrollWidth);
    if (ancho > 362) errores.push(`Desborde horizontal en ${r}: ${ancho}px`);
  }
  ok(`${paginas.length} páginas revisadas`);
} catch (e) {
  errores.push(`FALLÓ el paso ${pasos}: ${e.message.split("\n")[0]}`);
  for (const [i, ctx] of navegador.contexts().entries()) for (const [j, p] of ctx.pages().entries()) await p.screenshot({ path: `${CAPT}/error-${i}-${j}.png`, fullPage: true }).catch(() => {});
} finally {
  await navegador.close();
}

console.log("\n==================== RESULTADO ====================");
if (errores.length) {
  console.log(`${errores.length} problema(s):`);
  for (const e of errores) console.log(" - " + e);
  process.exitCode = 1;
} else console.log("Todo el guion funcionó sin errores.");
