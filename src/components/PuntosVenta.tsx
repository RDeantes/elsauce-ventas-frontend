"use client";

// Ventas en los puntos de venta (Oxxo, Gaso, etc.)
import { apiCorte } from "@/lib/api";
import { dinero } from "@/lib/formato";
import type { CorteCompleto, Punto } from "@/lib/tipos";
import CampoDinero from "./CampoDinero";

type Props = { fecha: string; corte: CorteCompleto; cerrado: boolean; ejecutar: (fn: () => Promise<CorteCompleto>) => Promise<boolean> };
const COLS = "minmax(0,1.4fr) repeat(3, minmax(0,1fr)) minmax(0,1fr)";

export default function PuntosVenta({ fecha, corte, cerrado, ejecutar }: Props) {
  const guardar = (p: Punto, campo: "efectivo" | "tarjeta" | "transferencia", v: number) =>
    ejecutar(() => apiCorte.guardarPunto(fecha, p.id_punto, { efectivo: p.efectivo, tarjeta: p.tarjeta, transferencia: p.transferencia, [campo]: v }));
  const tot = corte.puntos.reduce((a, p) => ({ ef: a.ef + p.efectivo, tj: a.tj + p.tarjeta, tr: a.tr + p.transferencia }), { ef: 0, tj: 0, tr: 0 });

  return (
    <section aria-label="Ventas en puntos de venta" className="h-full bg-white rounded-[14px] border border-[#DDE2DA] px-[22px] py-[18px] flex flex-col gap-2 overflow-y-auto">
      <h2 className="text-xl font-bold mb-1.5">Ventas en puntos de venta</h2>
      <div className="grid gap-3 text-sm font-semibold text-[#4A5A50] px-1" style={{ gridTemplateColumns: COLS }}>
        <span>Punto de venta</span><span>Efectivo</span><span>Tarjeta</span><span>Transferencia</span><span className="text-right">Total</span>
      </div>
      {corte.puntos.map((p) => (
        <div key={p.id_punto} className="grid gap-3 items-center px-1" style={{ gridTemplateColumns: COLS }}>
          <span className="text-[17px] font-semibold">{p.nombre}</span>
          <CampoDinero etiqueta={`${p.nombre} efectivo`} valor={p.efectivo} deshabilitado={cerrado} onGuardar={(v) => guardar(p, "efectivo", v)} />
          <CampoDinero etiqueta={`${p.nombre} tarjeta`} valor={p.tarjeta} deshabilitado={cerrado} onGuardar={(v) => guardar(p, "tarjeta", v)} />
          <CampoDinero etiqueta={`${p.nombre} transferencia`} valor={p.transferencia} deshabilitado={cerrado} onGuardar={(v) => guardar(p, "transferencia", v)} />
          <span className="text-right text-lg font-bold">{dinero(p.efectivo + p.tarjeta + p.transferencia)}</span>
        </div>
      ))}
      <div className="mt-auto grid gap-3 pt-3.5 px-1 border-t border-[#E1E5DE] text-lg font-bold" style={{ gridTemplateColumns: COLS }}>
        <span>Total puntos</span><span className="text-right">{dinero(tot.ef)}</span><span className="text-right">{dinero(tot.tj)}</span>
        <span className="text-right">{dinero(tot.tr)}</span><span className="text-right">{dinero(tot.ef + tot.tj + tot.tr)}</span>
      </div>
      <p className="text-sm text-[#4A5A50]">Cada cantidad se guarda al salir del campo.</p>
    </section>
  );
}
