// Definición de las tablas sencillas que se editan desde Configuración con el
// editor genérico. Un solo lugar para los campos, etiquetas y validaciones.
import { MODOS_FLETE, ROLES, TIPOS_CUENTA, ESTADOS_EQUIPO, RECONOCIMIENTOS } from "./constantes";
import { ICONOS_MATERIAL } from "./constantes";

export type TipoCampo = "texto" | "numero" | "dinero" | "telefono" | "color" | "seleccion" | "booleano" | "fecha" | "area" | "foto" | "clave";

export interface DefCampo {
  nombre: string;
  etiqueta: string;
  tipo: TipoCampo;
  requerido?: boolean;
  opciones?: { valor: string; texto: string }[];
  /** Opciones que se cargan de la base (ej. "usuarios", "aliados"). */
  opcionesDe?: string;
  ayuda?: string;
  enLista?: boolean;
  decimales?: boolean;
  soloNuevo?: boolean;
  porDefecto?: string | number | boolean | null;
}

export interface DefEntidad {
  clave: string;
  modelo: string;
  titulo: string;
  singular: string;
  campoActivo?: "activo";
  campos: DefCampo[];
  vacio: string;
}

const opc = (o: Record<string, string | { texto: string }>) => Object.entries(o).map(([valor, t]) => ({ valor, texto: typeof t === "string" ? t : t.texto }));

