// Genera los recursos de la app instalable: íconos PNG y el sonido propio de las notificaciones.
// Uso: node scripts/generar-recursos.mjs  (los archivos quedan en /public; solo hace falta correrlo si cambia el logo)
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

mkdirSync("public/iconos", { recursive: true });
mkdirSync("public/sonidos", { recursive: true });

const hoja = (escala = 1, dx = 0, dy = 0) => `
  <g transform="translate(${dx} ${dy}) scale(${escala})">
    <path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#fff"/>
    <path d="M14 34c4-6 9-10 16-14" stroke="#1B7A4B" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill="#E8A317"/>
  </g>`;

// Ícono normal (esquinas redondeadas) y "maskable" (fondo completo, dibujo más pequeño para que Android lo recorte en círculo).
const normal = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#1B7A4B"/>${hoja()}</svg>`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#1B7A4B"/>${hoja(0.72, 6.7, 6.7)}</svg>`;
// Insignia de la barra de notificaciones de Android: silueta blanca sobre transparente.
const insignia = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M8 32c0-13 10-22 30-24-1 17-11 28-23 28-3 0-5-.7-7-2" fill="#fff"/></svg>`;

const png = (svg, tam, archivo) => sharp(Buffer.from(svg)).resize(tam, tam).png().toFile(`public/iconos/${archivo}`);
await Promise.all([
  png(normal, 192, "icono-192.png"),
  png(normal, 512, "icono-512.png"),
  png(maskable, 192, "maskable-192.png"),
  png(maskable, 512, "maskable-512.png"),
  png(normal, 180, "apple-180.png"),
  png(insignia, 96, "insignia-96.png"),
]);

// Sonido propio: dos notas brillantes tipo "gota" (aprox. 0,9 s), WAV 16 bits mono.
const tasa = 22050;
const notas = [
  { f: 1318.5, ini: 0, dur: 0.35 }, // Mi
  { f: 1760, ini: 0.16, dur: 0.7 }, // La
  { f: 2637, ini: 0.16, dur: 0.25, vol: 0.18 }, // brillo
];
const total = Math.ceil(tasa * 0.95);
const muestras = new Float32Array(total);
for (const n of notas) {
  const ini = Math.floor(n.ini * tasa);
  const largo = Math.floor(n.dur * tasa);
  for (let i = 0; i < largo && ini + i < total; i++) {
    const t = i / tasa;
    const ataque = Math.min(1, t / 0.008);
    const caida = Math.exp(-t * 6);
    muestras[ini + i] += (n.vol ?? 0.5) * ataque * caida * (Math.sin(2 * Math.PI * n.f * t) + 0.25 * Math.sin(4 * Math.PI * n.f * t));
  }
}
const datos = Buffer.alloc(total * 2);
for (let i = 0; i < total; i++) datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, muestras[i] * 0.8)) * 32767), i * 2);
const cab = Buffer.alloc(44);
cab.write("RIFF", 0);
cab.writeUInt32LE(36 + datos.length, 4);
cab.write("WAVE", 8);
cab.write("fmt ", 12);
cab.writeUInt32LE(16, 16);
cab.writeUInt16LE(1, 20);
cab.writeUInt16LE(1, 22);
cab.writeUInt32LE(tasa, 24);
cab.writeUInt32LE(tasa * 2, 28);
cab.writeUInt16LE(2, 32);
cab.writeUInt16LE(16, 34);
cab.write("data", 36);
cab.writeUInt32LE(datos.length, 40);
writeFileSync("public/sonidos/aviso.wav", Buffer.concat([cab, datos]));

console.log("Listo: íconos en public/iconos y sonido en public/sonidos/aviso.wav");
