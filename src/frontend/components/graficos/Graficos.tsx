"use client";
// Pocos gráficos y simples: cada uno responde una pregunta del dueño.
// Colores validados (azul/naranja categóricos); la identidad nunca va solo por color:
// leyenda + tabla para 2 series, nombre en el eje para las barras horizontales.
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dinero } from "@/lib/formato";

const SERIE_1 = "#2a78d6";
const SERIE_2 = "#eb6834";
const TEXTO_2 = "#5E6B63";
const REJILLA = "#E3E6E1";

const compacto = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `$ ${(v / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (a >= 1000) return `$ ${Math.round(v / 1000).toLocaleString("es-CO")} mil`;
  return `$ ${v}`;
};

function Caja({ titulo, children, tabla }: { titulo: string; children: React.ReactNode; tabla?: React.ReactNode }) {
  return (
    <figure className="rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
      <figcaption className="mb-3 font-semibold">{titulo}</figcaption>
      {children}
      {tabla && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-semibold text-primario-oscuro">Ver como tabla</summary>
          <div className="mt-2 overflow-x-auto">{tabla}</div>
        </details>
      )}
    </figure>
  );
}

const estiloTooltip = { borderRadius: 10, border: "1px solid #E3E6E1", fontFamily: "inherit" };

/** Entró vs. salió por mes. */
export function GraficoEntroSalio({ datos, titulo }: { datos: { mes: string; entro: number; salio: number }[]; titulo: string }) {
  return (
    <Caja titulo={titulo} tabla={
      <table className="w-full text-sm"><thead><tr className="text-left text-texto-2"><th>Mes</th><th className="text-right">Entró</th><th className="text-right">Salió</th><th className="text-right">Ganancia</th></tr></thead>
        <tbody>{datos.map((d) => <tr key={d.mes} className="border-t border-borde"><td>{d.mes}</td><td className="cifra text-right">{dinero(d.entro)}</td><td className="cifra text-right">{dinero(d.salio)}</td><td className="cifra text-right">{dinero(d.entro - d.salio)}</td></tr>)}</tbody></table>
    }>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={datos} barGap={2} margin={{ left: 4, right: 4, top: 4 }}>
            <CartesianGrid vertical={false} stroke={REJILLA} />
            <XAxis dataKey="mes" tick={{ fill: TEXTO_2, fontSize: 13 }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={compacto} tick={{ fill: TEXTO_2, fontSize: 12 }} axisLine={false} tickLine={false} width={72} />
            <Tooltip formatter={(v) => dinero(Number(v))} contentStyle={estiloTooltip} cursor={{ fill: "#F6F7F4" }} />
            <Legend iconType="square" wrapperStyle={{ fontSize: 14 }} />
            <Bar dataKey="entro" name="Entró" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="salio" name="Salió" fill={SERIE_2} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Caja>
  );
}

/** Barras horizontales de una sola serie (el nombre va en el eje). */
export function GraficoBarras({ datos, titulo, formato = "dinero", unidad }: { datos: { nombre: string; valor: number }[]; titulo: string; formato?: "dinero" | "numero"; unidad?: string }) {
  const fmt = (v: number) => (formato === "dinero" ? dinero(v) : `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })}${unidad ? ` ${unidad}` : ""}`);
  return (
    <Caja titulo={titulo}>
      {datos.length === 0 ? <p className="py-8 text-center text-texto-2">Todavía no hay datos en este periodo.</p> : (
        // Barras en HTML: siempre se ven completas en un celular angosto y el valor va escrito al lado.
        <ul className="flex flex-col gap-3">
          {datos.map((d) => {
            const max = Math.max(...datos.map((x) => Math.abs(x.valor)), 1);
            const pct = Math.max(2, (Math.abs(d.valor) / max) * 100);
            return (
              <li key={d.nombre}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="min-w-0 truncate">{d.nombre}</span>
                  <b className={`cifra shrink-0 ${d.valor < 0 ? "text-peligro-texto" : ""}`}>{fmt(d.valor)}</b>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-fondo" aria-hidden>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: d.valor < 0 ? "#d64545" : SERIE_1 }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Caja>
  );
}

/** Línea de una sola serie en el tiempo (precio de un material). */
export function GraficoLinea({ datos, titulo, unidad }: { datos: { fecha: string; valor: number }[]; titulo: string; unidad: string }) {
  return (
    <Caja titulo={titulo} tabla={
      <table className="w-full text-sm"><tbody>{datos.map((d, i) => <tr key={i} className="border-t border-borde"><td>{d.fecha}</td><td className="cifra text-right">{dinero(d.valor)} por {unidad}</td></tr>)}</tbody></table>
    }>
      {datos.length < 2 ? <p className="py-8 text-center text-texto-2">Hace falta más de un precio para ver cómo cambia.</p> : (
        <div className="h-56">
          <ResponsiveContainer>
            <LineChart data={datos} margin={{ left: 4, right: 12, top: 8 }}>
              <CartesianGrid vertical={false} stroke={REJILLA} />
              <XAxis dataKey="fecha" tick={{ fill: TEXTO_2, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => dinero(v)} tick={{ fill: TEXTO_2, fontSize: 12 }} axisLine={false} tickLine={false} width={76} domain={["auto", "auto"]} />
              <Tooltip formatter={(v) => `${dinero(Number(v))} por ${unidad}`} contentStyle={estiloTooltip} />
              <Line type="monotone" dataKey="valor" name="Precio" stroke={SERIE_1} strokeWidth={2} dot={{ r: 4, fill: SERIE_1, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Caja>
  );
}
