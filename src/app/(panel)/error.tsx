"use client";
import { RotateCcw, House } from "lucide-react";
import { Boton, BotonEnlace } from "@/components/ui/Boton";

export default function ErrorPanel({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-bold">Algo salió mal, inténtalo de nuevo.</h1>
      <p className="text-texto-2">No se perdió nada de lo que tenías guardado. Si sigue pasando, revisa tu conexión a internet.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Boton onClick={reset} icono={<RotateCcw className="size-5" />}>Intentar de nuevo</Boton>
        <BotonEnlace href="/inicio" variante="secundario" icono={<House className="size-5" />}>Ir al inicio</BotonEnlace>
      </div>
    </div>
  );
}
