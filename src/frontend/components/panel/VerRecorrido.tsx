"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Boton } from "../ui/Boton";
import { Recorrido } from "./Recorrido";

export function VerRecorrido({ rol }: { rol: string }) {
  const [ver, setVer] = useState(false);
  return (
    <>
      <Boton icono={<Sparkles className="size-5" />} onClick={() => setVer(true)}>Ver el recorrido de bienvenida</Boton>
      {ver && <Recorrido rol={rol} onCerrar={() => setVer(false)} />}
    </>
  );
}
