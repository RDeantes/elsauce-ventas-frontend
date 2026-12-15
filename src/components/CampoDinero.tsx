"use client";

// Campo de dinero que guarda al salir del campo o con Enter (solo si cambió)
import { useEffect, useState } from "react";
import { limpiarMonto, num } from "@/lib/formato";

type Props = {
  valor: number;
  onGuardar: (v: number) => Promise<boolean> | void;
  deshabilitado?: boolean;
  etiqueta: string;
  id?: string;
  className?: string;
};

export default function CampoDinero({ valor, onGuardar, deshabilitado, etiqueta, id, className }: Props) {
  const [texto, setTexto] = useState(valor ? String(valor) : "");
  useEffect(() => { setTexto(valor ? String(valor) : ""); }, [valor]);

  const guardar = async () => {
    const v = Math.round(num(texto) * 100) / 100;
    if (v === (valor || 0)) return;
    const ok = await onGuardar(v);
    if (ok === false) setTexto(valor ? String(valor) : "");
  };

  return (
    <input id={id} type="text" inputMode="decimal" aria-label={etiqueta} placeholder="0" value={texto} disabled={deshabilitado}
      onChange={(e) => setTexto(limpiarMonto(e.target.value))}
      onBlur={guardar}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      className={className || "h-[50px] w-full rounded-lg border border-[#CDD3CB] text-[19px] px-3 text-right disabled:bg-[#F1F2EE]"} />
  );
}
