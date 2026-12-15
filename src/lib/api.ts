// Llamadas al backend de ventas
import { obtenerToken, cerrarSesion } from "./auth";
import type { CorteCompleto, EmpleadoPendiente } from "./tipos";

const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

export class ErrorApi extends Error {
  status: number;
  constructor(status: number, mensaje: string) {
    super(mensaje);
    this.status = status;
  }
}

export async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = obtenerToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(BASE + ruta, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  } catch {
    throw new ErrorApi(0, "Sin conexión con el servidor. Revisa el internet e inténtalo de nuevo.");
  }
  let datos: any = null;
  try {
    datos = await res.json();
  } catch {}
  if (!res.ok) {
    if (res.status === 401 && !ruta.startsWith("/auth/login") && typeof window !== "undefined") {
      cerrarSesion();
      if (window.location.pathname !== "/login") window.location.href = "/login";
    }
    throw new ErrorApi(res.status, (datos && datos.error) || "Algo salió mal. Inténtalo de nuevo.");
  }
  return datos as T;
}

// --- Corte ---
const c = (fecha: string) => `/corte/${fecha}`;

export const apiCorte = {
  leer: (f: string) => pedir<CorteCompleto>("GET", c(f)),
  guardarDatos: (f: string, datos: { feria?: number; didi_deposito?: number }) => pedir<CorteCompleto>("PUT", c(f), datos),
  cerrar: (f: string) => pedir<CorteCompleto>("POST", `${c(f)}/cerrar`),
  reabrir: (f: string) => pedir<CorteCompleto>("POST", `${c(f)}/reabrir`),

  agregarTicket: (f: string, t: object) => pedir<CorteCompleto>("POST", `${c(f)}/tickets`, t),
  corregirTicket: (f: string, id: number, t: object) => pedir<CorteCompleto>("PUT", `${c(f)}/tickets/${id}`, t),
  cancelarTicket: (f: string, id: number, motivo: string) => pedir<CorteCompleto>("POST", `${c(f)}/tickets/${id}/cancelar`, { motivo }),
  reactivarTicket: (f: string, id: number, datos?: object) => pedir<CorteCompleto>("POST", `${c(f)}/tickets/${id}/reactivar`, datos || {}),
  cancelarFolio: (f: string, datos: object) => pedir<CorteCompleto>("POST", `${c(f)}/folios-cancelados`, datos),

  guardarPunto: (f: string, id: number, datos: object) => pedir<CorteCompleto>("PUT", `${c(f)}/puntos/${id}`, datos),

  agregarMovimiento: (f: string, datos: object) => pedir<CorteCompleto>("POST", `${c(f)}/movimientos`, datos),
  pagarSueldo: (f: string, datos: object) => pedir<CorteCompleto>("POST", `${c(f)}/sueldos`, datos),
  corregirMovimiento: (f: string, id: number, datos: object) => pedir<CorteCompleto>("PUT", `${c(f)}/movimientos/${id}`, datos),
  borrarMovimiento: (f: string, id: number) => pedir<CorteCompleto>("DELETE", `${c(f)}/movimientos/${id}`),

  sueldosPendientes: () => pedir<EmpleadoPendiente[]>("GET", "/corte/sueldos/pendientes"),
};
