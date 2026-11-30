"use client";
import { useState } from "react";
import { Calculator, ShoppingCart } from "lucide-react";
import { costoTarifa, type TarifaBasica } from "@/lib/servicios/comparador";
import { dinero, numero } from "@/lib/formato";
import { BotonEnlace } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { CampoNumero, Selector } from "../ui/campos";

export function CalculadoraFlete({ tarifas }: { tarifas: (TarifaBasica & { telefono: string })[] }) {
  const destinos = [...new Set(tarifas.map((t) => t.destino))];
  const [destino, setDestino] = useState(destinos[0] ?? "");
  const [kg, setKg] = useState<number | null>(1200);
  const opciones = tarifas.filter((t) => t.destino === destino).map((t) => ({ t, costo: costoTarifa(t, kg ?? 0) })).sort((a, b) => a.costo - b.costo);
  const mejor = opciones[0];
  return (
    <Tarjeta className="flex max-w-2xl flex-col gap-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Calculator className="size-6 text-primario" aria-hidden /> Calculadora de flete</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Selector etiqueta="Destino" value={destino} onChange={(e) => setDestino(e.target.value)} opciones={destinos.map((d) => ({ valor: d, texto: d }))} />
        <CampoNumero etiqueta="Cantidad" unidad="kg" valor={kg} onCambio={setKg} ayuda="Si es aceite: litros x 0,92 ≈ kg" />
      </div>
      {mejor && kg ? (
        <>
          <p className="rounded-[12px] bg-primario-suave p-4 text-lg">Enviar <b>{numero(kg, 0)} kg</b> a <b>{destino}</b> cuesta aprox. <b>{dinero(mejor.costo)}</b> con {mejor.t.transportador}.</p>
          {opciones.length > 1 && <ul className="text-texto-2">{opciones.slice(1).map((o) => <li key={o.t.id}>Con {o.t.transportador}: {dinero(o.costo)}</li>)}</ul>}
          <BotonEnlace href={`/comercio/vender?flete=${mejor.costo}`} variante="secundario" icono={<ShoppingCart className="size-5" />}>Usar en una venta</BotonEnlace>
        </>
      ) : <p className="text-texto-2">Elige un destino y escribe la cantidad.</p>}
    </Tarjeta>
  );
}
