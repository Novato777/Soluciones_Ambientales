// Fechas de negocio en hora de Colombia (America/Bogota, UTC-5 sin horario de verano).
// Las fechas "de calendario" se manejan como texto "AAAA-MM-DD".

export const ZONA = "America/Bogota";
const OFFSET_MS = -5 * 60 * 60 * 1000;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Fecha de calendario (AAAA-MM-DD) en Colombia para un instante. */
export function fechaDe(d: Date): string {
  const b = new Date(d.getTime() + OFFSET_MS);
  return `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`;
}

export function hoy(): string {
  return fechaDe(new Date());
}

function aUTC(f: string): Date {
  const [y, m, d] = f.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function deUTC(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function sumarDias(f: string, n: number): string {
  const d = aUTC(f);
  d.setUTCDate(d.getUTCDate() + n);
  return deUTC(d);
}

export function sumarMeses(f: string, n: number): string {
  const d = aUTC(f);
  d.setUTCMonth(d.getUTCMonth() + n);
  return deUTC(d);
}

/** Días desde "a" hasta "b" (b - a). */
export function diferenciaDias(a: string, b: string): number {
  return Math.round((aUTC(b).getTime() - aUTC(a).getTime()) / 86400000);
}

export function diaSemana(f: string): number {
  return aUTC(f).getUTCDay();
}

export function nombreDia(f: string): string {
  return DIAS[diaSemana(f)];
}

export function inicioMes(f: string): string {
  return f.slice(0, 8) + "01";
}

export function finMes(f: string): string {
  return sumarDias(sumarMeses(inicioMes(f), 1), -1);
}

export function nombreMes(f: string, corto = false): string {
  const m = Number(f.slice(5, 7)) - 1;
  return corto ? MESES_CORTOS[m] : MESES[m];
}

/** "lunes 25 de noviembre de 2026" */
export function fechaLarga(f: string, conAnio = true): string {
  const [y, m, d] = f.split("-").map(Number);
  return `${DIAS[diaSemana(f)]} ${d} de ${MESES[m - 1]}${conAnio ? ` de ${y}` : ""}`;
}

/** "25 nov 2026" */
export function fechaCorta(f: string | null | undefined): string {
  if (!f) return "—";
  const [y, m, d] = f.split("-").map(Number);
  return `${d} ${MESES_CORTOS[m - 1]} ${y}`;
}

/** "9:30 a. m." */
export function hora(d: Date): string {
  return new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ZONA }).format(d);
}

export function horaDeMinutos(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = Math.round(min % 60);
  const sufijo = h < 12 ? "a. m." : "p. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${sufijo}`;
}

export function fechaHora(d: Date): string {
  return `${fechaCorta(fechaDe(d))}, ${hora(d)}`;
}

/** Texto relativo: "hoy", "mañana", "ayer", "en 3 días", "hace 2 días". */
export function relativo(f: string, base = hoy()): string {
  const n = diferenciaDias(base, f);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  return n > 0 ? `en ${n} días` : `hace ${-n} días`;
}

// ---------------- Festivos de Colombia (Ley 51 de 1983, "Ley Emiliani") ----------------

function pascua(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(mes)}-${pad(dia)}`;
}

function alLunes(f: string): string {
  const d = diaSemana(f);
  return d === 1 ? f : sumarDias(f, (8 - d) % 7);
}

const cacheFestivos = new Map<number, Set<string>>();

export function festivosColombia(y: number): Set<string> {
  const c = cacheFestivos.get(y);
  if (c) return c;
  const fijos = ["01-01", "05-01", "07-20", "08-07", "12-08", "12-25"].map((md) => `${y}-${md}`);
  const trasladables = ["01-06", "03-19", "06-29", "08-15", "10-12", "11-01", "11-11"].map((md) => alLunes(`${y}-${md}`));
  const p = pascua(y);
  const religiosos = [
    sumarDias(p, -3), // Jueves Santo
    sumarDias(p, -2), // Viernes Santo
    alLunes(sumarDias(p, 39)), // Ascensión
    alLunes(sumarDias(p, 60)), // Corpus Christi
    alLunes(sumarDias(p, 68)), // Sagrado Corazón
  ];
  const s = new Set([...fijos, ...trasladables, ...religiosos]);
  cacheFestivos.set(y, s);
  return s;
}

export function esFestivo(f: string): boolean {
  return festivosColombia(Number(f.slice(0, 4))).has(f);
}

export interface ReglasDias {
  diasSin: number[]; // 0 = domingo
  usarFestivos: boolean;
}

export function esDiaHabil(f: string, r: ReglasDias): boolean {
  if (r.diasSin.includes(diaSemana(f))) return false;
  if (r.usarFestivos && esFestivo(f)) return false;
  return true;
}

/** Si la fecha no es hábil, la mueve al siguiente día hábil. */
export function siguienteHabil(f: string, r: ReglasDias): string {
  let x = f;
  for (let i = 0; i < 14 && !esDiaHabil(x, r); i++) x = sumarDias(x, 1);
  return x;
}

/** Próximos N días hábiles a partir de mañana. */
export function proximosHabiles(n: number, r: ReglasDias, desde = hoy()): string[] {
  const out: string[] = [];
  let x = sumarDias(desde, 1);
  while (out.length < n) {
    if (esDiaHabil(x, r)) out.push(x);
    x = sumarDias(x, 1);
  }
  return out;
}

export function reglasDesde(diasSinRecoleccion: string, usarFestivos: boolean): ReglasDias {
  return {
    diasSin: diasSinRecoleccion.split(",").filter((s) => s.trim() !== "").map(Number),
    usarFestivos,
  };
}
