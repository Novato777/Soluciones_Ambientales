// Datos de demostración (sección 23). Fechas relativas a "hoy" para que la demo
// siempre se vea actual. Se usan las mismas operaciones del sistema para que
// inventario, dinero, puntos y recordatorios queden coherentes entre sí.
import type { PrismaClient } from "@prisma/client";
import type { Tx } from "../db";
import { hashClave } from "../clave";
import { hoy, sumarDias, diaSemana, esFestivo, siguienteHabil, reglasDesde } from "../fechas";
import { PLANTILLAS_DEFECTO } from "../servicios/plantillas";
import { NIVELES_DEFECTO } from "../servicios/puntos";
import { cargarContexto, disponible } from "../operaciones/base";
import { crearRecoleccion, marcarRecolectada, marcarNoSePudo, programarRecoleccion } from "../operaciones/recolecciones";
import { registrarVenta, registrarPagoVenta } from "../operaciones/ventas";
import { canjearBeneficio } from "../operaciones/puntos";
import { guardarBorrador, emitirCertificado, anularCertificado, type DatosCertificado } from "../operaciones/certificados";

// Generador pseudoaleatorio con semilla: los datos salen iguales cada vez.
function crearAzar(semilla: number) {
  let a = semilla;
  const r = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    r,
    entre: (min: number, max: number) => min + r() * (max - min),
    entero: (min: number, max: number) => Math.floor(min + r() * (max - min + 1)),
    uno: <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)],
  };
}

const momento = (f: string, h: number, m = 0) => new Date(`${f}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00-05:00`);

export const PLANTILLA_CERTIFICADO =
  "{{empresa}}, identificada con NIT {{nit_empresa}}, certifica que recibió de {{razon_social}}, NIT {{nit}}, ubicado en {{direccion}} ({{ciudad}}), la cantidad de {{cantidad}} de {{material}}, el/los día(s) {{fechas}}, y que dicho material fue entregado para {{aprovechamiento}} a {{destino}}, garantizando su adecuada gestión y disposición final.";

export const PIE_CERTIFICADO =
  "Este certificado se expide como constancia de entrega del aceite de cocina usado a un gestor, conforme a la Resolución 0316 de 2018 del Ministerio de Ambiente y Desarrollo Sostenible. Verifique su autenticidad escaneando el código QR.";

export const FUENTES_PRECIOS =
  "• Tus compradores habituales: pregúntales el precio cada semana.\n• La ECA o bodega de reciclaje de tu ciudad.\n• Para el aceite usado: plantas de biodiésel y referencias del precio del aceite de palma (Fedepalma, SIPSA-DANE).\n• Gremios y asociaciones de recicladores de tu región.";

async function limpiar(db: PrismaClient) {
  // Orden pensado para no romper relaciones.
  await db.$transaction([
    db.historial.deleteMany(), db.canje.deleteMany(), db.beneficio.deleteMany(), db.aliado.deleteMany(),
    db.movimientoPuntos.deleteMany(), db.mensajeEnviado.deleteMany(), db.plantillaMensaje.deleteMany(),
    db.recordatorio.deleteMany(), db.certificadoRecoleccion.deleteMany(), db.certificado.deleteMany(),
    db.precioMercado.deleteMany(), db.cierreCaja.deleteMany(), db.movimientoDinero.deleteMany(),
    db.categoriaDinero.deleteMany(), db.cuenta.deleteMany(), db.costoViaje.deleteMany(), db.viaje.deleteMany(),
    db.tarifaFlete.deleteMany(), db.vehiculo.deleteMany(), db.ventaItem.deleteMany(), db.venta.deleteMany(),
    db.precioComprador.deleteMany(), db.comprador.deleteMany(), db.equipo.deleteMany(),
    db.movimientoInventario.deleteMany(), db.ubicacionInventario.deleteMany(), db.recoleccionItem.deleteMany(),
    db.recoleccion.deleteMany(), db.clienteMaterial.deleteMany(), db.cliente.deleteMany(),
    db.frecuenciaDefecto.deleteMany(), db.material.deleteMany(), db.tipoCliente.deleteMany(),
    db.usuario.deleteMany(), db.empresa.deleteMany(),
  ]);
}

interface ClienteSemilla {
  nombre: string;
  tipo: string;
  contacto: string;
  barrio: string;
  direccion: string;
  materiales: [string, number][]; // [clave, cantidad habitual]
  reconocimiento?: string;
  directorio?: boolean;
  doc?: string;
  frecuenciaAceite?: number;
}

const BARRIOS: Record<string, [number, number]> = {
  Centro: [4.8133, -75.6961], Pinares: [4.8045, -75.6822], Álamos: [4.7968, -75.6874], Cuba: [4.7905, -75.7302],
  Boston: [4.8192, -75.6868], "San Nicolás": [4.8079, -75.7009], "Los Alpes": [4.8118, -75.6797], Belmonte: [4.8021, -75.7421],
  "El Jardín": [4.7932, -75.6993], Maraya: [4.8108, -75.7282], Circunvalar: [4.8061, -75.6911], Corales: [4.8241, -75.7198],
  Providencia: [4.8168, -75.7041], Villavicencio: [4.8159, -75.6912], Kennedy: [4.8099, -75.7118], "Pinares de San Martín": [4.8015, -75.6765],
};

