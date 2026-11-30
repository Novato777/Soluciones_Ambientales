"use client";
import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { entrarConClave } from "@/lib/acciones/sesion";
import { Entrada } from "@/components/ui/campos";
import { Boton } from "@/components/ui/Boton";

export function FormIngreso() {
  const [estado, accion, cargando] = useActionState(entrarConClave, null);
  return (
    <form action={accion} className="flex flex-col gap-4">
      <Entrada etiqueta="Correo" name="correo" type="email" autoComplete="username" placeholder="admin@demo.co" required />
      <Entrada etiqueta="Contraseña" name="clave" type="password" autoComplete="current-password" required error={estado && !estado.ok ? estado.error : null} ayuda="Usuarios de prueba: admin@demo.co u operario@demo.co · contraseña demo1234" />
      <Boton type="submit" variante="secundario" tamano="lg" ancho cargando={cargando} textoCargando="Entrando..." icono={<LogIn className="size-5" />}>
        Entrar
      </Boton>
    </form>
  );
}
