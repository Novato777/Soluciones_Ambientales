export default function Cargando() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <p className="sr-only">Cargando...</p>
      <div className="mb-3 h-8 w-64 rounded-[10px] bg-borde" />
      <div className="mb-6 h-5 w-96 max-w-full rounded-[10px] bg-borde" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-36 rounded-[12px] bg-superficie" />)}
      </div>
      <div className="mt-6 h-64 rounded-[12px] bg-superficie" />
    </div>
  );
}
