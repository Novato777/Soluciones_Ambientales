// Plantillas con variables tipo {{cliente}}.

export function renderPlantilla(texto: string, vars: Record<string, string | number | null | undefined>): string {
  return texto.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (todo, clave: string) => {
    const v = vars[clave.toLowerCase()];
    return v === undefined || v === null ? todo : String(v);
  });
}

export const VARIABLES_MENSAJES = [
  "cliente", "empresa", "material", "fecha", "dia", "franja", "cantidad", "puntos",
  "saldo_puntos", "proxima_fecha", "agua_protegida", "enlace_seguimiento", "enlace_certificado", "codigo",
];

export const VARIABLES_CERTIFICADO = [
  "empresa", "nit_empresa", "razon_social", "nit", "direccion", "ciudad", "cantidad", "material",
  "fechas", "aprovechamiento", "destino", "consecutivo", "fecha",
];

export const PLANTILLAS_DEFECTO: { clave: string; nombre: string; texto: string }[] = [
  {
    clave: "confirmacion",
    nombre: "Confirmación de recolección programada",
    texto:
      "Hola, {{cliente}} 👋. Te saluda {{empresa}}. Tu recolección de {{material}} quedó programada para {{dia}} {{fecha}} {{franja}}. Puedes ver el estado aquí: {{enlace_seguimiento}} ¡Gracias! 🌱",
  },
  {
    clave: "recordatorio",
    nombre: "Recordatorio un día antes",
    texto:
      "Hola, {{cliente}} 👋. Te saluda {{empresa}}. Te recordamos que {{dia}} {{fecha}} pasaremos a recoger tu {{material}} {{franja}}. Por favor tenlo listo en recipientes cerrados. ¡Gracias por ayudar al planeta! 🌱",
  },
  {
    clave: "agradecimiento",
    nombre: "Agradecimiento",
    texto:
      "¡Gracias, {{cliente}}! 🌱 Hoy recogimos {{cantidad}}. Con esto protegiste aprox. {{agua_protegida}} litros de agua. Ganaste {{puntos}} puntos (saldo: {{saldo_puntos}}). Tu próxima recolección será el {{proxima_fecha}}. — {{empresa}}",
  },
  {
    clave: "reprogramacion",
    nombre: "Reprogramación",
    texto:
      "Hola, {{cliente}}. Te saluda {{empresa}}. Hoy no pudimos hacer la recolección. La pasamos para {{dia}} {{fecha}} {{franja}}. Si prefieres otro día, respóndenos este mensaje. ¡Gracias!",
  },
  {
    clave: "certificado",
    nombre: "Certificado listo",
    texto:
      "Hola, {{cliente}}. Te saluda {{empresa}}. Tu certificado de disposición final ya está listo. Puedes verlo y descargarlo aquí: {{enlace_certificado}}",
  },
  {
    clave: "puntos",
    nombre: "Recordatorio de puntos por canjear",
    texto:
      "Hola, {{cliente}} 🌱. Tienes {{saldo_puntos}} puntos en {{empresa}}. ¡Ya puedes cambiarlos por beneficios en nuestros negocios aliados!",
  },
];
