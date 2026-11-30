// Textos de ayuda centralizados para corregir la redacción en un solo lugar.

export const GLOSARIO: Record<string, string> = {
  ACU: "Aceite de cocina usado.",
  NIT: "Número de identificación tributaria de una empresa o negocio.",
  flete: "Lo que se paga por transportar la carga.",
  prensado: "Material compactado con la prensa en pacas: ocupa menos y se paga mejor.",
  merma: "Pérdida de material (derrame, humedad, etc.).",
  cobrar: "Plata que un comprador nos debe.",
  pagar: "Plata que nosotros debemos.",
  ganancia_neta: "Lo que queda después de restar todos los costos.",
  disposicion: "Destino final adecuado del residuo (por ejemplo, una planta que lo convierte en biodiésel).",
  gestor: "Empresa que recoge, trata o aprovecha el residuo (nosotros).",
  generador: "Quien produce el residuo (hogar, restaurante).",
  ECA: "Estación de Clasificación y Aprovechamiento: bodega donde se clasifica el reciclaje.",
  SOAT: "Seguro obligatorio del vehículo.",
};

export interface AyudaModulo {
  titulo: string;
  pasos: string[];
}

export const COMO_FUNCIONA: Record<string, AyudaModulo> = {
  inicio: {
    titulo: "Tu panel de hoy",
    pasos: [
      "Arriba ves lo más importante del día: recolecciones, solicitudes nuevas, recordatorios y dinero del mes.",
      "Los avisos te dicen qué necesita tu atención (por ejemplo, precios viejos o la prensa dañada).",
      "Usa los botones grandes de abajo para las tareas de todos los días.",
    ],
  },
  recolecciones: {
    titulo: "Solicitudes y recolecciones",
    pasos: [
      "Las solicitudes que piden tus clientes desde el enlace llegan a la columna \"Nuevas\".",
      "Toca \"Programar\" para elegir el día, la franja, el operario y el vehículo.",
      "El operario la marca como \"Recolectado\" desde su celular y todo se actualiza solo.",
    ],
  },
  clientes: {
    titulo: "Clientes",
    pasos: [
      "Aquí están todas las personas y negocios que te entregan material.",
      "Busca por nombre, teléfono o barrio. Toca un cliente para ver su ficha completa.",
      "Desde la ficha puedes pedirle una recolección, escribirle por WhatsApp o ver sus puntos y certificados.",
    ],
  },
  inventario: {
    titulo: "Lo que tengo guardado",
    pasos: [
      "Cada recolección suma material aquí y cada venta lo resta. No tienes que digitar nada dos veces.",
      "Usa \"Trasladar\" para mover material entre ubicaciones y \"Prensar\" para convertir material suelto en pacas.",
      "Si se pierde material (derrame, humedad), regístralo con \"Ajuste o pérdida\" y escribe el motivo.",
    ],
  },
  comercio: {
    titulo: "Ventas",
    pasos: [
      "Registra tus compradores con el precio que pagan por cada material.",
      "Usa \"¿A quién me conviene vender?\" para comparar la ganancia real después del flete.",
      "Al registrar la venta, el inventario baja y el dinero entra solo a tus cuentas.",
    ],
  },
  transporte: {
    titulo: "Transporte",
    pasos: [
      "Registra tus vehículos con su rendimiento de combustible y las fechas del SOAT y la revisión.",
      "Guarda las tarifas de flete por destino para que el sistema calcule cuánto cuesta enviar la carga.",
      "Cada costo de un viaje pasa solo a \"Dinero\" como gasto de transporte.",
    ],
  },
  mapa: {
    titulo: "Mapa y rutas",
    pasos: [
      "En el mapa ves tus clientes y compradores. Toca un punto para ver sus datos.",
      "En \"Ruta del día\" elige la fecha y el vehículo, y toca \"Organizar la mejor ruta\".",
      "Guarda la ruta para que le aparezca al operario en su celular, listo para abrir en Google Maps.",
    ],
  },
  dinero: {
    titulo: "Dinero",
    pasos: [
      "Las ventas, los pagos a clientes y los gastos de transporte aparecen aquí solos.",
      "Usa \"Entró dinero\" o \"Salió dinero\" para lo demás (arriendo, insumos, nómina...).",
      "Descarga todo a Excel para tu contador cuando lo necesites.",
    ],
  },
  precios: {
    titulo: "Precios de mercado",
    pasos: [
      "Compara lo que pagas a tus clientes con lo que te pagan tus compradores.",
      "Agrega precios de referencia con su fuente y fecha para seguir el mercado.",
      "El semáforo te avisa cuando un precio lleva mucho tiempo sin actualizarse.",
    ],
  },
  certificados: {
    titulo: "Certificados de disposición final",
    pasos: [
      "Después de recoger aceite en un negocio, genera su certificado con un toque.",
      "Revisa la vista previa y toca \"Emitir certificado\". El número se asigna solo y no se repite.",
      "Envíalo por WhatsApp. Cualquier inspector puede comprobarlo escaneando el código QR.",
    ],
  },
  recordatorios: {
    titulo: "Recordatorios",
    pasos: [
      "Cada vez que se recoge material, el sistema calcula solo la próxima fecha.",
      "El semáforo te muestra a quién toca avisarle hoy.",
      "Toca \"Enviar recordatorio por WhatsApp\": se abre WhatsApp con el mensaje listo y solo tocas Enviar.",
    ],
  },
  puntos: {
    titulo: "Puntos y beneficios",
    pasos: [
      "Tus clientes ganan puntos cuando el operario confirma la cantidad que recogió.",
      "Los puntos se cambian por beneficios de tus negocios aliados. Cada canje da un cupón.",
      "El aliado valida el cupón en su página y tú ves todo el movimiento aquí.",
    ],
  },
  configuracion: {
    titulo: "Configuración",
    pasos: [
      "Aquí cambias el nombre, el logo y los colores de tu empresa. Se ven en todo el sistema.",
      "También ajustas materiales, precios de compra, mensajes de WhatsApp y recordatorios.",
      "Nada de esto requiere tocar código.",
    ],
  },
  operario: {
    titulo: "Tu trabajo de hoy",
    pasos: [
      "Toca \"Iniciar ruta\" para abrir Google Maps con todas tus paradas.",
      "Al llegar a cada parada, toca \"Recolectado\" y escribe la cantidad real.",
      "Si no se pudo recoger, toca \"No se pudo\" y elige el motivo.",
    ],
  },
};

