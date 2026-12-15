"use client";

// Paneles de totales a la derecha de Comedor y DIDI
import { dinero } from "@/lib/formato";
import type { Resumen } from "@/lib/tipos";
import CampoDinero from "./CampoDinero";

const fila = "flex justify-between text-[17px]";

export function RielComedor({ r }: { r: Resumen }) {
  const sub = r.t_ef + r.t_tj + r.t_tr;
  return (
    <aside aria-label="Totales de tickets" className="bg-white rounded-[14px] border border-[#DDE2DA] p-[18px] flex flex-col gap-3.5 min-h-0">
      <h2 className="text-[19px] font-bold">Totales de tickets</h2>
      <div className={fila}><span>Efectivo</span><span className="font-semibold">{dinero(r.t_ef)}</span></div>
      <div className={fila}><span>Tarjeta</span><span className="font-semibold">{dinero(r.t_tj)}</span></div>
      <div className={fila}><span>Transferencia</span><span className="font-semibold">{dinero(r.t_tr)}</span></div>
      <div className="h-px bg-[#E1E5DE]" />
      <div className="flex flex-col gap-1"><span className="text-[15px] text-[#4A5A50]">Subtotal tickets</span><span className="text-[32px] font-bold">{dinero(sub)}</span></div>
      <div className="flex flex-col gap-1"><span className="text-[15px] text-[#4A5A50]">Ticket promedio</span><span className="text-2xl font-bold">{dinero(r.tickets_comedor ? sub / r.tickets_comedor : 0)}</span></div>
      <div className="mt-auto p-3 rounded-[10px] bg-[#EEF5F0] text-sm leading-snug text-[#2B3A31]">
        <b>Con teclado:</b> números para escribir, Enter agrega, Tab cambia entre ticket y monto, E/T/R elige Efectivo, Tarjeta o Transferencia, Esc limpia.
      </div>
    </aside>
  );
}

export function RielDidi({ r, deposito, cerrado, onDeposito }: { r: Resumen; deposito: number; cerrado: boolean; onDeposito: (v: number) => Promise<boolean> }) {
  return (
    <aside aria-label="Totales DIDI" className="bg-white rounded-[14px] border border-[#DDE2DA] p-[18px] flex flex-col gap-3 min-h-0">
      <h2 className="text-[19px] font-bold">Totales DIDI</h2>
      <div className="flex flex-col gap-0.5">
        <div className={fila}><span>Efectivo</span><span className="font-bold">{dinero(r.d_ef)}</span></div>
        <span className="text-[13px] text-[#4A5A50]">Suma hoy como ingreso.</span>
      </div>
      <div className="flex flex-col gap-0.5">
        <div className={fila}><span>Tarjeta</span><span className="font-bold">{dinero(r.d_tj)}</span></div>
        <span className="text-[13px] text-[#4A5A50]">Solo registro: se cobra con el depósito semanal.</span>
      </div>
      <div className="h-px bg-[#E1E5DE]" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="didi-dep" className="text-base font-semibold">Depósito semanal de DIDI</label>
        <CampoDinero id="didi-dep" etiqueta="Depósito semanal de DIDI" valor={deposito} deshabilitado={cerrado} onGuardar={onDeposito}
          className="h-[52px] rounded-lg border border-[#CDD3CB] text-xl px-3 text-right disabled:bg-[#F1F2EE]" />
        <span className="text-[13px] text-[#4A5A50]">Solo el día que llega. Suma como ingreso.</span>
      </div>
      <div className="mt-auto flex flex-col gap-1"><span className="text-[15px] text-[#4A5A50]">DIDI que suma hoy</span><span className="text-[30px] font-bold">{dinero(r.d_ef + deposito)}</span></div>
      <span className="text-[13px] leading-snug text-[#4A5A50]"><b>Con teclado:</b> números, Enter agrega, Tab cambia de campo, E/T elige Efectivo o Tarjeta, Esc limpia.</span>
    </aside>
  );
}
