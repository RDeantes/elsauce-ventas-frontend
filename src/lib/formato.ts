export const dinero = (v: number | string | null | undefined) => {
  const n = Number(v) || 0;
  return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const num = (v: string | number | null | undefined) => parseFloat(String(v ?? "").replace(",", ".")) || 0;

// Deja solo dígitos y un punto decimal
export const limpiarMonto = (v: string) => {
  const s = String(v).replace(/[^0-9.]/g, "");
  const i = s.indexOf(".");
  return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
};

// Fecha de hoy en Ciudad Madero (hora del centro de México)
export function hoyMexico() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
}

export function sumarDias(fecha: string, dias: number) {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function fechaLarga(fecha: string) {
  const d = new Date(fecha + "T12:00:00Z");
  const t = d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const METODO: Record<string, { label: string; solid: string; soft: string; ink: string }> = {
  EFECTIVO: { label: "Efectivo", solid: "#2F6B4F", soft: "#E2F0E7", ink: "#1D4D36" },
  TARJETA: { label: "Tarjeta", solid: "#2B5C9E", soft: "#E3EBF7", ink: "#1D4277" },
  TRANSFERENCIA: { label: "Transferencia", solid: "#6B4BA3", soft: "#EEE8F7", ink: "#4A2F7A" },
  MIXTO: { label: "Dividido", solid: "#5A4A1E", soft: "#F3EBD6", ink: "#5A4512" },
};
