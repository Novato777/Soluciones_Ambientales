// Prepara la base de datos de la demo la primera vez que se ejecuta "npm run dev".
// Si el archivo de la base no existe: crea las tablas y carga los datos de ejemplo.
import { existsSync, copyFileSync } from "node:fs";
import { execSync } from "node:child_process";

if (!existsSync(".env")) copyFileSync(".env.example", ".env");
const db = "prisma/demo.db";
const run = (cmd) => execSync(cmd, { stdio: "inherit" });

if (!existsSync(db)) {
  console.log("\n> Primera vez: creando la base de datos de la demo...\n");
  run("npx prisma db push --skip-generate");
  run("npx tsx prisma/seed.ts");
} else {
  run("npx prisma db push --skip-generate");
}
