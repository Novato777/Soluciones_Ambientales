import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@frontend": path.resolve(__dirname, "src/frontend"),
      "@backend": path.resolve(__dirname, "src/backend"),
      "@shared": path.resolve(__dirname, "src/shared"),
      "@/components": path.resolve(__dirname, "src/frontend/components"),
      "@/lib/acciones": path.resolve(__dirname, "src/backend/acciones"),
      "@/lib/servicios": path.resolve(__dirname, "src/backend/servicios"),
      "@/lib/operaciones": path.resolve(__dirname, "src/backend/operaciones"),
      "@/lib/demo": path.resolve(__dirname, "src/backend/demo"),
      "@/lib/pdf": path.resolve(__dirname, "src/backend/pdf"),
      "@/lib/certificados-datos": path.resolve(__dirname, "src/backend/certificados-datos"),
      "@/lib/db": path.resolve(__dirname, "src/backend/db"),
      "@/lib/consultas": path.resolve(__dirname, "src/backend/consultas"),
      "@/lib/reportes": path.resolve(__dirname, "src/backend/reportes"),
      "@/lib/historial": path.resolve(__dirname, "src/backend/historial"),
      "@/lib/mensajeria": path.resolve(__dirname, "src/backend/mensajeria"),
      "@/lib/sesion": path.resolve(__dirname, "src/backend/sesion"),
      "@/lib/clave": path.resolve(__dirname, "src/backend/clave"),
      "@/lib/permisos": path.resolve(__dirname, "src/backend/permisos"),
      "@/lib/clima": path.resolve(__dirname, "src/shared/clima"),
      "@/lib/color": path.resolve(__dirname, "src/shared/color"),
      "@/lib/constantes": path.resolve(__dirname, "src/shared/constantes"),
      "@/lib/datos": path.resolve(__dirname, "src/backend/datos"),
      "@/lib/entidades": path.resolve(__dirname, "src/shared/entidades"),
      "@/lib/fechas": path.resolve(__dirname, "src/shared/fechas"),
      "@/lib/formato": path.resolve(__dirname, "src/shared/formato"),
      "@/lib/opciones": path.resolve(__dirname, "src/backend/opciones"),
      "@/lib/textos": path.resolve(__dirname, "src/shared/textos"),
      "@/lib/navegacion": path.resolve(__dirname, "src/shared/navegacion"),
    },
  },
  test: { include: ["src/**/*.test.ts"] },
});
