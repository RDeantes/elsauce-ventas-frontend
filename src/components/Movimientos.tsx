"use client";

// Gastos, Sueldos y Personales
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiCorte } from "@/lib/api";
import { dinero, limpiarMonto, num, METODO } from "@/lib/formato";
import type { CorteCompleto, EmpleadoPendiente, MetodoMov, Movimiento, TipoMov } from "@/lib/tipos";

type Props = {
  tipo: TipoMov;
  fecha: string;
  corte: CorteCompleto;
  cerrado: boolean;
  ejecutar: (fn: () => Promise<CorteCompleto>) => Promise<boolean>;
};

const TITULOS: Record<TipoMov, string> = { GASTO: "Gastos del negocio", SUELDO: "Sueldos pagados", PERSONAL: "Gastos personales" };
const AYUDA: Record<TipoMov, string> = { GASTO: "Ej. Paco, Villa F, gas", SUELDO: "", PERSONAL: "Concepto" };
const sinAcentos = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function Movimientos({ tipo, fecha, corte, cerrado, ejecutar }: Props) {
  const esSueldo = tipo === "SUELDO";
  const lista = tipo === "GASTO" ? corte.movimientos.gastos : tipo === "SUELDO" ? corte.movimientos.sueldos : corte.movimientos.personales;

  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState<MetodoMov>("EFECTIVO");
  const [idEmpleado, setIdEmpleado] = useState<number | null>(null);
  const [editando, setEditando] = useState<Movimiento | null>(null);
  const [busca, setBusca] = useState("");
  const [empleados, setEmpleados] = useState<EmpleadoPendiente[]>([]);
  const [cargandoEmp, setCargandoEmp] = useState(false);
  const [errorEmp, setErrorEmp] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [borrando, setBorrando] = useState<number | null>(null);

  const limpiar = useCallback(() => {
    setConcepto(""); setMonto(""); setMetodo("EFECTIVO"); setIdEmpleado(null); setEditando(null); setBusca(""); setError(""); setBorrando(null);
  }, []);
  useEffect(() => { limpiar(); }, [tipo, fecha, limpiar]);

  const cargarEmpleados = useCallback(async () => {
    setCargandoEmp(true); setErrorEmp("");
    try { setEmpleados(await apiCorte.sueldosPendientes()); }
    catch (e: any) { setErrorEmp(e.message); }
    finally { setCargandoEmp(false); }
  }, []);
  useEffect(() => { if (esSueldo) cargarEmpleados(); }, [esSueldo, cargarEmpleados]);

  const pagadosHoy = useMemo(() => new Set(lista.filter((m) => m.id !== editando?.id).map((m) => m.id_empleado)), [lista, editando]);
  const q = sinAcentos(busca.trim());
  const filtrados = empleados.filter((e) => !q || sinAcentos(e.nombre).includes(q) || sinAcentos(e.puesto || "").includes(q));
  const empSel = empleados.find((e) => e.id_empleado === idEmpleado) || null;

  const elegirEmpleado = (e: EmpleadoPendiente) => {
    if (pagadosHoy.has(e.id_empleado)) return;
    const esDelPago = editando && editando.id_empleado === e.id_empleado;
    if (!e.pendiente && !esDelPago) return;
    setIdEmpleado(e.id_empleado);
    if (editando) setMonto(esDelPago ? String(editando.monto) : String(e.pendiente));
    setError("");
  };

  const guardar = async () => {
    if (cerrado || ocupado) return;
    setError("");
    let fn: () => Promise<CorteCompleto>;
    if (esSueldo) {
      if (!idEmpleado) { setError("Elige al empleado."); return; }
      if (editando) {
        const datos: Record<string, unknown> = { metodo };
        if (idEmpleado !== editando.id_empleado) datos.id_empleado = idEmpleado;
        const v = Math.round(num(monto) * 100) / 100;
        if (!v) { setError("El monto debe ser mayor a cero."); return; }
        const montoNuevoEmp = empSel ? empSel.pendiente : 0;
        if (idEmpleado !== editando.id_empleado ? v !== montoNuevoEmp : v !== editando.monto) datos.monto = v;
        fn = () => apiCorte.corregirMovimiento(fecha, editando.id, datos);
      } else {
        fn = () => apiCorte.pagarSueldo(fecha, { id_empleado: idEmpleado, metodo });
      }
    } else {
      const c = concepto.trim();
      const v = Math.round(num(monto) * 100) / 100;
      if (!c) { setError("Escribe el concepto."); return; }
      if (!v) { setError("Escribe el monto."); return; }
      fn = editando
        ? () => apiCorte.corregirMovimiento(fecha, editando.id, { concepto: c, monto: v, metodo })
        : () => apiCorte.agregarMovimiento(fecha, { tipo, concepto: c, monto: v, metodo });
    }
    setOcupado(true);
    const ok = await ejecutar(fn);
    setOcupado(false);
    if (ok) { limpiar(); if (esSueldo) cargarEmpleados(); }
  };

  const empezarEdicion = (m: Movimiento) => {
    if (cerrado) return;
    setEditando(m); setConcepto(m.concepto); setMonto(String(m.monto)); setMetodo(m.metodo);
    setIdEmpleado(m.id_empleado); setBusca(""); setError(""); setBorrando(null);
  };

  const borrar = async (m: Movimiento) => {
    if (cerrado) return;
    if (borrando !== m.id) { setBorrando(m.id); return; }
    const ok = await ejecutar(() => apiCorte.borrarMovimiento(fecha, m.id));
    setBorrando(null);
    if (ok) { if (editando?.id === m.id) limpiar(); if (esSueldo) cargarEmpleados(); }
  };

  const total = (m?: MetodoMov) => lista.filter((x) => !m || x.metodo === m).reduce((a, x) => a + x.monto, 0);
  const pill = (m: MetodoMov, on: boolean) =>
    on ? { background: METODO[m].solid, color: "#fff", border: `2px solid ${METODO[m].solid}` } : { background: "#fff", color: "#22302A", border: "2px solid #CDD3CB" };
  const mostrarMonto = !esSueldo || !!editando;

  return (
    <div className="h-full grid gap-4" style={{ gridTemplateColumns: "420px minmax(0,1fr)" }}>
      <section aria-label={TITULOS[tipo]} className="bg-white rounded-[14px] border border-[#DDE2DA] p-5 flex flex-col gap-2.5 min-h-0">
        <h2 className="text-xl font-bold">{editando ? `Corrigiendo: ${editando.concepto}` : TITULOS[tipo]}</h2>

        {esSueldo && (
          <div className="flex flex-col gap-2 min-h-0">
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar empleado"
              placeholder="Buscar empleado por nombre o puesto" className="h-[50px] rounded-lg border border-[#CDD3CB] text-lg px-3.5" />
            <div aria-label="Empleados activos" className="h-[176px] overflow-y-auto border border-[#DDE2DA] rounded-[10px]">
              {cargandoEmp && <div className="p-3 text-[15px] text-[#4A5A50]">Cargando empleados…</div>}
              {errorEmp && <div className="p-3 text-[15px] text-[#8A1F1F]">{errorEmp} <button className="underline" onClick={cargarEmpleados}>Reintentar</button></div>}
              {!cargandoEmp && !errorEmp && filtrados.length === 0 && <div className="p-3 text-[15px] text-[#4A5A50]">Sin coincidencias.</div>}
              {filtrados.map((e) => {
                const pagado = pagadosHoy.has(e.id_empleado);
                const esDelPago = !!editando && editando.id_empleado === e.id_empleado;
                const sinPendiente = !e.pendiente && !esDelPago;
                const on = idEmpleado === e.id_empleado;
                const apagado = pagado || sinPendiente;
                return (
                  <button key={e.id_empleado} type="button" aria-pressed={on} disabled={apagado || cerrado} onClick={() => elegirEmpleado(e)}
                    className="w-full min-h-12 flex justify-between items-center gap-2 px-3 py-1.5 border-b border-[#EEF1EC] text-left text-base"
                    style={apagado ? { background: "#F1F2EE", color: "#5F6A63" } : on ? { background: "#2F6B4F", color: "#fff" } : { background: "#fff" }}>
                    <span className="font-semibold">{e.nombre}</span>
                    <span className="text-[13px] text-right" style={{ color: on && !apagado ? "#DCEFE3" : "#4A5A50", fontWeight: apagado ? 700 : 400 }}>
                      {pagado ? "Pagado hoy" : sinPendiente ? "Sin pendiente" : `${e.puesto || ""} · ${dinero(esDelPago ? editando!.monto : e.pendiente)}`}
                    </span>
                  </button>
                );
              })}
            </div>
            {empSel && !editando && (
              <div className="flex items-center justify-between gap-2 py-1.5 pl-3 pr-1.5 rounded-[10px] bg-[#EEF5F0] text-[15px]">
                <span>A pagar (nómina completa)<br /><span className="text-[13px] text-[#2B3A31]">Viene del sistema de nómina. Al pagar, se marca como pagada ahí.</span></span>
                <b className="text-2xl pr-1.5">{dinero(empSel.pendiente)}</b>
              </div>
            )}
          </div>
        )}

        {!esSueldo && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mov-concepto" className="text-base font-semibold">Concepto</label>
            <input id="mov-concepto" type="text" value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder={AYUDA[tipo]} disabled={cerrado}
              className="h-[54px] rounded-lg border border-[#CDD3CB] text-[19px] px-3.5 disabled:bg-[#F1F2EE]" />
            {tipo === "GASTO" && <span className="text-[13px] text-[#4A5A50]">La categoría (Verduras, Carnes…) se pone sola al guardar.</span>}
          </div>
        )}

        {mostrarMonto && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mov-monto" className="text-base font-semibold">Monto</label>
            <input id="mov-monto" type="text" inputMode="decimal" value={monto} placeholder="0" disabled={cerrado}
              onChange={(e) => setMonto(limpiarMonto(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") guardar(); }}
              className="h-[54px] rounded-lg border border-[#CDD3CB] text-[21px] px-3.5 text-right disabled:bg-[#F1F2EE]" />
            {esSueldo && <span className="text-[13px] text-[#4A5A50]">Si cambias el monto, también se corrige en la nómina.</span>}
          </div>
        )}

        <div role="group" aria-label="Forma de pago" className="grid grid-cols-2 gap-2">
          {(["EFECTIVO", "TARJETA"] as MetodoMov[]).map((m) => (
            <button key={m} type="button" aria-pressed={metodo === m} onClick={() => setMetodo(m)} disabled={cerrado}
              className="h-[54px] rounded-[10px] text-base font-bold disabled:opacity-40" style={pill(m, metodo === m)}>{METODO[m].label}</button>
          ))}
        </div>

        {error && <div role="alert" className="text-sm font-semibold text-[#8A1F1F]">{error}</div>}

        <div className="mt-auto">
          {!editando ? (
            <button type="button" onClick={guardar} disabled={cerrado || ocupado || (esSueldo && !idEmpleado)}
              className="w-full h-[60px] rounded-xl bg-[#2F6B4F] text-white text-[19px] font-bold disabled:opacity-40">
              {ocupado ? "Guardando…" : esSueldo ? "Pagar" : "Agregar"}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={limpiar} className="h-[60px] rounded-xl border-2 border-[#CDD3CB] bg-white text-lg font-bold">Cancelar</button>
              <button type="button" onClick={guardar} disabled={ocupado} className="h-[60px] rounded-xl bg-[#9A6414] text-white text-lg font-bold disabled:opacity-40">
                {ocupado ? "Guardando…" : "Guardar cambio"}
              </button>
            </div>
          )}
        </div>
      </section>

      <section aria-label="Movimientos registrados" className="bg-white rounded-[14px] border border-[#DDE2DA] flex flex-col min-h-0">
        <div className="px-[18px] pt-4 pb-2.5 text-[19px] font-bold">Registrados en el corte</div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {lista.length === 0 && <div className="px-[18px] py-6 text-base text-[#4A5A50]">Todavía no hay movimientos.</div>}
          {lista.map((m) => (
            <div key={m.id} className="grid gap-2 items-center px-[18px] py-1.5 min-h-[52px] border-b border-[#EEF1EC] text-[17px]"
              style={{ gridTemplateColumns: "minmax(0,1fr) 130px 120px 120px 48px 88px", background: editando?.id === m.id ? "#FFF4D6" : undefined }}>
              <span className="min-w-0 truncate"><span className="font-semibold">{m.concepto}</span>{m.corregido && <span className="text-xs font-semibold text-[#7A5212] ml-2">corregido</span>}</span>
              <span className="text-sm text-[#4A5A50]">{tipo === "GASTO" ? m.categoria || "Sin categoría" : ""}</span>
              <span><span className="text-[13px] font-bold px-2.5 py-1 rounded-full" style={{ background: METODO[m.metodo].soft, color: METODO[m.metodo].ink }}>{METODO[m.metodo].label}</span></span>
              <span className="text-right font-semibold">{dinero(m.monto)}</span>
              <button type="button" onClick={() => empezarEdicion(m)} disabled={cerrado} aria-label={`Corregir ${m.concepto}`}
                className="w-11 h-11 rounded-lg border border-[#E1E5DE] bg-white text-[#2B3A31] flex items-center justify-center disabled:opacity-30">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
              </button>
              <button type="button" onClick={() => borrar(m)} onBlur={() => setBorrando((b) => (b === m.id ? null : b))} disabled={cerrado} aria-label={`Eliminar ${m.concepto}`}
                className={`h-11 rounded-lg border text-sm font-bold disabled:opacity-30 ${borrando === m.id ? "bg-[#8A1F1F] text-white border-[#8A1F1F]" : "bg-white text-[#7A4040] border-[#E1E5DE]"}`}>
                {borrando === m.id ? "¿Borrar?" : "Borrar"}
              </button>
            </div>
          ))}
        </div>
        {esSueldo && lista.length > 0 && <p className="px-[18px] pb-1 text-[13px] text-[#4A5A50]">Al borrar un sueldo, su nómina regresa a pendiente.</p>}
        <div className="flex justify-end gap-7 px-[18px] py-3.5 border-t border-[#E1E5DE] text-[17px]">
          <span>Efectivo <b>{dinero(total("EFECTIVO"))}</b></span><span>Tarjeta <b>{dinero(total("TARJETA"))}</b></span><span>Total <b>{dinero(total())}</b></span>
        </div>
      </section>
    </div>
  );
}
