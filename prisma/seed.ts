// Carga los datos de demostración: npm run seed
import { PrismaClient } from "@prisma/client";
import { sembrarDemo } from "../src/backend/demo/sembrar";

const db = new PrismaClient();

async function main() {
  const t = Date.now();
  console.log("Cargando datos de demostración...");
  await sembrarDemo(db);
  console.log(`Listo en ${((Date.now() - t) / 1000).toFixed(1)} s.`);
}

main()
  .catch((e) => {
    console.error("Algo salió mal cargando los datos de ejemplo:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
