"use client";

// Resumen del corte: mismos totales que el Excel, y cierre del día
import { useState } from "react";
import { dinero } from "@/lib/formato";
import type { Resumen } from "@/lib/tipos";

type Props = {
  r: Resumen;
  cerrado: boolean;
  puedeReabrir: boolean;
  onCerrar: () => Promise<boolean>;
  onReabrir: () => Promise<boolean>;
};

function Tarjeta({ titulo, valor, oscuro }: { titulo: string; valor: number; oscuro?: boolean }) {
  return (
    <div className={`rounded-[14px] p-4 flex flex-col gap-1.5 ${oscuro ? "bg-[#1F3D2E] text-white" : "bg-white border border-[#DDE2DA]"}`}>
      <span className={`text-sm ${oscuro ? "text-[#CFE3D6]" : "text-[#4A5A50]"}`}>{titulo}</span>
      <span className={`text-[26px] font-bold ${valor < 0 && !oscuro ? "text-[#8A1F1F]" : ""}`}>{dinero(valor)}</span>
    </div>
  );
}

const Fila = ({ l, v }: { l: string; v: number }) => (
  <div className="flex justify-between text-base py-[3px]"><span>{l}</span><span className="font-semibold">{dinero(v)}</span></div>
);

export default function ResumenCorte({ r, cerrado, puedeReabrir, onCerrar, onReabrir }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const accion = async () => {
    if (ocupado) return;
    if (!cerrado && !confirmando) { setConfirmando(true); return; }
    setOcupado(true);
    await (cerrado ? onReabrir() : onCerrar());
    setOcupado(false);
    setConfirmando(false);
  };

  return (
    <div className="h-full flex flex-col gap-4 min-h-0">
      <div className="grid grid-cols-5 gap-3">
        <Tarjeta titulo="Total ventas comedor" valor={r.total_comedor} />
        <Tarjeta titulo="Total ingresos" valor={r.total_ingresos} />
        <Tarjeta titulo="Efectivo en caja" valor={r.efectivo_caja} />
        <Tarjeta titulo="Dinero en tarjetas" valor={r.dinero_tarjetas} />
        <Tarjeta titulo="Ganancia del día" valor={r.ganancia} oscuro />
      </div>
      <div className="flex-1 min-h-0 grid grid-cols-2 gap-4">
        <section aria-label="Ingresos" className="bg-white rounded-[14px] border border-[#DDE2DA] p-[18px] flex flex-col gap-2 overflow-y-auto">
          <h2 className="text-lg font-bold mb-1">Ingresos</h2>
          <Fila l="Tickets en efectivo" v={r.t_ef} /><Fila l="Tickets con tarjeta" v={r.t_tj} /><Fila l="Tickets por transferencia" v={r.t_tr} />
          <Fila l="DIDI en efectivo" v={r.d_ef} /><Fila l="DIDI depósito semanal" v={r.total_comedor - r.t_ef - r.t_tj - r.t_tr - r.d_ef} />
          <Fila l="Puntos de venta · efectivo" v={r.p_ef} /><Fila l="Puntos de venta · tarjeta" v={r.p_tj} /><Fila l="Puntos de venta · transferencia" v={r.p_tr} />
          <p className="mt-auto text-sm text-[#4A5A50]">DIDI con tarjeta (solo registro): {dinero(r.d_tj)}. No suma hasta el depósito semanal. Tickets cancelados: {r.cancelados}.</p>
        </section>
        <section aria-label="Salidas" className="bg-white rounded-[14px] border border-[#DDE2DA] p-[18px] flex flex-col gap-2 overflow-y-auto">
          <h2 className="text-lg font-bold mb-1">Salidas</h2>
          <Fila l="Gastos en efectivo" v={r.g_ef} /><Fila l="Gastos con tarjeta" v={r.g_tj} />
          <Fila l="Sueldos en efectivo" v={r.su_ef} /><Fila l="Sueldos con tarjeta" v={r.su_tj} />
          <Fila l="Personales en efectivo" v={r.pe_ef} /><Fila l="Personales con tarjeta" v={r.pe_tj} />
          <div className="mt-auto flex items-center justify-between gap-3">
            <span className="text-sm text-[#4A5A50]">
              {confirmando
                ? "Al cerrar ya no se podrá cambiar nada. Toca otra vez para confirmar."
                : cerrado && !puedeReabrir
                  ? "Corte cerrado. Solo gerencia puede reabrirlo."
                  : "Ganancia = ingresos − gastos − sueldos. Los gastos personales solo restan del efectivo en caja."}
            </span>
            {confirmando && (
              <button type="button" onClick={() => setConfirmando(false)} className="flex-none h-14 px-4 rounded-xl border-2 border-[#CDD3CB] bg-white font-bold">Volver</button>
            )}
            {(!cerrado || puedeReabrir) && (
              <button type="button" onClick={accion} disabled={ocupado}
                className={`flex-none h-14 px-5 rounded-xl text-lg font-bold border-2 border-[#1F3D2E] disabled:opacity-50 ${cerrado ? "bg-white text-[#1F3D2E]" : "bg-[#1F3D2E] text-white"}`}>
                {ocupado ? "Guardando…" : cerrado ? "Reabrir corte" : confirmando ? "Sí, cerrar corte" : "Cerrar corte"}
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