export const TOUR_ADMIN = [
  { titulo: "¡Bienvenido a tu sistema!", texto: "En unos segundos te mostramos lo principal. Puedes saltar este recorrido y verlo después desde \"Ayuda\"." },
  { titulo: "Tu panel \"Hoy\"", texto: "Cada mañana entra aquí: verás las recolecciones del día, las solicitudes nuevas y cuánto dinero llevas en el mes." },
  { titulo: "Solicitudes y recolecciones", texto: "Lo que tus clientes piden desde el enlace llega aquí. Tú lo programas y el operario lo recoge." },
  { titulo: "Todo se conecta solo", texto: "Cuando el operario marca \"Recolectado\", sube el inventario, se registra el pago, el cliente gana puntos y se programa el próximo recordatorio." },
  { titulo: "Vende mejor", texto: "En \"Ventas\" el sistema te dice a quién te conviene vender cada material, contando el flete." },
  { titulo: "¿Dudas?", texto: "Cada pantalla tiene un botón \"¿Cómo funciona?\" con una explicación corta. ¡Éxitos!" },
];

export const TOUR_OPERARIO = [
  { titulo: "¡Hola! Este es tu celular de trabajo", texto: "Aquí ves tus paradas del día en orden." },
  { titulo: "Iniciar ruta", texto: "Toca el botón verde grande y se abre Google Maps con todas las paradas." },
  { titulo: "En cada parada", texto: "Toca \"Recolectado\" y escribe cuánto recogiste. Si no se pudo, toca \"No se pudo\"." },
  { titulo: "Gastos del camino", texto: "En \"Más\" registras combustible, peajes y parqueaderos. Toma foto del recibo si puedes." },
];

export const PROXIMAMENTE = [
  { titulo: "Orgánicos y compostaje", texto: "Recolección de residuos orgánicos. El material ya está creado y se activará pronto." },
  { titulo: "Publicidad automática", texto: "Publicaciones automáticas para redes de tus aliados y campañas por WhatsApp." },
  { titulo: "WhatsApp automático", texto: "Envío de mensajes sin tocar nada, con la API oficial de WhatsApp Business." },
  { titulo: "Facturación electrónica DIAN", texto: "Emitir facturas electrónicas desde el sistema." },
  { titulo: "Trabajo sin señal", texto: "Que el conductor pueda marcar recolecciones sin internet y se envíen al volver la señal." },
  { titulo: "Historial del recorrido GPS", texto: "Ver por dónde pasó el vehículo durante todo el día (hoy se ve dónde está ahora)." },
  { titulo: "Reportes ambientales oficiales", texto: "Formatos para entregar a la autoridad ambiental." },
  { titulo: "Conexión con Ecopuntos", texto: "Si se llega a un acuerdo con sus dueños, conectar con esa app." },
];
