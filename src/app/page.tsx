"use client";

// Pantalla principal: Corte del día (tablet horizontal)
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiCorte, pedir } from "@/lib/api";
import { actualizarToken, cerrarSesion, obtenerSesion, puedeReabrir, type Usuario } from "@/lib/auth";
import { fechaLarga, hoyMexico, sumarDias } from "@/lib/formato";
import { RESUMEN_VACIO, type CorteCompleto } from "@/lib/tipos";
import CapturaTickets from "@/components/CapturaTickets";
import CampoDinero from "@/components/CampoDinero";
import Movimientos from "@/components/Movimientos";
import PuntosVenta from "@/components/PuntosVenta";
import ResumenCorte from "@/components/ResumenCorte";
import { RielComedor, RielDidi } from "@/components/Rieles";

type Pestana = "comedor" | "puntos" | "didi" | "gastos" | "sueldos" | "personales" | "resumen";
const PESTANAS: [Pestana, string][] = [
  ["comedor", "Comedor"], ["puntos", "Puntos de venta"], ["didi", "DIDI"], ["gastos", "Gastos"],
  ["sueldos", "Sueldos"], ["personales", "Personales"], ["resumen", "Resumen"],
];

export default function CortePage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [fecha, setFecha] = useState(hoyMexico);
  const [corte, setCorte] = useState<CorteCompleto | null>(null);
  const [pestana, setPestana] = useState<Pestana>("comedor");
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [aviso, setAviso] = useState("");
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sesión
  useEffect(() => {
    const s = obtenerSesion();
    if (!s) { router.replace("/login"); return; }
    setUsuario(s.usuario);
    pedir<{ token: string }>("GET", "/auth/me").then((r) => r?.token && actualizarToken(r.token)).catch(() => {});
  }, [router]);

  const mostrarAviso = useCallback((texto: string) => {
    setAviso(texto);
    if (timerAviso.current) clearTimeout(timerAviso.current);
    timerAviso.current = setTimeout(() => setAviso(""), 6000);
  }, []);

  const cargar = useCallback(async (f: string) => {
    setCargando(true);
    setErrorCarga("");
    try {
      setCorte(await apiCorte.leer(f));
    } catch (e: any) {
      setErrorCarga(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { if (usuario) cargar(fecha); }, [usuario, fecha, cargar]);

  // Corre una operación; el servidor regresa el corte actualizado.
  // Las operaciones van en fila, una tras otra, para que lleguen en orden aunque el internet sea lento.
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const ejecutar = useCallback((fn: () => Promise<CorteCompleto>) => {
    const tarea = fila.current.then(async () => {
      try {
        const nuevo = await fn();
        if (nuevo.corte.fecha === fecha) setCorte(nuevo);
        return true;
      } catch (e: any) {
        mostrarAviso(e.message);
        if (e.status === 409) cargar(fecha);
        return false;
      }
    });
    fila.current = tarea;
    return tarea;
  }, [fecha, mostrarAviso, cargar]);

  if (!usuario) return null;

  const cerrado = corte?.corte.estatus === "CERRADO";
  const r = corte?.resumen || RESUMEN_VACIO;
  const esHoy = fecha === hoyMexico();

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <header className="h-16 flex-none px-6 flex items-center justify-between gap-4 bg-[#1F3D2E] text-white">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[22px] font-bold">El Sauce</span>
          <span className="text-lg text-[#CFE3D6]">Corte del día</span>
          <div className="flex items-center gap-1 ml-2">
            <button type="button" onClick={() => setFecha((f) => sumarDias(f, -1))} aria-label="Día anterior" className="w-9 h-9 rounded-lg hover:bg-[#2A4D3B] text-xl">‹</button>
            <label className="relative">
              <span className="text-base text-[#CFE3D6]">{esHoy ? "Hoy · " : ""}{fechaLarga(fecha)}</span>
              <input type="date" value={fecha} max={hoyMexico()} onChange={(e) => e.target.value && setFecha(e.target.value)}
                aria-label="Fecha del corte" className="absolute inset-0 opacity-0 cursor-pointer" />
            </label>
            <button type="button" onClick={() => setFecha((f) => sumarDias(f, 1))} disabled={esHoy} aria-label="Día siguiente" className="w-9 h-9 rounded-lg hover:bg-[#2A4D3B] text-xl disabled:opacity-30">›</button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="feria" className="text-[15px] text-[#CFE3D6]">Feria</label>
          <CampoDinero id="feria" etiqueta="Feria" valor={corte?.corte.feria || 0} deshabilitado={!corte || cerrado}
            onGuardar={(v) => ejecutar(() => apiCorte.guardarDatos(fecha, { feria: v }))}
            className="w-[110px] h-10 rounded-lg border border-[#4E7A62] bg-[#2A4D3B] text-white text-[17px] font-semibold px-2.5 text-right disabled:opacity-60" />
          <span className="text-[15px] text-[#CFE3D6]">{usuario.username}</span>
          <span className={`text-sm font-bold px-3 py-1.5 rounded-full ${cerrado ? "bg-[#F3D9D9] text-[#6E2121]" : "bg-[#D8EEDF] text-[#1D4D36]"}`}>{cerrado ? "Cerrado" : "Abierto"}</span>
          <button type="button" onClick={() => { cerrarSesion(); router.replace("/login"); }} className="text-sm text-[#CFE3D6] underline">Salir</button>
        </div>
      </header>

      <nav aria-label="Secciones del corte" className="h-[60px] flex-none px-4 py-2 flex gap-2 bg-white border-b border-[#DDE2DA] overflow-x-auto">
        {PESTANAS.map(([id, nombre]) => (
          <button key={id} type="button" onClick={() => setPestana(id)} aria-current={pestana === id ? "page" : undefined}
            className={`h-11 px-[18px] rounded-[10px] text-base font-semibold border whitespace-nowrap ${pestana === id ? "bg-[#2F6B4F] text-white border-[#2F6B4F]" : "bg-white text-[#2B3A31] border-[#D5DAD2]"}`}>{nombre}</button>
        ))}
      </nav>

      <main className="flex-1 min-h-0 p-4 relative">
        {cargando && !corte && <div className="p-6 text-lg text-[#4A5A50]">Cargando corte…</div>}
        {errorCarga && (
          <div className="p-6 text-lg text-[#8A1F1F]">{errorCarga} <button onClick={() => cargar(fecha)} className="underline font-semibold">Reintentar</button></div>
        )}
        {corte && !errorCarga && (
          <div className={`h-full ${cargando ? "opacity-60 pointer-events-none" : ""}`}>
            {(pestana === "comedor" || pestana === "didi") && (
              <CapturaTickets canal={pestana === "didi" ? "DIDI" : "COMEDOR"} fecha={fecha} corte={corte} cerrado={cerrado} ejecutar={ejecutar}
                rail={pestana === "didi"
                  ? <RielDidi r={r} deposito={corte.corte.didi_deposito} cerrado={cerrado} onDeposito={(v) => ejecutar(() => apiCorte.guardarDatos(fecha, { didi_deposito: v }))} />
                  : <RielComedor r={r} />} />
            )}
            {pestana === "puntos" && <PuntosVenta fecha={fecha} corte={corte} cerrado={cerrado} ejecutar={ejecutar} />}
            {(pestana === "gastos" || pestana === "sueldos" || pestana === "personales") && (
              <Movimientos tipo={pestana === "gastos" ? "GASTO" : pestana === "sueldos" ? "SUELDO" : "PERSONAL"} fecha={fecha} corte={corte} cerrado={cerrado} ejecutar={ejecutar} />
            )}
            {pestana === "resumen" && (
              <ResumenCorte r={r} cerrado={cerrado} puedeReabrir={puedeReabrir(usuario.rol)}
                onCerrar={() => ejecutar(() => apiCorte.cerrar(fecha))} onReabrir={() => ejecutar(() => apiCorte.reabrir(fecha))} />
            )}
          </div>
        )}
        {aviso && (
          <div role="alert" className="absolute left-1/2 -translate-x-1/2 bottom-6 max-w-xl px-5 py-3 rounded-xl bg-[#8A1F1F] text-white text-base font-semibold shadow-lg flex items-center gap-4">
            <span>{aviso}</span>
            <button type="button" onClick={() => setAviso("")} aria-label="Cerrar aviso" className="text-xl leading-none">×</button>
          </div>
        )}
      </main>
    </div>
  );
}
