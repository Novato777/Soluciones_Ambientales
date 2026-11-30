// fuenteDePrecios: interfaz para conectar en el futuro una fuente automática de
// precios de referencia (reporte de compradores, gremios, índice internacional del
// aceite usado), sin cambiar las pantallas. En la demo los precios se ingresan a mano.

export interface PrecioReferencia {
  materialClave: string;
  estadoMaterial: string;
  valor: number;
  unidad: string;
  fuente: string;
  fecha: string;
}

export interface FuenteDePrecios {
  nombre: string;
  /** Devuelve los precios más recientes que conoce esta fuente. */
  obtener(): Promise<PrecioReferencia[]>;
}

/** Fuente manual: no consulta nada; los precios los escribe la persona. */
export const fuenteManual: FuenteDePrecios = {
  nombre: "Ingreso manual",
  async obtener() {
    return [];
  },
};

export const fuentesActivas: FuenteDePrecios[] = [fuenteManual];