const CLIENTES: ClienteSemilla[] = [
  // 12 restaurantes / asaderos / panaderías
  { nombre: "Restaurante El Fogón", tipo: "Restaurante", contacto: "Martha Giraldo", barrio: "Centro", direccion: "Carrera 7 # 19-42", materiales: [["aceite", 25], ["carton", 15]], reconocimiento: "PUNTOS", directorio: true, doc: "900.123.456-1" },
  { nombre: "Panadería La Espiga", tipo: "Panadería/Asadero", contacto: "Jorge Arango", barrio: "Pinares", direccion: "Calle 14 # 15-20", materiales: [["aceite", 18], ["carton", 20]], directorio: true, doc: "900.234.567-2" },
  { nombre: "Asadero Doña Rosa", tipo: "Panadería/Asadero", contacto: "Rosa Henao", barrio: "Cuba", direccion: "Avenida de las Américas # 45-12", materiales: [["aceite", 40]], directorio: true, doc: "900.345.678-3" },
  { nombre: "Restaurante Sabor Paisa", tipo: "Restaurante", contacto: "Andrés Correa", barrio: "Circunvalar", direccion: "Avenida Circunvalar # 8-33", materiales: [["aceite", 35], ["carton", 10]], doc: "900.456.789-4" },
  { nombre: "Asadero El Rancho", tipo: "Panadería/Asadero", contacto: "Diego Marín", barrio: "Belmonte", direccion: "Calle 1 # 30-15", materiales: [["aceite", 45]], directorio: true, doc: "900.567.890-5" },
  { nombre: "Restaurante La Fonda Cafetera", tipo: "Restaurante", contacto: "Luz Dary Ríos", barrio: "Álamos", direccion: "Carrera 14 # 2-80", materiales: [["aceite", 30], ["carton", 12], ["vidrio", 8]], reconocimiento: "PUNTOS", directorio: true, doc: "900.678.901-6" },
  { nombre: "Comidas Rápidas El Paisa", tipo: "Restaurante", contacto: "Felipe Ortiz", barrio: "Boston", direccion: "Calle 24 # 9-11", materiales: [["aceite", 50], ["carton", 10]], doc: "900.789.012-7" },
  { nombre: "Panadería Pan de Yuca", tipo: "Panadería/Asadero", contacto: "Gloria Cardona", barrio: "Kennedy", direccion: "Carrera 23 # 70-05", materiales: [["aceite", 15], ["carton", 25]], doc: "900.890.123-8" },
  { nombre: "Restaurante Mi Tierra", tipo: "Restaurante", contacto: "Hernán López", barrio: "Providencia", direccion: "Calle 12 # 28-40", materiales: [["aceite", 28]], reconocimiento: "PUNTOS", directorio: true, doc: "900.901.234-9" },
  { nombre: "Asadero Pollo Dorado", tipo: "Panadería/Asadero", contacto: "Óscar Valencia", barrio: "Villavicencio", direccion: "Carrera 10 # 16-22", materiales: [["aceite", 55]], doc: "901.012.345-0" },
  { nombre: "Restaurante El Buen Sazón", tipo: "Restaurante", contacto: "Carolina Muñoz", barrio: "San Nicolás", direccion: "Calle 30 # 6-14", materiales: [["aceite", 22], ["carton", 8], ["pet", 5]], doc: "901.123.456-1" },
  { nombre: "Fritanga La Esquina", tipo: "Restaurante", contacto: "Wilson Agudelo", barrio: "Corales", direccion: "Manzana 12 Casa 4", materiales: [["aceite", 32]], doc: "901.234.567-2" },
  // 2 hoteles
  { nombre: "Hotel Mirador", tipo: "Hotel", contacto: "Paula Restrepo", barrio: "Pinares de San Martín", direccion: "Avenida 30 de Agosto # 40-50", materiales: [["aceite", 60], ["carton", 40], ["vidrio", 30], ["pet", 15]], directorio: true, doc: "800.111.222-3" },
  { nombre: "Hotel Cafetal Plaza", tipo: "Hotel", contacto: "Santiago Duque", barrio: "Centro", direccion: "Calle 19 # 5-60", materiales: [["aceite", 45], ["carton", 30], ["vidrio", 20]], doc: "800.222.333-4" },
  // 4 empresas
  { nombre: "Distribuidora Andina de Alimentos", tipo: "Empresa", contacto: "Natalia Gómez", barrio: "Kennedy", direccion: "Zona Industrial La Popa, Bodega 7", materiales: [["carton", 220], ["pet", 40], ["plasticos", 30]], doc: "900.555.666-7" },
  { nombre: "Confecciones Textiles del Eje", tipo: "Empresa", contacto: "Mauricio Salazar", barrio: "Cuba", direccion: "Calle 71 # 25-10", materiales: [["carton", 180], ["plasticos", 25], ["papel", 40]], doc: "900.666.777-8" },
  { nombre: "Oficinas Seguros del Café", tipo: "Empresa", contacto: "Liliana Rendón", barrio: "Circunvalar", direccion: "Avenida Circunvalar # 12-50 Piso 4", materiales: [["papel", 90], ["carton", 30], ["pet", 10]], doc: "900.777.888-9" },
  { nombre: "Ferretería El Tornillo", tipo: "Empresa", contacto: "Rubén Castaño", barrio: "Villavicencio", direccion: "Carrera 9 # 14-38", materiales: [["metales", 70], ["carton", 60]], doc: "900.888.999-0" },
  // 2 conjuntos residenciales
  { nombre: "Conjunto Residencial Los Guaduales", tipo: "Conjunto residencial", contacto: "Administración - Sandra Ruiz", barrio: "Maraya", direccion: "Calle 50 # 18-30", materiales: [["aceite", 25], ["carton", 80], ["pet", 40], ["vidrio", 30], ["papel", 25]], doc: "900.999.111-2" },
  { nombre: "Conjunto Altos de Canaán", tipo: "Conjunto residencial", contacto: "Administración - Pedro Mejía", barrio: "Belmonte", direccion: "Carrera 27 # 85-120", materiales: [["aceite", 20], ["carton", 70], ["pet", 35], ["plasticos", 20]], doc: "901.111.222-3" },
  // 10 hogares
  { nombre: "Familia Ocampo", tipo: "Hogar", contacto: "Beatriz Ocampo", barrio: "Álamos", direccion: "Calle 3 # 12-45", materiales: [["aceite", 3], ["carton", 6]] },
  { nombre: "Familia Bedoya", tipo: "Hogar", contacto: "Julián Bedoya", barrio: "El Jardín", direccion: "Manzana 5 Casa 22", materiales: [["aceite", 4], ["pet", 3]] },
  { nombre: "Familia Loaiza", tipo: "Hogar", contacto: "Marcela Loaiza", barrio: "Pinares", direccion: "Carrera 16 # 11-08", materiales: [["aceite", 2], ["papel", 5]] },
  { nombre: "Familia Zapata", tipo: "Hogar", contacto: "Esteban Zapata", barrio: "Los Alpes", direccion: "Calle 9 # 22-15", materiales: [["aceite", 3], ["carton", 4], ["vidrio", 5]] },
  { nombre: "Familia Quintero", tipo: "Hogar", contacto: "Adriana Quintero", barrio: "Boston", direccion: "Carrera 4 # 26-31", materiales: [["aceite", 5]] },
  { nombre: "Familia Patiño", tipo: "Hogar", contacto: "Camilo Patiño", barrio: "Corales", direccion: "Manzana 18 Casa 9", materiales: [["aceite", 2], ["pet", 4]] },
  { nombre: "Familia Arias", tipo: "Hogar", contacto: "Diana Arias", barrio: "Providencia", direccion: "Calle 14 # 30-02", materiales: [["aceite", 3], ["carton", 5]] },
  { nombre: "Familia Toro", tipo: "Hogar", contacto: "Ricardo Toro", barrio: "San Nicolás", direccion: "Carrera 5 # 31-18", materiales: [["aceite", 4]] },
  { nombre: "Familia Montes", tipo: "Hogar", contacto: "Yolanda Montes", barrio: "Maraya", direccion: "Calle 48 # 17-60 Apto 302", materiales: [["aceite", 2], ["papel", 3], ["pet", 2]] },
  { nombre: "Familia Hurtado", tipo: "Hogar", contacto: "Sergio Hurtado", barrio: "Kennedy", direccion: "Carrera 22 # 68-14", materiales: [["aceite", 3], ["carton", 3]] },
];

export async function sembrarDemo(cliente: PrismaClient): Promise<void> {
  await cliente.$queryRawUnsafe("PRAGMA journal_mode = WAL");
  await limpiar(cliente);
  // Todo en una sola transacción: o carga todo, o no cambia nada.
  await cliente.$transaction((tx) => cargar(tx), { timeout: 600000, maxWait: 20000 });
}

