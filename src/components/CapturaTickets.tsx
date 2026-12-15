"use client";

// Captura de tickets con calculadora (Comedor y DIDI). También acepta teclado.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiCorte } from "@/lib/api";
import { dinero, num, METODO } from "@/lib/formato";
import type { Canal, CorteCompleto, Ticket } from "@/lib/tipos";
import ModalCancelar from "./ModalCancelar";

type Metodo = "EFECTIVO" | "TARJETA" | "TRANSFERENCIA";
type Campo = "folio" | "monto" | "p_EFECTIVO" | "p_TARJETA" | "p_TRANSFERENCIA";
type Partes = Record<Metodo, string>;
type Cancelando = { folio: number; monto: number; ticket: Ticket | null };

const PARTES_VACIAS: Partes = { EFECTIVO: "", TARJETA: "", TRANSFERENCIA: "" };
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const ABREV: Record<Metodo, string> = { EFECTIVO: "Ef", TARJETA: "Tj", TRANSFERENCIA: "Tr" };

type Props = {
  canal: Canal;
  fecha: string;
  corte: CorteCompleto;
  cerrado: boolean;
  ejecutar: (fn: () => Promise<CorteCompleto>) => Promise<boolean>;
  rail: React.ReactNode;
};

export default function CapturaTickets({ canal, fecha, corte, cerrado, ejecutar, rail }: Props) {
  const esDidi = canal === "DIDI";
  const lista = esDidi ? corte.tickets.didi : corte.tickets.comedor;
  const metodos: Metodo[] = esDidi ? ["EFECTIVO", "TARJETA"] : ["EFECTIVO", "TARJETA", "TRANSFERENCIA"];

  const [monto, setMonto] = useState("");
  const [folio, setFolio] = useState("");
  const [campo, setCampo] = useState<Campo>("monto");
  const [metodo, setMetodo] = useState<Metodo>("EFECTIVO");
  const [dividir, setDividir] = useState(false);
  const [partes, setPartes] = useState<Partes>(PARTES_VACIAS);
  const [editando, setEditando] = useState<Ticket | null>(null);
  const [reactivando, setReactivando] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [filtroAbierto, setFiltroAbierto] = useState(false);
  const [orden, setOrden] = useState<"desc" | "asc">("desc");
  const [cancelando, setCancelando] = useState<Cancelando | null>(null);

  const refMonto = useRef("");
  refMonto.current = monto;
  const siguienteFolio = useMemo(() => lista.reduce((a, t) => Math.max(a, t.folio), 0) + 1, [lista]);

  const limpiar = useCallback(() => {
    setMonto(""); setFolio(""); setCampo("monto"); setMetodo("EFECTIVO");
    setDividir(false); setPartes(PARTES_VACIAS); setEditando(null); setReactivando(false); setError("");
  }, []);

  // Al cambiar de día o de pestaña se limpia la captura
  useEffect(() => { limpiar(); setFiltro("todos"); setFiltroAbierto(false); }, [fecha, canal, limpiar]);

  // ---------- Calculadora ----------
  const press = useCallback((k: string) => {
    if (cerrado) return;
    setError("");
    if (campo === "folio") {
      setFolio((f) => {
        if (k === "⌫") return f.slice(0, -1);
        if (k === "." || f.length >= 6) return f;
        return f === "0" ? k : f + k;
      });
      return;
    }
    const editar = (m: string) => {
      if (k === "⌫") return m.slice(0, -1);
      if (k === ".") return m.includes(".") ? m : (m || "0") + ".";
      if (m.includes(".") && m.split(".")[1].length >= 2) return m;
      if (m.replace(".", "").length >= 7) return m;
      return m === "0" ? k : m + k;
    };
    if (campo.startsWith("p_")) {
      const pm = campo.slice(2) as Metodo;
      setPartes((p) => ({ ...p, [pm]: editar(p[pm]) }));
    } else {
      setMonto(editar);
    }
  }, [campo, cerrado]);

  // Al tocar una parte vacía del pago dividido, se llena con lo que falta
  const elegirParte = useCallback((m: Metodo) => {
    setPartes((p) => {
      if (p[m]) return p;
      const otras = num(p.EFECTIVO) + num(p.TARJETA) + num(p.TRANSFERENCIA);
      const falta = Math.round((num(monto) - otras) * 100) / 100;
      return falta > 0 && otras > 0 ? { ...p, [m]: String(falta) } : p;
    });
    setCampo(`p_${m}` as Campo);
    setError("");
  }, [monto]);

  const sumaPartes = num(partes.EFECTIVO) + num(partes.TARJETA) + num(partes.TRANSFERENCIA);
  const falta = Math.round((num(monto) - sumaPartes) * 100) / 100;

  // ---------- Guardar ----------
  const guardar = useCallback(async () => {
    if (cerrado || ocupado) return;
    const v = Math.round(num(monto) * 100) / 100;
    if (!v) { setError("Escribe el monto del ticket."); setCampo("monto"); return; }
    // Sin folio tecleado, el servidor pone el siguiente (así no chocan dos tickets seguidos)
    const f = folio ? parseInt(folio, 10) : editando ? editando.folio : null;
    if (folio && !f) { setError("El número de ticket no es válido."); setCampo("folio"); return; }
    if (f && lista.some((t) => t.folio === f && t.id !== editando?.id)) {
      setError(`El ticket #${f} ya está capturado.`); setCampo("folio"); return;
    }
    let datos: Record<string, unknown> = { canal, monto: v, metodo };
    if (f) datos.folio = f;
    if (dividir) {
      const p = { efectivo: num(partes.EFECTIVO), tarjeta: num(partes.TARJETA), transferencia: num(partes.TRANSFERENCIA) };
      const usados = Object.values(p).filter((x) => x > 0).length;
      if (usados < 2) { setError("Un pago dividido necesita al menos dos formas de pago."); return; }
      if (Math.abs(p.efectivo + p.tarjeta + p.transferencia - v) > 0.004) {
        setError(`Las partes suman ${dinero(p.efectivo + p.tarjeta + p.transferencia)} y el ticket es de ${dinero(v)}.`); return;
      }
      datos = { ...datos, metodo: "MIXTO", ...p };
    }
    if (!editando) {
      // Ticket nuevo: se limpia al instante para seguir capturando; si falla, regresan sus datos
      const respaldo = { monto, folio, metodo, dividir, partes };
      limpiar();
      const ok = await ejecutar(() => apiCorte.agregarTicket(fecha, datos));
      if (!ok && !refMonto.current) {
        setMonto(respaldo.monto); setFolio(respaldo.folio); setMetodo(respaldo.metodo);
        setDividir(respaldo.dividir); setPartes(respaldo.partes);
      }
      return;
    }
    setOcupado(true);
    const ok = await ejecutar(() =>
      reactivando ? apiCorte.reactivarTicket(fecha, editando.id, datos) : apiCorte.corregirTicket(fecha, editando.id, datos)
    );
    setOcupado(false);
    if (ok) limpiar();
  }, [cerrado, ocupado, monto, folio, editando, reactivando, lista, canal, metodo, dividir, partes, ejecutar, fecha, limpiar]);

  const empezarEdicion = (t: Ticket, reactivar = false) => {
    if (cerrado) return;
    const mixto = t.metodo === "MIXTO";
    setEditando(t);
    setReactivando(reactivar);
    setFolio(String(t.folio));
    setMonto(t.monto ? String(t.monto) : "");
    setMetodo(mixto || reactivar && !t.monto ? "EFECTIVO" : (t.metodo as Metodo));
    setDividir(mixto);
    setPartes(mixto
      ? { EFECTIVO: t.efectivo ? String(t.efectivo) : "", TARJETA: t.tarjeta ? String(t.tarjeta) : "", TRANSFERENCIA: t.transferencia ? String(t.transferencia) : "" }
      : PARTES_VACIAS);
    setCampo("monto");
    setError("");
  };

  const reactivar = async (t: Ticket) => {
    if (cerrado) return;
    if (!t.monto) { empezarEdicion(t, true); return; } // folio cancelado sin monto: hay que capturarlo
    await ejecutar(() => apiCorte.reactivarTicket(fecha, t.id));
  };

  const pedirCancelarFolio = () => {
    if (cerrado) return;
    const f = folio ? parseInt(folio, 10) : siguienteFolio;
    if (!f) { setError("El número de ticket no es válido."); setCampo("folio"); return; }
    if (lista.some((t) => t.folio === f)) { setError(`El ticket #${f} ya está en la lista. Cancélalo desde ahí con la ✕.`); setCampo("folio"); return; }
    setCancelando({ folio: f, monto: num(monto), ticket: null });
  };

  const confirmarCancelacion = async (motivo: string) => {
    if (!cancelando) return false;
    const c = cancelando;
    const ok = await ejecutar(() =>
      c.ticket
        ? apiCorte.cancelarTicket(fecha, c.ticket.id, motivo)
        : apiCorte.cancelarFolio(fecha, { canal, folio: c.folio, monto: c.monto, motivo })
    );
    if (ok) {
      setCancelando(null);
      if (!c.ticket || editando?.id === c.ticket.id) limpiar();
    }
    return ok;
  };

  // ---------- Teclado ----------
  const refTeclado = useRef<(e: KeyboardEvent) => void>(() => {});
  refTeclado.current = (e: KeyboardEvent) => {
    if (cancelando || cerrado || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    const tag = t?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { e.preventDefault(); press(k); return; }
    if (k === "." || k === "," || k === "Decimal") { e.preventDefault(); press("."); return; }
    if (k === "Backspace" || k === "Delete") { e.preventDefault(); press("⌫"); return; }
    if (k === "Enter") { e.preventDefault(); guardar(); return; }
    if (k === "Escape") { e.preventDefault(); limpiar(); return; }
    if (k === "Tab") {
      e.preventDefault();
      const ordenCampos: Campo[] = dividir ? ["folio", "monto", ...metodos.map((m) => `p_${m}` as Campo)] : ["folio", "monto"];
      let i = ordenCampos.indexOf(campo); if (i < 0) i = 1;
      const sig = ordenCampos[(i + (e.shiftKey ? ordenCampos.length - 1 : 1)) % ordenCampos.length];
      if (sig.startsWith("p_")) elegirParte(sig.slice(2) as Metodo); else setCampo(sig);
      return;
    }
    const mapa: Record<string, Metodo> = { e: "EFECTIVO", t: "TARJETA", r: "TRANSFERENCIA" };
    const m = mapa[k.toLowerCase()];
    if (m && metodos.includes(m)) { e.preventDefault(); if (dividir) elegirParte(m); else setMetodo(m); }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => refTeclado.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ---------- Lista ----------
  const filtros = esDidi
    ? [["todos", "Todos"], ["EFECTIVO", "Efectivo"], ["TARJETA", "Tarjeta"], ["cancelados", "Cancelados"]]
    : [["todos", "Todos"], ["EFECTIVO", "Efectivo"], ["TARJETA", "Tarjeta"], ["TRANSFERENCIA", "Transferencia"], ["MIXTO", "Dividido"], ["cancelados", "Cancelados"]];
  const visibles = lista
    .filter((t) => filtro === "todos" ? true : filtro === "cancelados" ? t.cancelado : !t.cancelado && t.metodo === filtro)
    .sort((a, b) => (orden === "asc" ? a.folio - b.folio : b.folio - a.folio));
  const activos = lista.filter((t) => !t.cancelado);
  const nCanc = lista.length - activos.length;
  const etiquetaFiltro = filtros.find((x) => x[0] === filtro)?.[1] || "Todos";
  const encabezadoLista = filtro !== "todos"
    ? `Mostrando ${visibles.length} de ${lista.length} · ${dinero(visibles.filter((t) => !t.cancelado).reduce((a, t) => a + t.monto, 0))}`
    : `${activos.length} tickets${nCanc ? ` · ${nCanc} ${nCanc === 1 ? "cancelado" : "cancelados"}` : ""}`;

  const titulo = editando
    ? (reactivando ? `Reactivando ticket #${editando.folio}` : `Corrigiendo ticket #${editando.folio}`)
    : esDidi ? "Nuevo ticket DIDI" : "Nuevo ticket";
  const avisoDividir = dividir && num(monto) ? (falta > 0 ? ` · faltan ${dinero(falta)}` : falta < 0 ? ` · sobran ${dinero(-falta)}` : " · completo") : "";
  const marco = (activo: boolean) => (activo ? "border-[3px] border-[#2F6B4F]" : "border-[3px] border-transparent");
  const pill = (m: string, on: boolean) =>
    on ? { background: METODO[m].solid, color: "#fff", border: `2px solid ${METODO[m].solid}` } : { background: "#fff", color: "#22302A", border: "2px solid #CDD3CB" };

  return (
    <div className="h-full grid gap-4" style={{ gridTemplateColumns: "392px minmax(0,1fr) 292px" }}>
      {/* Captura */}
      <section aria-label="Captura de ticket" className="bg-white rounded-[14px] border border-[#DDE2DA] p-[18px] flex flex-col gap-3 min-h-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold text-[#4A5A50]">{titulo}{avisoDividir}</span>
          {!esDidi && (
            <button type="button" disabled={cerrado} onClick={() => { setDividir((d) => !d); setPartes(PARTES_VACIAS); setCampo(!dividir && monto ? "p_EFECTIVO" : "monto"); setError(""); }}
              aria-pressed={dividir}
              className={`h-10 px-3.5 rounded-lg text-sm font-bold border-2 border-[#2F6B4F] disabled:opacity-40 ${dividir ? "bg-[#2F6B4F] text-white" : "bg-white text-[#1D4D36]"}`}>
              {dividir ? "Un solo pago" : "Dividir pago"}
            </button>
          )}
        </div>

        <div className="grid gap-2.5" style={{ gridTemplateColumns: "128px minmax(0,1fr)" }}>
          <button type="button" onClick={() => setCampo("folio")} aria-pressed={campo === "folio"} aria-label="Número de ticket"
            className={`h-[72px] rounded-[10px] bg-[#F3F4EF] flex flex-col items-start justify-center px-3 ${marco(campo === "folio")}`}>
            <span className="text-xs font-semibold text-[#4A5A50]">Ticket</span>
            <span className={`text-[28px] font-bold ${folio ? "text-[#1E2A23]" : "text-[#8A968E]"}`}>#{folio || (editando ? editando.folio : siguienteFolio)}</span>
          </button>
          <button type="button" onClick={() => setCampo("monto")} aria-pressed={campo === "monto"} aria-label="Monto"
            className={`h-[72px] rounded-[10px] bg-[#F3F4EF] flex flex-col items-end justify-center px-4 ${marco(campo === "monto")}`}>
            <span className="text-xs font-semibold text-[#4A5A50]">Monto</span>
            <span aria-live="polite" className={`text-[38px] font-bold leading-tight ${monto ? "text-[#1E2A23]" : "text-[#8A968E]"}`}>${monto || "0"}</span>
          </button>
        </div>

        {error && <div role="alert" className="text-sm font-semibold text-[#8A1F1F]">{error}</div>}

        <div className="grid grid-cols-3 gap-2.5">
          {TECLAS.map((k) => (
            <button key={k} type="button" onClick={() => press(k)} disabled={cerrado} aria-label={k === "⌫" ? "Borrar" : k === "." ? "Punto decimal" : k}
              className="h-[62px] rounded-[10px] border border-[#CDD3CB] bg-[#FAFBF8] text-[26px] font-semibold active:bg-[#E8ECE5] disabled:opacity-40">{k}</button>
          ))}
        </div>

        {!dividir ? (
          <div role="group" aria-label="Forma de pago" className="grid gap-2" style={{ gridTemplateColumns: `repeat(${metodos.length}, minmax(0,1fr))` }}>
            {metodos.map((m) => (
              <button key={m} type="button" onClick={() => setMetodo(m)} aria-pressed={metodo === m} disabled={cerrado}
                className="h-[54px] rounded-[10px] text-[15px] font-bold disabled:opacity-40" style={pill(m, metodo === m)}>{METODO[m].label}</button>
            ))}
          </div>
        ) : (
          <div role="group" aria-label="Pago dividido" className="grid grid-cols-3 gap-2">
            {metodos.map((m) => {
              const on = campo === `p_${m}`; const lleno = num(partes[m]) > 0;
              return (
                <button key={m} type="button" onClick={() => elegirParte(m)} aria-pressed={on} aria-label={`${METODO[m].label} en pago dividido`}
                  className="h-[54px] rounded-[10px] flex flex-col items-center justify-center"
                  style={{ background: lleno ? METODO[m].soft : "#fff", color: METODO[m].ink, border: on ? `3px solid ${METODO[m].solid}` : `2px solid ${lleno ? METODO[m].soft : "#CDD3CB"}` }}>
                  <span className="text-xs font-semibold">{METODO[m].label}</span>
                  <span className="text-[17px] font-bold">${partes[m] || "0"}</span>
                </button>
              );
            })}
          </div>
        )}

        {!editando ? (
          <div className="grid gap-2" style={{ gridTemplateColumns: "2fr 1fr" }}>
            <button type="button" onClick={guardar} disabled={cerrado || ocupado}
              className="h-[62px] rounded-xl bg-[#2F6B4F] text-white text-xl font-bold disabled:opacity-40">{ocupado ? "Guardando…" : "Agregar ticket"}</button>
            <button type="button" onClick={pedirCancelarFolio} disabled={cerrado}
              className="h-[62px] rounded-xl border-2 border-[#B85C5C] bg-white text-[#8A1F1F] text-base font-bold leading-tight disabled:opacity-40">Cancelar folio</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={limpiar} className="h-[62px] rounded-xl border-2 border-[#CDD3CB] bg-white text-lg font-bold">Cancelar</button>
            <button type="button" onClick={guardar} disabled={ocupado} className="h-[62px] rounded-xl bg-[#9A6414] text-white text-lg font-bold disabled:opacity-40">
              {ocupado ? "Guardando…" : reactivando ? "Reactivar" : "Guardar cambio"}
            </button>
          </div>
        )}
      </section>

      {/* Lista */}
      <section aria-label={esDidi ? "Tickets DIDI de hoy" : "Tickets de hoy"} className="bg-white rounded-[14px] border border-[#DDE2DA] flex flex-col min-h-0">
        <div className="px-[18px] pt-3 pb-2 flex items-center justify-between gap-2.5">
          <div className="flex flex-col min-w-0">
            <h2 className="text-[19px] font-bold">{esDidi ? "Tickets DIDI" : "Tickets"}</h2>
            <span className="text-sm text-[#4A5A50]">{encabezadoLista}</span>
          </div>
          <button type="button" onClick={() => setFiltroAbierto((a) => !a)} aria-expanded={filtroAbierto}
            className={`h-11 px-3.5 rounded-lg text-sm font-bold flex items-center gap-1.5 border-2 border-[#2F6B4F] ${filtro === "todos" ? "bg-white text-[#1D4D36]" : "bg-[#2F6B4F] text-white"}`}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" /></svg>
            {filtro === "todos" ? "Filtrar" : `Filtro: ${etiquetaFiltro}`}
          </button>
        </div>
        {filtroAbierto && (
          <div role="group" aria-label="Filtrar tickets" className="flex flex-wrap gap-1.5 px-[18px] pb-2.5">
            {filtros.map(([v, l]) => (
              <button key={v} type="button" aria-pressed={filtro === v} onClick={() => { setFiltro(v); setFiltroAbierto(false); }}
                className={`h-10 px-3 rounded-full text-sm font-semibold border ${filtro === v ? "bg-[#1F3D2E] text-white border-[#1F3D2E]" : "bg-white text-[#2B3A31] border-[#CDD3CB]"}`}>{l}</button>
            ))}
          </div>
        )}
        <div className="grid gap-2 px-[18px] py-2 text-[13px] font-semibold text-[#4A5A50] border-b border-[#E6EAE3]" style={{ gridTemplateColumns: "70px 60px minmax(0,1fr) 110px 48px 48px" }}>
          <button type="button" onClick={() => setOrden((o) => (o === "asc" ? "desc" : "asc"))}
            aria-label={orden === "asc" ? "Ordenado de menor a mayor. Tocar para mayor a menor" : "Ordenado de mayor a menor. Tocar para menor a mayor"}
            className="justify-self-start -my-2 -ml-2 h-9 px-2 rounded-md flex items-center gap-1 text-[#1E2A23] font-bold">
            Folio
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ transform: orden === "asc" ? "rotate(180deg)" : undefined }}><path d="M6 9L1.5 3h9z" fill="currentColor" /></svg>
          </button>
          <span>Hora</span><span>Pago</span><span className="text-right">Monto</span><span /><span />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {visibles.length === 0 && (
            <div className="px-[18px] py-6 text-base text-[#4A5A50]">{lista.length ? "No hay tickets con este filtro." : "Todavía no hay tickets."}</div>
          )}
          {visibles.map((t) => {
            const detalle = t.cancelado
              ? t.motivo_cancelacion
              : t.metodo === "MIXTO"
                ? (["EFECTIVO", "TARJETA", "TRANSFERENCIA"] as Metodo[]).filter((m) => t[m.toLowerCase() as "efectivo"] > 0).map((m) => `${ABREV[m]} ${dinero(t[m.toLowerCase() as "efectivo"])}`).join(" + ")
                : "";
            const enEdicion = editando?.id === t.id;
            return (
              <div key={t.id} className="grid gap-2 items-center px-[18px] py-1.5 min-h-12 border-b border-[#EEF1EC] text-base"
                style={{ gridTemplateColumns: "70px 60px minmax(0,1fr) 110px 48px 48px", background: enEdicion ? "#FFF4D6" : t.cancelado ? "#FAF6F5" : undefined, color: t.cancelado ? "#5F6A63" : undefined }}>
                <span className="font-semibold">#{t.folio}</span>
                <span className="text-[#4A5A50]">{t.hora}</span>
                <span className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 py-0.5">
                  <span className="text-[13px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap"
                    style={t.cancelado ? { background: "#F3D9D9", color: "#6E2121" } : { background: METODO[t.metodo].soft, color: METODO[t.metodo].ink }}>
                    {t.cancelado ? "Cancelado" : METODO[t.metodo].label}
                  </span>
                  {detalle && <span className="text-xs font-semibold text-[#4A5A50]">{detalle}</span>}
                  {!t.cancelado && t.corregido && <span className="text-xs font-semibold text-[#7A5212]">corregido</span>}
                </span>
                <span className={`text-right font-semibold ${t.cancelado ? "line-through text-[#7A847E]" : ""}`}>{t.cancelado && !t.monto ? "—" : dinero(t.monto)}</span>
                {!t.cancelado ? (
                  <>
                    <button type="button" onClick={() => empezarEdicion(t)} disabled={cerrado} aria-label={`Corregir ticket ${t.folio}`}
                      className="w-11 h-11 rounded-lg border border-[#E1E5DE] bg-white text-[#2B3A31] flex items-center justify-center disabled:opacity-30">
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
                    </button>
                    <button type="button" onClick={() => setCancelando({ folio: t.folio, monto: t.monto, ticket: t })} disabled={cerrado} aria-label={`Cancelar ticket ${t.folio}`}
                      className="w-11 h-11 rounded-lg border border-[#E1E5DE] bg-white text-[#7A4040] flex items-center justify-center disabled:opacity-30">
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => reactivar(t)} disabled={cerrado} aria-label={`Reactivar ticket ${t.folio}`}
                    className="col-span-2 h-11 rounded-lg border border-[#CDD3CB] bg-white text-sm font-bold text-[#2B3A31] disabled:opacity-30">Reactivar</button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {rail}

      {cancelando && (
        <ModalCancelar folio={cancelando.folio} monto={cancelando.monto} onCerrar={() => setCancelando(null)} onConfirmar={confirmarCancelacion} />
      )}
    </div>
  );
}