export const ENTIDADES: Record<string, DefEntidad> = {
  tipoCliente: {
    clave: "tipoCliente", modelo: "tipoCliente", titulo: "Tipos de cliente", singular: "tipo de cliente", campoActivo: "activo",
    vacio: "Todavía no tienes tipos de cliente.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true },
      { nombre: "esNegocio", etiqueta: "Es un negocio (recibe certificados)", tipo: "booleano", enLista: true, porDefecto: false },
      { nombre: "reconocimientoPorDefecto", etiqueta: "Forma de reconocimiento por defecto", tipo: "seleccion", opciones: opc(RECONOCIMIENTOS), requerido: true, enLista: true, porDefecto: "PUNTOS" },
      { nombre: "orden", etiqueta: "Orden en las listas", tipo: "numero", porDefecto: 0 },
    ],
  },
  ubicacion: {
    clave: "ubicacion", modelo: "ubicacionInventario", titulo: "Ubicaciones de inventario", singular: "ubicación", campoActivo: "activo",
    vacio: "Todavía no tienes ubicaciones. Crea la primera (por ejemplo, \"Bodega temporal\").",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true, ayuda: "Ej.: Bodega temporal, Vehículo 1, Casa de Carlos" },
      { nombre: "capacidadKg", etiqueta: "Capacidad máxima (kg)", tipo: "numero", enLista: true, ayuda: "Te avisamos cuando llegue al 80 %. Déjalo vacío si no importa." },
    ],
  },
  equipo: {
    clave: "equipo", modelo: "equipo", titulo: "Equipos", singular: "equipo", vacio: "Todavía no tienes equipos registrados.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true },
      { nombre: "estado", etiqueta: "Estado", tipo: "seleccion", opciones: opc(ESTADOS_EQUIPO), requerido: true, enLista: true, porDefecto: "FUNCIONANDO" },
      { nombre: "notas", etiqueta: "Notas", tipo: "area", enLista: true },
    ],
  },
  cuenta: {
    clave: "cuenta", modelo: "cuenta", titulo: "Cuentas de dinero", singular: "cuenta", campoActivo: "activo", vacio: "Todavía no tienes cuentas.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true, ayuda: "Ej.: Caja, Nequi, Bancolombia" },
      { nombre: "tipo", etiqueta: "Tipo", tipo: "seleccion", opciones: opc(TIPOS_CUENTA), requerido: true, enLista: true, porDefecto: "EFECTIVO" },
      { nombre: "saldoInicial", etiqueta: "Saldo con el que empieza", tipo: "dinero", porDefecto: 0, enLista: true },
    ],
  },
  categoria: {
    clave: "categoria", modelo: "categoriaDinero", titulo: "Categorías de dinero", singular: "categoría", campoActivo: "activo", vacio: "Todavía no tienes categorías.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true },
      { nombre: "tipo", etiqueta: "¿Entra o sale dinero?", tipo: "seleccion", opciones: [{ valor: "ENTRADA", texto: "Entró dinero" }, { valor: "SALIDA", texto: "Salió dinero" }], requerido: true, enLista: true, porDefecto: "SALIDA" },
      { nombre: "grupo", etiqueta: "Para el estado de resultados", tipo: "seleccion", opciones: [{ valor: "INGRESO", texto: "Ingreso" }, { valor: "COSTO", texto: "Costo (de la operación)" }, { valor: "GASTO", texto: "Gasto (administración)" }], requerido: true, porDefecto: "GASTO" },
    ],
  },
  usuario: {
    clave: "usuario", modelo: "usuario", titulo: "Usuarios", singular: "usuario", campoActivo: "activo", vacio: "No hay usuarios.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre completo", tipo: "texto", requerido: true, enLista: true },
      { nombre: "cargo", etiqueta: "Cargo", tipo: "texto", enLista: true },
      { nombre: "correo", etiqueta: "Correo (para entrar)", tipo: "texto", requerido: true, enLista: true },
      { nombre: "rol", etiqueta: "Rol", tipo: "seleccion", opciones: opc(ROLES), requerido: true, enLista: true, porDefecto: "OPERARIO" },
      { nombre: "whatsapp", etiqueta: "WhatsApp", tipo: "telefono" },
      { nombre: "clave", etiqueta: "Contraseña", tipo: "clave", ayuda: "Mínimo 6 caracteres. Si la dejas vacía al editar, no cambia." },
    ],
  },
  vehiculo: {
    clave: "vehiculo", modelo: "vehiculo", titulo: "Vehículos", singular: "vehículo", campoActivo: "activo", vacio: "Todavía no tienes vehículos.",
    campos: [
      { nombre: "placa", etiqueta: "Placa", tipo: "texto", requerido: true, enLista: true },
      { nombre: "tipo", etiqueta: "Tipo", tipo: "texto", requerido: true, enLista: true, ayuda: "Ej.: Camioneta, Camión, Moto con carro" },
      { nombre: "capacidadKg", etiqueta: "Capacidad (kg)", tipo: "numero", enLista: true, porDefecto: 0 },
      { nombre: "capacidadLitros", etiqueta: "Capacidad (litros)", tipo: "numero", porDefecto: 0 },
      { nombre: "kmPorGalon", etiqueta: "Rendimiento (km por galón)", tipo: "numero", requerido: true, enLista: true, decimales: true, porDefecto: 30 },
      { nombre: "combustible", etiqueta: "Combustible", tipo: "seleccion", opciones: [{ valor: "GASOLINA", texto: "Gasolina" }, { valor: "ACPM", texto: "ACPM (diésel)" }], requerido: true, porDefecto: "GASOLINA" },
      { nombre: "propio", etiqueta: "Es propio (no alquilado)", tipo: "booleano", porDefecto: true },
      { nombre: "conductorId", etiqueta: "Conductor habitual", tipo: "seleccion", opcionesDe: "operarios", enLista: true },
      { nombre: "vencSoat", etiqueta: "Vence el SOAT", tipo: "fecha", enLista: true, ayuda: "Te avisamos 15 días antes." },
      { nombre: "vencTecnomecanica", etiqueta: "Vence la revisión técnico-mecánica", tipo: "fecha", enLista: true },
    ],
  },
  tarifa: {
    clave: "tarifa", modelo: "tarifaFlete", titulo: "Tarifas de flete", singular: "tarifa", campoActivo: "activo", vacio: "Todavía no tienes tarifas de flete. Agrega la primera para calcular cuánto cuesta enviar la carga.",
    campos: [
      { nombre: "destino", etiqueta: "Destino", tipo: "texto", requerido: true, enLista: true, ayuda: "Ciudad del comprador (Bogotá, Salgar...) o \"Local\"" },
      { nombre: "transportador", etiqueta: "Transportador", tipo: "texto", requerido: true, enLista: true },
      { nombre: "telefono", etiqueta: "Teléfono", tipo: "telefono" },
      { nombre: "modo", etiqueta: "Forma de cobro", tipo: "seleccion", opciones: opc(MODOS_FLETE), requerido: true, enLista: true, porDefecto: "VIAJE" },
      { nombre: "valor", etiqueta: "Valor", tipo: "dinero", requerido: true, enLista: true, ayuda: "Por viaje, por kilo o por tonelada, según la forma de cobro." },
    ],
  },
  aliado: {
    clave: "aliado", modelo: "aliado", titulo: "Comercios aliados", singular: "aliado", campoActivo: "activo", vacio: "Todavía no tienes aliados. Agrega negocios que ofrezcan beneficios a tus clientes.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", requerido: true, enLista: true },
      { nombre: "tipo", etiqueta: "Tipo de negocio", tipo: "texto", requerido: true, enLista: true },
      { nombre: "logoUrl", etiqueta: "Logo", tipo: "foto" },
      { nombre: "direccion", etiqueta: "Dirección", tipo: "texto" },
      { nombre: "lat", etiqueta: "Latitud (mapa)", tipo: "numero", decimales: true },
      { nombre: "lng", etiqueta: "Longitud (mapa)", tipo: "numero", decimales: true },
      { nombre: "redes", etiqueta: "Redes sociales", tipo: "texto" },
      { nombre: "descripcion", etiqueta: "Descripción corta", tipo: "area" },
      { nombre: "pin", etiqueta: "PIN para validar cupones", tipo: "texto", requerido: true, ayuda: "4 números. El aliado lo usa en la página de validar cupón.", enLista: true },
      { nombre: "destacado", etiqueta: "Destacarlo en el directorio", tipo: "booleano", enLista: true, porDefecto: false },
    ],
  },
  beneficio: {
    clave: "beneficio", modelo: "beneficio", titulo: "Beneficios", singular: "beneficio", campoActivo: "activo", vacio: "Todavía no tienes beneficios para canjear.",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre del beneficio", tipo: "texto", requerido: true, enLista: true, ayuda: "Ej.: 10 % de descuento en Panadería La Espiga" },
      { nombre: "aliadoId", etiqueta: "Aliado que lo ofrece", tipo: "seleccion", opcionesDe: "aliados", requerido: true, enLista: true },
      { nombre: "puntos", etiqueta: "Puntos necesarios", tipo: "numero", requerido: true, enLista: true },
      { nombre: "disponibles", etiqueta: "Cantidad disponible", tipo: "numero", requerido: true, enLista: true, porDefecto: 10 },
      { nombre: "venceEn", etiqueta: "Fecha límite", tipo: "fecha" },
      { nombre: "fotoUrl", etiqueta: "Foto", tipo: "foto" },
      { nombre: "descripcion", etiqueta: "Descripción", tipo: "area" },
    ],
  },
};

export const ICONOS_OPCIONES = ICONOS_MATERIAL.map((i) => ({ valor: i, texto: i }));
