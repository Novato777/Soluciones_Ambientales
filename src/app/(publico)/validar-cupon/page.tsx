import { Validador } from "./Validador";

export const metadata = { title: "Validar cupón" };

export default function ValidarCupon() {
  return (
    <>
      <h1 className="mb-1 text-[28px] font-bold">Validar cupón</h1>
      <p className="mb-4 text-lg text-texto-2">Para negocios aliados: escribe tu PIN y el código que te muestra el cliente.</p>
      <Validador />
    </>
  );
}
