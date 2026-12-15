"use client";

// Ventana para cancelar un ticket o un folio, con motivo obligatorio
import { useEffect, useRef, useState } from "react";
import { dinero } from "@/lib/formato";

const MOTIVOS = ["Error en el ticket", "Cliente canceló", "Ticket duplicado", "Otro"];

type Props = {
  folio: number;
  monto: number;
  onCerrar: () => void;
  onConfirmar: (motivo: string) => Promise<boolean>;
};

export default function ModalCancelar({ folio, monto, onCerrar, onConfirmar }: Props) {
  const [motivo, setMotivo] = useState("");
  const [otro, setOtro] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const refDialogo = useRef<HTMLDivElement>(null);

  const confirmar = async () => {
    if (ocupado) return;
    const m = motivo === "Otro" ? otro.trim() : motivo;
    if (!motivo) { setError("Elige un motivo."); return; }
    if (!m) { setError("Escribe el motivo."); return; }
    setOcupado(true);
    await onConfirmar(m);
    setOcupado(false);
  };

  const refConfirmar = useRef(confirmar);
  refConfirmar.current = confirmar;
  useEffect(() => {
    refDialogo.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onCerrar(); }
      else if (e.key === "Enter") { e.preventDefault(); refConfirmar.current(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,32,26,0.5)] p-4">
      <div ref={refDialogo} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="cancel-titulo"
        className="w-full max-w-[540px] bg-white rounded-2xl p-6 flex flex-col gap-3.5 shadow-2xl outline-none">
        <h2 id="cancel-titulo" className="text-[22px] font-bold">Cancelar ticket #{folio}</h2>
        <p className="text-[15px] leading-snug text-[#4A5A50]">
          {monto ? `Monto ${dinero(monto)}. ` : ""}No se suma al corte, pero el folio queda registrado con su motivo.
        </p>
        <div className="text-base font-semibold">Motivo</div>
        <div role="group" aria-label="Motivo de cancelación" className="grid grid-cols-2 gap-2">
          {MOTIVOS.map((m) => (
            <button key={m} type="button" aria-pressed={motivo === m} onClick={() => { setMotivo(m); setError(""); }}
              className={`h-[54px] rounded-[10px] text-base font-semibold border-2 ${motivo === m ? "bg-[#8A1F1F] text-white border-[#8A1F1F]" : "bg-white text-[#22302A] border-[#CDD3CB]"}`}>{m}</button>
          ))}
        </div>
        {motivo === "Otro" && (
          <input type="text" value={otro} autoFocus onChange={(e) => { setOtro(e.target.value); setError(""); }} aria-label="Escribe el motivo"
            placeholder="Escribe el motivo" className="h-[52px] rounded-lg border border-[#CDD3CB] text-lg px-3.5" />
        )}
        {error && <div role="alert" className="text-sm font-semibold text-[#8A1F1F]">{error}</div>}
        <div className="grid grid-cols-2 gap-2 mt-1">
          <button type="button" onClick={onCerrar} className="h-[58px] rounded-xl border-2 border-[#CDD3CB] bg-white text-lg font-bold">Volver</button>
          <button type="button" onClick={confirmar} disabled={ocupado} className="h-[58px] rounded-xl bg-[#8A1F1F] text-white text-lg font-bold disabled:opacity-50">
            {ocupado ? "Cancelando…" : "Cancelar ticket"}
          </button>
        </div>
      </div>
    </div>
  );
}