async function cargar(db: Tx): Promise<void> {
  const az = crearAzar(20261125);
  const H = hoy();
  // Contexto (precios vigentes) en caché: se recarga solo cuando cambia un precio.
  let ctxCache: Awaited<ReturnType<typeof cargarContexto>> | null = null;
  const contexto = async () => (ctxCache ??= await cargarContexto(db));

  // ---------- Empresa, usuarios y catálogos ----------
  await db.empresa.create({
    data: {
      id: 1, nombre: "EcoGestor", nit: "900.000.000-0", direccion: "Calle 20 # 8-15, Oficina 302", ciudadBase: "Pereira", baseLat: 4.8133, baseLng: -75.6961,
      whatsapp: "+573000000000", correo: "contacto@ecogestor.demo", representante: "Carlos Ramírez", inscripcionGestor: "Inscripción gestor ACU N.º CARDER-ACU-0000 (ejemplo)",
      responsableCertificados: "Carlos Ramírez", cargoResponsable: "Gerente", plantillaCertificado: PLANTILLA_CERTIFICADO, piePaginaCertificado: PIE_CERTIFICADO,
      nivelesJson: JSON.stringify(NIVELES_DEFECTO), picoPlacaTexto: "Pereira: revisa el pico y placa vigente de tu vehículo en la Secretaría de Movilidad antes de salir.",
      fuentesPreciosTexto: FUENTES_PRECIOS, precioGalon: 16200,
    },
  });
  const clave = hashClave("demo1234");
  const admin = await db.usuario.create({ data: { nombre: "Carlos Ramírez", cargo: "Gerente", correo: "admin@demo.co", clave, rol: "ADMIN", whatsapp: "+573001112233" } });
  const op1 = await db.usuario.create({ data: { nombre: "Jhon Fredy Ospina", cargo: "Recolector y conductor", correo: "operario@demo.co", clave, rol: "OPERARIO", whatsapp: "+573104445566" } });
  const op2 = await db.usuario.create({ data: { nombre: "Luis Ángel Montoya", cargo: "Recolector", correo: "operario2@demo.co", clave, rol: "OPERARIO", whatsapp: "+573157778899" } });
  const yo = { id: admin.id, nombre: admin.nombre };
  const opUser = (u: { id: number; nombre: string }) => ({ id: u.id, nombre: u.nombre });

  const tipos = [
    ["Hogar", false, "PUNTOS"], ["Conjunto residencial", false, "PUNTOS"], ["Restaurante", true, "DINERO"], ["Panadería/Asadero", true, "DINERO"],
    ["Hotel", true, "DINERO"], ["Empresa", true, "NINGUNA"], ["Institución", true, "NINGUNA"], ["Otro", false, "NINGUNA"],
  ] as const;
  const tipoId: Record<string, number> = {};
  for (const [i, [nombre, esNegocio, rec]] of tipos.entries()) {
    tipoId[nombre] = (await db.tipoCliente.create({ data: { nombre, esNegocio, reconocimientoPorDefecto: rec, orden: i } })).id;
  }

  const mats = [
    { clave: "aceite", nombre: "Aceite de cocina usado", icono: "gota", color: "#E8A317", unidad: "litros", factorKgPorLitro: 0.92, precioCompra: 1000, puntosPorUnidad: 1, frecuenciaDias: 15, factorAgua: 1000, factorCO2: 2.5 },
    { clave: "carton", nombre: "Cartón", icono: "caja", color: "#A9744F", unidad: "kg", precioCompra: 150, puntosPorUnidad: 0.2, frecuenciaDias: 7, factorCO2: 0.9, prensable: true },
    { clave: "papel", nombre: "Papel", icono: "papel", color: "#5B8DEF", unidad: "kg", precioCompra: 200, puntosPorUnidad: 0.2, frecuenciaDias: 7, factorCO2: 1.0, prensable: true },
    { clave: "pet", nombre: "Plástico PET", icono: "botella", color: "#2BB3C0", unidad: "kg", precioCompra: 250, puntosPorUnidad: 0.25, frecuenciaDias: 7, factorCO2: 1.5, prensable: true },
    { clave: "plasticos", nombre: "Otros plásticos", icono: "envase", color: "#7A6FF0", unidad: "kg", precioCompra: 150, puntosPorUnidad: 0.2, frecuenciaDias: 7, factorCO2: 1.2, prensable: true },
    { clave: "vidrio", nombre: "Vidrio", icono: "copa", color: "#3FA37C", unidad: "kg", precioCompra: 50, puntosPorUnidad: 0.1, frecuenciaDias: 15, factorCO2: 0.3 },
    { clave: "metales", nombre: "Metales / chatarra", icono: "tuerca", color: "#7D8590", unidad: "kg", precioCompra: 300, puntosPorUnidad: 0.2, frecuenciaDias: 15, factorCO2: 1.8 },
    { clave: "organicos", nombre: "Orgánicos / compostaje", icono: "hoja", color: "#6B8E23", unidad: "kg", precioCompra: 0, puntosPorUnidad: 0.1, frecuenciaDias: 7, factorCO2: 0.5, activo: false, proximamente: true },
  ];
  const matId: Record<string, number> = {};
  for (const [i, m] of mats.entries()) matId[m.clave] = (await db.material.create({ data: { ...m, orden: i } })).id;

  // Frecuencias por tipo de cliente + material (16.6)
  const frec: [string, string, number][] = [
    ["Restaurante", "aceite", 15], ["Panadería/Asadero", "aceite", 15], ["Hotel", "aceite", 15], ["Hogar", "aceite", 30], ["Conjunto residencial", "aceite", 30],
    ["Empresa", "carton", 14], ["Empresa", "papel", 14], ["Hogar", "carton", 30], ["Hogar", "pet", 30], ["Hogar", "papel", 30], ["Hogar", "vidrio", 30],
    ["Conjunto residencial", "carton", 15], ["Conjunto residencial", "pet", 15], ["Hotel", "carton", 15], ["Restaurante", "carton", 15], ["Panadería/Asadero", "carton", 15],
  ];
  for (const [t, m, dias] of frec) await db.frecuenciaDefecto.create({ data: { tipoClienteId: tipoId[t], materialId: matId[m], dias } });

  const bodega = await db.ubicacionInventario.create({ data: { nombre: "Bodega temporal", capacidadKg: 4000 } });
  await db.ubicacionInventario.create({ data: { nombre: "Vehículo 1 (NPR)", capacidadKg: 1500 } });
  await db.ubicacionInventario.create({ data: { nombre: "Casa Carlos", capacidadKg: 600 } });
  await db.equipo.create({ data: { nombre: "Prensa", estado: "DANADO", notas: "Se dañó el pistón hidráulico. Cotizando la reparación." } });
  await db.equipo.create({ data: { nombre: "Báscula de piso 300 kg", estado: "FUNCIONANDO", notas: "Calibrada en septiembre." } });

  const cuentas = {
    caja: (await db.cuenta.create({ data: { nombre: "Caja (efectivo)", tipo: "EFECTIVO", saldoInicial: 900000 } })).id,
    nequi: (await db.cuenta.create({ data: { nombre: "Nequi", tipo: "BILLETERA", saldoInicial: 350000 } })).id,
    banco: (await db.cuenta.create({ data: { nombre: "Bancolombia", tipo: "BANCO", saldoInicial: 6500000 } })).id,
  };
  const categorias: [string, string, string, string][] = [
    ["venta_material", "Venta de material", "ENTRADA", "INGRESO"], ["servicio_recoleccion", "Servicio de recolección cobrado", "ENTRADA", "INGRESO"], ["otros_ingresos", "Otros ingresos", "ENTRADA", "INGRESO"],
    ["compra_material", "Compra de material a clientes", "SALIDA", "COSTO"], ["combustible", "Combustible", "SALIDA", "COSTO"], ["fletes", "Fletes", "SALIDA", "COSTO"], ["peajes", "Peajes", "SALIDA", "COSTO"],
    ["otros_gastos_transporte", "Otros gastos de transporte", "SALIDA", "COSTO"],
    ["insumos", "Insumos (canecas, garrafas, bidones, costales, bolsas, embudos)", "SALIDA", "GASTO"], ["mant_vehiculos", "Mantenimiento de vehículos", "SALIDA", "GASTO"],
    ["mant_equipos", "Mantenimiento de equipos (prensa)", "SALIDA", "GASTO"], ["nomina", "Nómina / pagos a operarios", "SALIDA", "GASTO"], ["arriendo", "Arriendo", "SALIDA", "GASTO"],
    ["publicidad", "Publicidad", "SALIDA", "GASTO"], ["impuestos", "Impuestos y trámites", "SALIDA", "GASTO"], ["otros_gastos", "Otros gastos", "SALIDA", "GASTO"],
  ];
  const cat: Record<string, number> = {};
  for (const [clave, nombre, tipo, grupo] of categorias) cat[clave] = (await db.categoriaDinero.create({ data: { clave, nombre, tipo, grupo } })).id;
  for (const p of PLANTILLAS_DEFECTO) await db.plantillaMensaje.create({ data: p });

  // ---------- Transporte ----------
  const v1 = await db.vehiculo.create({ data: { placa: "WHK-482", tipo: "Camión NPR", capacidadKg: 1500, capacidadLitros: 900, kmPorGalon: 12, combustible: "ACPM", propio: true, conductorId: op1.id, vencSoat: sumarDias(H, 10), vencTecnomecanica: sumarDias(H, 160) } });
  const v2 = await db.vehiculo.create({ data: { placa: "TKL-315", tipo: "Camioneta pequeña", capacidadKg: 600, capacidadLitros: 350, kmPorGalon: 30, combustible: "GASOLINA", propio: true, conductorId: op2.id, vencSoat: sumarDias(H, 200), vencTecnomecanica: sumarDias(H, 75) } });
  await db.tarifaFlete.createMany({
    data: [
      { destino: "Bogotá", transportador: "Transportes Cordillera", telefono: "+573201234567", modo: "KG", valor: 600 },
      { destino: "Bogotá", transportador: "Carga Rápida del Eje", telefono: "+573112223344", modo: "VIAJE", valor: 650000 },
      { destino: "Salgar", transportador: "Transportes Cordillera", telefono: "+573201234567", modo: "VIAJE", valor: 420000 },
      { destino: "Pereira", transportador: "Vehículo propio", telefono: "", modo: "VIAJE", valor: 35000 },
      { destino: "Local", transportador: "Vehículo propio", telefono: "", modo: "VIAJE", valor: 35000 },
    ],
  });

  // ---------- Compradores con historial de precios (4 meses) ----------
  const compradores = [
    { nombre: "Oleoquímicos de la Sabana", tipo: "DIRECTO", ciudad: "Bogotá", lat: 4.6489, lng: -74.1069, contacto: "Iván Peña", whatsapp: "+573005551010", nit: "900.410.220-1", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 400, calificacion: 4, notas: "Pagan rápido. Exigen el aceite filtrado." },
    { nombre: "Reciclados Capital", tipo: "DIRECTO", ciudad: "Bogotá", lat: 4.6097, lng: -74.0817, contacto: "Sonia Beltrán", whatsapp: "+573005552020", nit: "900.520.330-2", quienPagaFlete: "YO", formaPago: "CREDITO", plazoDias: 30, cantidadMinima: 800, calificacion: 3, notas: "Buen precio en cartón prensado, pero pagan a 30 días." },
    { nombre: "Recuperadora Risaralda", tipo: "DIRECTO", ciudad: "Pereira", lat: 4.8235, lng: -75.7157, contacto: "Germán Ochoa", whatsapp: "+573005553030", nit: "900.630.440-3", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 0, calificacion: 4, notas: "Compran el aceite por kilo." },
    { nombre: "Planta BioAndes", tipo: "PLANTA", ciudad: "Salgar", lat: 5.9636, lng: -75.9773, contacto: "Ana María Vélez", whatsapp: "+573005554040", nit: "900.740.550-4", quienPagaFlete: "COMPRADOR", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 300, calificacion: 5, notas: "Usan el aceite para biodiésel. Ellos recogen con su camión." },
    { nombre: "Bodega San Camilo", tipo: "BODEGA", ciudad: "Pereira", lat: 4.8051, lng: -75.7203, contacto: "Don Arturo", whatsapp: "+573005555050", nit: "", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 0, calificacion: 3, notas: "Reciben todo tipo de reciclaje. Pagan en efectivo." },
    { nombre: "ECA El Progreso", tipo: "BODEGA", ciudad: "Pereira", lat: 4.7951, lng: -75.7105, contacto: "Marleny Cano", whatsapp: "+573005556060", nit: "901.850.660-5", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 0, calificacion: 4, notas: "Estación de clasificación. Buen precio en PET y vidrio." },
  ];
  const compId: number[] = [];
  for (const c of compradores) compId.push((await db.comprador.create({ data: c })).id);
  const [OLEO, CAPITAL, RISARALDA, BIOANDES, SANCAMILO, ECA] = compId;

  // Precios por comprador: [comprador, material, estado, unidad, precio actual, variación mensual]
  const precios: [number, string, string, string, number, number][] = [
    [OLEO, "aceite", "SUELTO", "litro", 3600, 60], [BIOANDES, "aceite", "SUELTO", "litro", 3400, 70], [RISARALDA, "aceite", "SUELTO", "kg", 3300, 40],
    [CAPITAL, "carton", "SUELTO", "kg", 520, 10], [CAPITAL, "carton", "PRENSADO", "kg", 700, 15], [CAPITAL, "papel", "SUELTO", "kg", 800, 10], [CAPITAL, "pet", "SUELTO", "kg", 720, 15],
    [SANCAMILO, "carton", "SUELTO", "kg", 400, 10], [SANCAMILO, "carton", "PRENSADO", "kg", 550, 10], [SANCAMILO, "papel", "SUELTO", "kg", 700, 10], [SANCAMILO, "metales", "SUELTO", "kg", 750, 20],
    [SANCAMILO, "plasticos", "SUELTO", "kg", 450, 10], [SANCAMILO, "vidrio", "SUELTO", "kg", 150, 5],
    [ECA, "carton", "SUELTO", "kg", 380, 10], [ECA, "pet", "SUELTO", "kg", 620, 15], [ECA, "vidrio", "SUELTO", "kg", 180, 5], [ECA, "plasticos", "SUELTO", "kg", 480, 10], [ECA, "metales", "SUELTO", "kg", 720, 15],
    [RISARALDA, "metales", "SUELTO", "kg", 780, 20], [RISARALDA, "pet", "SUELTO", "kg", 600, 10],
  ];
  // Cambios de precio programados como eventos (para que cada venta use el precio de su fecha)
  type Evento = { fecha: string; orden: number; hacer: () => Promise<void> };
  const eventos: Evento[] = [];
  for (const [c, m, estado, unidad, actual, varia] of precios) {
    for (let k = 4; k >= 0; k--) {
      // El cartón no se actualiza desde hace 17 días (para el aviso de precio viejo).
      const dias = m === "carton" ? 17 + k * 30 : 3 + k * 28;
      const f = sumarDias(H, -dias);
      const precio = Math.round((actual - varia * k + (k % 2 ? varia / 2 : 0)) / 10) * 10;
      const desde = momento(f, 7);
      if (k === 4) {
        await db.precioComprador.create({ data: { compradorId: c, materialId: matId[m], estadoMaterial: estado, unidad, precio, vigenteDesde: desde } });
      } else {
        eventos.push({ fecha: f, orden: 0, hacer: async () => { ctxCache = null; await db.precioComprador.create({ data: { compradorId: c, materialId: matId[m], estadoMaterial: estado, unidad, precio, vigenteDesde: desde } }); } });
      }
    }
  }

  // Precios de mercado de referencia (marcados "Ejemplo")
  const refs: [string, string, number, string][] = [
    ["aceite", "SUELTO", 3300, "litro"], ["carton", "SUELTO", 400, "kg"], ["carton", "PRENSADO", 550, "kg"], ["papel", "SUELTO", 700, "kg"],
    ["pet", "SUELTO", 600, "kg"], ["plasticos", "SUELTO", 450, "kg"], ["vidrio", "SUELTO", 150, "kg"], ["metales", "SUELTO", 750, "kg"],
  ];
  for (const [m, estado, valor, unidad] of refs) {
    for (let k = 3; k >= 0; k--) {
      const f = sumarDias(H, -(m === "carton" ? 17 : 4) - k * 30);
      await db.precioMercado.create({ data: { materialId: matId[m], estadoMaterial: estado, valor: Math.round((valor * (1 - k * 0.02)) / 10) * 10, unidad, fuente: "Ejemplo — actualizar con tus compradores", fecha: f, esEjemplo: true } });
    }
  }

  // ---------- Clientes ----------
  const clientes: { id: number; s: ClienteSemilla; frec: number }[] = [];
  for (const [i, s] of CLIENTES.entries()) {
    const [lat, lng] = BARRIOS[s.barrio];
    const t = tipos.find((x) => x[0] === s.tipo)!;
    const c = await db.cliente.create({
      data: {
        nombre: s.nombre, tipoClienteId: tipoId[s.tipo], contacto: s.contacto, whatsapp: `+5731${String(10000000 + i * 37171).slice(0, 8)}`,
        documento: s.doc ?? "", correo: s.doc ? `contacto${i + 1}@ejemplo.co` : "", direccion: s.direccion, barrio: s.barrio, ciudad: "Pereira",
        lat: lat + az.entre(-0.004, 0.004), lng: lng + az.entre(-0.004, 0.004), referencias: az.uno(["Portón verde", "Local esquinero", "Timbre 2", "Frente al parque", "Entrada por la parte de atrás", ""]),
        horario: s.tipo === "Hogar" ? "Después de las 9 a. m." : az.uno(["8 a. m. a 11 a. m.", "Antes de las 11 a. m.", "En la tarde", ""]),
        reconocimiento: s.reconocimiento ?? t[2], aceptaDirectorio: !!s.directorio, creadoEn: momento(sumarDias(H, -130 + i), 10),
        materiales: { create: s.materiales.map(([m, cant]) => ({ materialId: matId[m], cantidadHabitual: cant })) },
      },
    });
    const frecTipo = frec.find((f) => f[0] === s.tipo && f[1] === s.materiales[0][0])?.[2] ?? mats.find((m) => m.clave === s.materiales[0][0])!.frecuenciaDias;
    clientes.push({ id: c.id, s, frec: frecTipo });
  }
  // Un referido: Fritanga La Esquina llegó recomendada por Restaurante El Fogón
  await db.cliente.update({ where: { id: clientes[11].id }, data: { referidoPorId: clientes[0].id } });

  // ---------- Plan de fechas: próxima visita deseada por cliente ----------
  // 0-7: hoy (8 programadas, 3 hechas) · 8-13: mañana (6 recordatorios hoy) · 14-15: vencidos
  // 16-19: solicitudes nuevas por el enlace · resto: futuro.
  const reglas = reglasDesde("0", true);
  const proxima: string[] = clientes.map((_, i) => {
    if (i < 8) return H;
    if (i < 14) return sumarDias(H, 1);
    if (i === 14) return sumarDias(H, -2);
    if (i === 15) return sumarDias(H, -4);
    return sumarDias(H, az.entero(3, 13));
  });
  // Orden de los clientes para el plan (mezcla tipos para que hoy haya restaurantes y otros)
  const plan = [0, 1, 2, 12, 14, 19, 20, 9, 3, 4, 5, 13, 21, 15, 6, 22, 7, 23, 24, 10, 11, 16, 17, 18, 8, 25, 26, 27, 28, 29];
  const proximaDe = new Map<number, string>();
  plan.forEach((idx, k) => proximaDe.set(idx, proxima[k]));

  // Recolecciones históricas (4 meses) hacia atrás desde la próxima visita
  const inicio = sumarDias(H, -122);
  let recoleccionesHistoricas = 0;
  for (const [idx, c] of clientes.entries()) {
    const p = proximaDe.get(idx)!;
    const f = c.frec >= 30 ? 30 : c.frec;
    for (let fecha = sumarDias(p, -f); fecha >= inicio; fecha = sumarDias(fecha, -f)) {
      const dia = siguienteHabil(fecha, reglas);
      if (dia >= H) continue;
      const opcion = az.r();
      eventos.push({
        fecha: dia,
        orden: 1,
        hacer: async () => {
          const ctx = await contexto();
          const items = c.s.materiales.map(([m, cant]) => ({ materialId: matId[m], cantidad: cant }));
          const operario = idx % 2 === 0 ? op1 : op2;
          const r = await crearRecoleccion(db, ctx, {
            clienteId: c.id, origen: opcion < 0.35 ? "ENLACE" : "MANUAL", items, fechaSolicitada: dia, fechaProgramada: dia,
            franja: az.r() < 0.6 ? "MANANA" : "TARDE", operarioId: operario.id, vehiculoId: operario.id === op1.id ? v1.id : v2.id, creadoEn: momento(sumarDias(dia, -2), 9),
          }, yo);
          if (opcion > 0.96) {
            await marcarNoSePudo(db, { recoleccionId: r.id, motivo: az.uno(["No había nadie", "No tenía material"]) }, opUser(operario));
            return;
          }
          const reales = c.s.materiales.map(([m, cant]) => ({
            materialId: matId[m],
            cantidad: Math.max(1, Math.round(cant * az.entre(0.7, 1.3) * (m === "aceite" ? 2 : 1)) / (m === "aceite" ? 2 : 1)),
            estadoMaterial: "SUELTO",
          }));
          await marcarRecolectada(db, ctx, {
            recoleccionId: r.id, items: reales, medioPago: az.uno(["EFECTIVO", "EFECTIVO", "NEQUI", "TRANSFERENCIA"]),
            materialListo: az.r() > 0.12, entregadoPor: c.s.contacto.split(" - ").pop()!.split(" ")[0], momento: momento(dia, az.entero(8, 16), az.entero(0, 59)),
          }, opUser(operario));
        },
      });
      recoleccionesHistoricas++;
    }
  }

  // Ventas (~20 en 4 meses): se venden cuando hay material suficiente.
  const planVentas: { dia: number; comprador: number; mat: string; estado?: string; credito?: "vencida" | "vigente" }[] = [
    { dia: -110, comprador: SANCAMILO, mat: "carton" }, { dia: -104, comprador: BIOANDES, mat: "aceite" }, { dia: -96, comprador: ECA, mat: "pet" },
    { dia: -90, comprador: SANCAMILO, mat: "papel" }, { dia: -85, comprador: OLEO, mat: "aceite" }, { dia: -79, comprador: SANCAMILO, mat: "carton" },
    { dia: -72, comprador: ECA, mat: "vidrio" }, { dia: -66, comprador: BIOANDES, mat: "aceite" }, { dia: -60, comprador: RISARALDA, mat: "metales" },
    { dia: -55, comprador: SANCAMILO, mat: "carton" }, { dia: -48, comprador: BIOANDES, mat: "aceite" }, { dia: -44, comprador: CAPITAL, mat: "papel", credito: "vencida" },
    { dia: -38, comprador: ECA, mat: "pet" }, { dia: -33, comprador: OLEO, mat: "aceite" }, { dia: -27, comprador: SANCAMILO, mat: "carton" },
    { dia: -22, comprador: ECA, mat: "plasticos" }, { dia: -17, comprador: BIOANDES, mat: "aceite" }, { dia: -12, comprador: SANCAMILO, mat: "carton" },
    { dia: -8, comprador: RISARALDA, mat: "pet" }, { dia: -5, comprador: BIOANDES, mat: "aceite", credito: "vigente" },
  ];
  for (const pv of planVentas) {
    const f = siguienteHabil(sumarDias(H, pv.dia), reglas);
    eventos.push({
      fecha: f,
      orden: 2,
      hacer: async () => {
        const ctx = await contexto();
        const mid = matId[pv.mat];
        const estado = pv.estado ?? "SUELTO";
        const hay = await disponible(db, mid, estado);
        // Deja algo de aceite guardado al final para que el comparador tenga qué vender.
        const parte = pv.mat === "aceite" ? (pv.dia > -10 ? 0.45 : 0.8) : 0.85;
        const cantidad = Math.floor(hay * parte);
        if (cantidad < 20) return;
        const mat = ctx.materiales.find((m) => m.id === mid)!;
        const p = ctx.precios.find((x) => x.compradorId === pv.comprador && x.materialId === mid && x.estadoMaterial === estado);
        if (!p) return;
        const precio = Math.round(p.unidad === "kg" && mat.unidad === "litros" ? p.precio * (mat.factorKgPorLitro ?? 0.92) : p.precio);
        const comp = compradores[compId.indexOf(pv.comprador)];
        const kg = mat.unidad === "litros" ? cantidad * 0.92 : cantidad;
        const flete = comp.quienPagaFlete === "COMPRADOR" ? 0 : comp.ciudad === "Bogotá" ? Math.round(kg * 600) : 35000;
        const credito = !!pv.credito || comp.formaPago === "CREDITO";
        await registrarVenta(db, ctx, {
          compradorId: pv.comprador, modalidad: comp.tipo === "PLANTA" ? "PLANTA" : comp.ciudad === "Pereira" ? "LOCAL" : "DIRECTA", fecha: f,
          items: [{ materialId: mid, estadoMaterial: estado, cantidad, precio }], flete, otrosCostos: comp.ciudad === "Bogotá" ? 25000 : 0,
          formaPago: credito ? "CREDITO" : "CONTADO", fechaLimitePago: credito ? sumarDias(f, pv.credito === "vencida" ? 30 : comp.plazoDias || 8) : null,
          cuentaId: comp.tipo === "BODEGA" ? cuentas.caja : cuentas.banco, vehiculoId: v1.id, momento: momento(f, 11),
        }, yo);
      },
    });
  }

  // Gastos fijos y del camino
  const gasto = (f: string, clave: string, valor: number, cuentaId: number, descripcion: string, tercero = "") =>
    eventos.push({ fecha: f, orden: 3, hacer: async () => { await db.movimientoDinero.create({ data: { tipo: "SALIDA", valor, fecha: f, categoriaId: cat[clave], cuentaId, descripcion, tercero, usuarioId: admin.id, creadoEn: momento(f, 17) } }); } });
  for (let m = 4; m >= 0; m--) {
    const f = sumarDias(H, -m * 30 - 20);
    if (f < inicio) continue;
    gasto(f, "arriendo", 350000, cuentas.banco, "Arriendo bodega temporal", "Inmobiliaria del Centro");
    gasto(sumarDias(f, 10), "nomina", 550000, cuentas.banco, "Pago quincena operarios", "Jhon Fredy Ospina y Luis Ángel Montoya");
    gasto(sumarDias(f, -5), "nomina", 550000, cuentas.banco, "Pago quincena operarios", "Jhon Fredy Ospina y Luis Ángel Montoya");
    gasto(sumarDias(f, 3), "insumos", az.entero(6, 14) * 10000, cuentas.caja, "Garrafas, costales y embudos", "Plásticos El Eje");
    gasto(sumarDias(f, 7), "publicidad", 60000, cuentas.nequi, "Volantes y pauta en redes", "Imprenta Rápida");
  }
  // Traslados de banco a caja y a Nequi para tener efectivo
  for (let m = 4; m >= 0; m--) {
    const f = sumarDias(H, -m * 30 - 12);
    if (f < inicio) continue;
    for (const [destino, valor] of [[cuentas.caja, 700000], [cuentas.nequi, 400000]] as const) {
      eventos.push({ fecha: f, orden: 0, hacer: async () => { await db.movimientoDinero.create({ data: { tipo: "TRASLADO", valor, fecha: f, cuentaId: cuentas.banco, cuentaDestinoId: destino, descripcion: "Retiro para gastos de la semana", usuarioId: admin.id, creadoEn: momento(f, 8) } }); } });
    }
  }
  gasto(sumarDias(H, -63), "mant_vehiculos", 380000, cuentas.banco, "Cambio de aceite y frenos NPR", "Taller Diesel Pereira");
  gasto(sumarDias(H, -40), "mant_equipos", 150000, cuentas.caja, "Revisión de la prensa (diagnóstico)", "Hidráulicos del Café");
  gasto(sumarDias(H, -25), "impuestos", 210000, cuentas.banco, "Renovación registro mercantil", "Cámara de Comercio");
  eventos.push({ fecha: sumarDias(H, -50), orden: 3, hacer: async () => { await db.movimientoDinero.create({ data: { tipo: "ENTRADA", valor: 180000, fecha: sumarDias(H, -50), categoriaId: cat.servicio_recoleccion, cuentaId: cuentas.banco, descripcion: "Servicio especial de recolección (evento)", tercero: "Hotel Mirador", usuarioId: admin.id } }); } });

  // Viajes semanales de recolección con combustible y peajes
  for (let s = 17; s >= 1; s--) {
    const f = siguienteHabil(sumarDias(H, -s * 7), reglas);
    for (const [veh, op, kmG] of [[v1, op1, 12], [v2, op2, 30]] as const) {
      eventos.push({
        fecha: f,
        orden: 3,
        hacer: async () => {
          const km = Math.round(az.entre(60, 100));
          const galones = km / kmG;
          const viaje = await db.viaje.create({ data: { tipo: "RECOLECCION", fecha: f, vehiculoId: veh.id, operarioId: op.id, destino: "Recolecciones de la semana", kmEstimados: km, kmReales: km + az.entero(-5, 8), galonesEstimados: Math.round(galones * 10) / 10, combustibleEstimado: Math.round(galones * 16200), estado: "TERMINADA" } });
          const costos: [string, string, number][] = [["COMBUSTIBLE", "combustible", Math.round((galones * 16200) / 1000) * 1000]];
          if (az.r() < 0.35) costos.push(["PEAJE", "peajes", 11800]);
          if (az.r() < 0.4) costos.push(["ALIMENTACION", "otros_gastos_transporte", 18000]);
          for (const [tipo, clave, valor] of costos) {
            const mov = await db.movimientoDinero.create({ data: { tipo: "SALIDA", valor, fecha: f, categoriaId: cat[clave], cuentaId: cuentas.caja, descripcion: `${tipo === "COMBUSTIBLE" ? "Combustible" : tipo === "PEAJE" ? "Peaje" : "Alimentación"} ${veh.placa}`, tercero: op.nombre, viajeId: viaje.id, automatico: true, usuarioId: op.id, creadoEn: momento(f, 15) } });
            await db.costoViaje.create({ data: { viajeId: viaje.id, tipo, valor, movimientoDineroId: mov.id } });
          }
        },
      });
    }
  }

  // Ejecuta todo en orden cronológico
  eventos.sort((a, b) => (a.fecha === b.fecha ? a.orden - b.orden : a.fecha < b.fecha ? -1 : 1));
  for (const e of eventos) await e.hacer();

  // Ventas a crédito ya cumplidas: se registran pagadas en su fecha (queda solo 1 vencida y 1 vigente).
  for (const v of await db.venta.findMany({ where: { estadoPago: "PENDIENTE" } })) {
    if (v.compradorId === CAPITAL || !v.fechaLimitePago || v.fechaLimitePago >= H) continue;
    await registrarPagoVenta(db, { ventaId: v.id, fecha: v.fechaLimitePago, cuentaId: cuentas.banco }, yo);
  }

  // ---------- Hoy ----------
  const ctx = await contexto();
  const hoyIdx = plan.slice(0, 8);
  const hoyIds: number[] = [];
  for (const [k, idx] of hoyIdx.entries()) {
    const c = clientes[idx];
    const r = await crearRecoleccion(db, ctx, {
      clienteId: c.id, origen: k % 3 === 0 ? "ENLACE" : "RECORDATORIO", items: c.s.materiales.map(([m, cant]) => ({ materialId: matId[m], cantidad: cant })),
      fechaSolicitada: H, fechaProgramada: H, franja: k < 5 ? "MANANA" : "TARDE", operarioId: op1.id, vehiculoId: v1.id, creadoEn: momento(sumarDias(H, -1), 16),
    }, yo);
    hoyIds.push(r.id);
    // El recordatorio de ayer ya se envió
    for (const [m] of c.s.materiales) {
      await db.recordatorio.updateMany({ where: { clienteId: c.id, materialId: matId[m] }, data: { estado: "ENVIADO", enviadoEn: momento(sumarDias(H, -1), 17) } });
    }
  }
  // 3 ya hechas esta mañana
  for (const [k, id] of hoyIds.slice(0, 3).entries()) {
    const r = await db.recoleccion.findUniqueOrThrow({ where: { id }, include: { items: true } });
    await marcarRecolectada(db, ctx, {
      recoleccionId: id, items: r.items.map((i) => ({ materialId: i.materialId, cantidad: Math.round(i.cantidadEstimada * (1 + k * 0.1)), estadoMaterial: "SUELTO" })),
      medioPago: "EFECTIVO", momento: momento(H, 8 + k, 15),
    }, opUser(op1));
  }
  // 1 de ayer quedó sin cerrar
  {
    const c = clientes[plan[20]];
    await crearRecoleccion(db, ctx, {
      clienteId: c.id, origen: "MANUAL", items: c.s.materiales.map(([m, cant]) => ({ materialId: matId[m], cantidad: cant })),
      fechaSolicitada: sumarDias(H, -1), fechaProgramada: sumarDias(H, -1),
      franja: "TARDE", operarioId: op2.id, vehiculoId: v2.id, creadoEn: momento(sumarDias(H, -3), 10),
    }, yo);
  }
  // 4 solicitudes nuevas desde el enlace (sin programar)
  for (const [k, idx] of plan.slice(16, 20).entries()) {
    const c = clientes[idx];
    const pedida = proximosHabilesDesde(H, k < 2 ? 1 : 2, reglas);
    await crearRecoleccion(db, ctx, {
      clienteId: c.id, origen: "ENLACE", items: c.s.materiales.slice(0, 2).map(([m, cant]) => ({ materialId: matId[m], cantidad: cant })),
      fechaSolicitada: pedida, franjaSolicitada: k % 2 === 0 ? "MANANA" : "TARDE", comentarios: k === 0 ? "El aceite está en 2 garrafas en la cocina." : "",
      creadoEn: momento(k < 2 ? H : sumarDias(H, -1), 7 + k * 2, 20),
    }, null);
  }
  // 2 programadas para mañana (para la ruta de mañana)
  for (const idx of plan.slice(8, 10)) {
    const c = clientes[idx];
    const r = await crearRecoleccion(db, ctx, {
      clienteId: c.id, origen: "MANUAL", items: c.s.materiales.map(([m, cant]) => ({ materialId: matId[m], cantidad: cant })),
      fechaSolicitada: sumarDias(H, 1), creadoEn: momento(sumarDias(H, -2), 11),
    }, yo);
    await programarRecoleccion(db, { recoleccionId: r.id, fecha: siguienteHabil(sumarDias(H, 1), reglas), franja: "MANANA", operarioId: op2.id, vehiculoId: v2.id }, yo);
  }

  // Ajusta recordatorios según el plan (6 para avisar hoy, 2 vencidos, el resto en el futuro)
  for (const [k, idx] of plan.entries()) {
    const c = clientes[idx];
    if (k < 3) continue; // los 3 de hoy ya se recalcularon al recolectar
    if (k < 8) continue; // los 5 pendientes de hoy: aviso enviado ayer
    await db.recordatorio.updateMany({ where: { clienteId: c.id }, data: { proximaFecha: proxima[k], estado: "PENDIENTE", enviadoEn: null } });
  }

  // Un pago pendiente a un cliente (cuenta por pagar)
  const pagable = await db.recoleccion.findFirst({ where: { estado: "RECOLECTADA", estadoPago: "PAGADO", pagoClienteReal: { gt: 0 } }, orderBy: { recolectadaEn: "desc" } });
  if (pagable) {
    await db.movimientoDinero.deleteMany({ where: { recoleccionId: pagable.id } });
    await db.recoleccion.update({ where: { id: pagable.id }, data: { estadoPago: "PENDIENTE", medioPago: "PENDIENTE", cuentaPagoId: null } });
  }

  // ---------- Certificados: 10 emitidos (1 anulado) ----------
  const negociosAceite = clientes.filter((c) => ["Restaurante", "Panadería/Asadero", "Hotel"].includes(c.s.tipo)).slice(0, 10);
  const pendientesCert: { c: (typeof clientes)[number]; recs: { id: number; codigo: string; fechaProgramada: string | null; recolectadaEn: Date | null }[]; emitir: Date }[] = [];
  for (const [k, c] of negociosAceite.entries()) {
    const recs = await db.recoleccion.findMany({
      where: { clienteId: c.id, estado: "RECOLECTADA", recolectadaEn: { lt: momento(sumarDias(H, -1), 0) } },
      orderBy: { recolectadaEn: "desc" }, take: k % 3 === 0 ? 2 : 1,
    });
    if (!recs.length) continue;
    pendientesCert.push({ c, recs, emitir: new Date(recs[0].recolectadaEn!.getTime() + 3 * 3600 * 1000) });
  }
  pendientesCert.sort((a, b) => a.emitir.getTime() - b.emitir.getTime());
  const aceite = ctx.materiales.find((m) => m.clave === "aceite")!;
  for (const [k, p] of pendientesCert.entries()) {
    const cli = await db.cliente.findUniqueOrThrow({ where: { id: p.c.id } });
    const items = await db.recoleccionItem.findMany({ where: { recoleccionId: { in: p.recs.map((r) => r.id) }, materialId: aceite.id } });
    const total = items.reduce((a, i) => a + (i.cantidadReal ?? 0), 0);
    const datos: DatosCertificado = {
      generador: { razonSocial: cli.nombre, nit: cli.documento, direccion: cli.direccion, ciudad: cli.ciudad, contacto: cli.contacto, telefono: cli.whatsapp, correo: cli.correo },
      recolecciones: p.recs.map((r) => ({ id: r.id, codigo: r.codigo, fecha: r.fechaProgramada!, material: aceite.nombre, cantidad: items.find((i) => i.recoleccionId === r.id)?.cantidadReal ?? 0, unidad: aceite.unidad })),
      material: aceite.nombre, cantidadTotal: total, unidad: aceite.unidad, destino: "Planta BioAndes (Salgar, Antioquia)", aprovechamiento: "materia prima para biodiésel", observaciones: "",
    };
    const b = await guardarBorrador(db, { clienteId: cli.id, recoleccionIds: p.recs.map((r) => r.id), datos }, yo);
    await emitirCertificado(db, { id: b.id, momento: p.emitir }, yo);
    if (k === 4) await anularCertificado(db, { id: b.id, motivo: "Se escribió mal la cantidad. Se emitió uno nuevo." }, yo);
  }

  // ---------- Aliados, beneficios y canjes ----------
  const aliados = [
    { nombre: "Panadería La Espiga", tipo: "Panadería", direccion: "Calle 14 # 15-20, Pinares", lat: 4.8045, lng: -75.6822, redes: "@laespiga.pereira", descripcion: "Pan artesanal recién horneado todos los días.", pin: "1111", destacado: true },
    { nombre: "Café de la Montaña", tipo: "Cafetería", direccion: "Carrera 8 # 21-14, Centro", lat: 4.8142, lng: -75.6948, redes: "@cafedelamontana", descripcion: "Café de origen del Eje Cafetero.", pin: "2222", destacado: true },
    { nombre: "Tienda Natural Verde Vida", tipo: "Tienda", direccion: "Avenida Circunvalar # 10-22", lat: 4.8063, lng: -75.6905, redes: "@verdevida", descripcion: "Productos naturales y a granel.", pin: "3333", destacado: false },
    { nombre: EMPRESA_DEMO, tipo: "Gestor", direccion: "Calle 20 # 8-15, Oficina 302", lat: 4.8133, lng: -75.6961, redes: "", descripcion: "Beneficios propios de la empresa.", pin: "4444", destacado: false },
  ];
  const alId: number[] = [];
  for (const a of aliados) alId.push((await db.aliado.create({ data: a })).id);
  const beneficios = [
    { aliadoId: alId[0], nombre: "10 % de descuento en Panadería La Espiga", puntos: 50, disponibles: 40, descripcion: "Válido en compras desde $ 10.000." },
    { aliadoId: alId[0], nombre: "Pan de bono gratis", puntos: 30, disponibles: 25, descripcion: "Un pan de bono por cupón." },
    { aliadoId: alId[1], nombre: "Café tinto + buñuelo", puntos: 40, disponibles: 30, descripcion: "Para disfrutar en la tienda." },
    { aliadoId: alId[2], nombre: "15 % en productos a granel", puntos: 60, disponibles: 20, descripcion: "No acumulable con otras promociones." },
    { aliadoId: alId[3], nombre: "Kit de garrafas para guardar aceite", puntos: 80, disponibles: 15, descripcion: "2 garrafas de 5 litros con tapa." },
    { aliadoId: alId[3], nombre: "Bono de $ 10.000", puntos: 120, disponibles: 10, descripcion: "Se paga por Nequi o en efectivo en la próxima recolección.", venceEn: sumarDias(H, 60) },
  ];
  const benIds: number[] = [];
  for (const b of beneficios) benIds.push((await db.beneficio.create({ data: b })).id);
  const conPuntos = await db.cliente.findMany({ where: { reconocimiento: "PUNTOS" } });
  const saldos = await Promise.all(conPuntos.map(async (c) => ({ c, saldo: (await db.movimientoPuntos.aggregate({ where: { clienteId: c.id }, _sum: { puntos: true } }))._sum.puntos ?? 0 })));
  saldos.sort((a, b) => b.saldo - a.saldo);
  const canjesPlan: [number, number, number, boolean][] = [
    // [posición del cliente por saldo, beneficio, días atrás, usado]
    [0, 0, 40, true], [0, 4, 20, true], [1, 2, 33, true], [1, 0, 12, false], [2, 1, 25, true], [2, 3, 9, false], [3, 2, 6, false], [0, 5, 3, false],
  ];
  for (const [pos, b, dias, usado] of canjesPlan) {
    const cl = saldos[pos % saldos.length]?.c;
    if (!cl) continue;
    try {
      const cj = await canjearBeneficio(db, { clienteId: cl.id, beneficioId: benIds[b], momento: momento(sumarDias(H, -dias), 12), rnd: az.r }, yo);
      if (usado) await db.canje.update({ where: { id: cj.id }, data: { estado: "USADO", usadoEn: momento(sumarDias(H, -dias + 2), 15) } });
    } catch {
      // Si un cliente no tiene saldo suficiente, se omite ese canje de ejemplo.
    }
  }

  // Mensajes enviados de ejemplo (historial de WhatsApp)
  const enviados = await db.recordatorio.findMany({ where: { estado: "ENVIADO" }, include: { cliente: true } });
  for (const r of enviados) {
    await db.mensajeEnviado.create({ data: { clienteId: r.clienteId, telefono: r.cliente.whatsapp, plantilla: "recordatorio", texto: `Recordatorio enviado a ${r.cliente.nombre}`, usuarioId: admin.id, enviadoEn: r.enviadoEn ?? new Date() } });
  }

  await db.historial.create({ data: { usuarioId: admin.id, usuario: admin.nombre, accion: "Cargó datos de demostración", entidad: "Sistema", detalle: `${recoleccionesHistoricas} recolecciones históricas` } });
}

const EMPRESA_DEMO = "EcoGestor";

function proximosHabilesDesde(desde: string, n: number, reglas: ReturnType<typeof reglasDesde>): string {
  let x = desde;
  let k = 0;
  while (k < n) {
    x = sumarDias(x, 1);
    if (diaSemana(x) !== 0 && !(reglas.usarFestivos && esFestivo(x))) k++;
  }
  return x;
}

export type { Tx };
