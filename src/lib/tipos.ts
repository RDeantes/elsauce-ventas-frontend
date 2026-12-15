export type Canal = "COMEDOR" | "DIDI";
export type MetodoTicket = "EFECTIVO" | "TARJETA" | "TRANSFERENCIA" | "MIXTO";
export type MetodoMov = "EFECTIVO" | "TARJETA";
export type TipoMov = "GASTO" | "SUELDO" | "PERSONAL";

export type Ticket = {
  id: number;
  canal: Canal;
  folio: number;
  monto: number;
  metodo: MetodoTicket;
  efectivo: number;
  tarjeta: number;
  transferencia: number;
  cancelado: boolean;
  motivo_cancelacion: string | null;
  corregido: boolean;
  hora: string;
};

export type Punto = { id_punto: number; nombre: string; efectivo: number; tarjeta: number; transferencia: number };

export type Movimiento = {
  id: number;
  tipo: TipoMov;
  concepto: string;
  monto: number;
  metodo: MetodoMov;
  categoria: string | null;
  id_empleado: number | null;
  corregido: boolean;
};

export type Resumen = {
  t_ef: number; t_tj: number; t_tr: number; d_ef: number; d_tj: number;
  tickets_comedor: number; tickets_didi: number; cancelados: number;
  p_ef: number; p_tj: number; p_tr: number;
  g_ef: number; g_tj: number; su_ef: number; su_tj: number; pe_ef: number; pe_tj: number;
  total_comedor: number; total_ingresos: number; total_efectivo: number;
  efectivo_caja: number; dinero_tarjetas: number; ganancia: number;
};

export type CorteCompleto = {
  corte: {
    id_corte: number | null;
    fecha: string;
    feria: number;
    didi_deposito: number;
    estatus: "ABIERTO" | "CERRADO";
    cerrado_at: string | null;
    capturado_por: string | null;
  };
  tickets: { comedor: Ticket[]; didi: Ticket[] };
  puntos: Punto[];
  movimientos: { gastos: Movimiento[]; sueldos: Movimiento[]; personales: Movimiento[] };
  resumen: Resumen | null;
  id?: number;
};

export type EmpleadoPendiente = {
  id_empleado: number;
  nombre: string;
  puesto: string | null;
  pendiente: number;
  nominas_pendientes: number;
};

export const RESUMEN_VACIO: Resumen = {
  t_ef: 0, t_tj: 0, t_tr: 0, d_ef: 0, d_tj: 0, tickets_comedor: 0, tickets_didi: 0, cancelados: 0,
  p_ef: 0, p_tj: 0, p_tr: 0, g_ef: 0, g_tj: 0, su_ef: 0, su_tj: 0, pe_ef: 0, pe_tj: 0,
  total_comedor: 0, total_ingresos: 0, total_efectivo: 0, efectivo_caja: 0, dinero_tarjetas: 0, ganancia: 0,
};
