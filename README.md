# El Sauce Ventas · Frontend

Pantalla del **Corte del día** de El Sauce Restaurante (Ciudad Madero, México). Está pensada para la tablet de la cajera, en horizontal, y reemplaza el Excel que llena al cierre.

> **Estado:** en desarrollo.
> API: [elsauce-ventas-backend](https://github.com/RDeantes/elsauce-ventas-backend)

---

## Pestañas

| Pestaña | Qué hace |
|---|---|
| **Comedor** | Captura ticket por ticket con calculadora o con teclado. Corregir, cancelar con motivo, cancelar un folio sin capturar, reactivar, pago dividido entre efectivo, tarjeta y transferencia, filtro y orden por folio |
| **Puntos de venta** | Efectivo, tarjeta y transferencia de cada punto. Cada cantidad se guarda al salir del campo |
| **DIDI** | Tickets DIDI (efectivo o tarjeta), con su propia numeración, y el depósito semanal |
| **Gastos** | Concepto, monto y forma de pago. La categoría se pone sola (Paco → Verduras, Villa → Carnes…) |
| **Sueldos** | Empleados con su nómina pendiente. "Pagar" paga la nómina completa y la marca pagada en el sistema de nómina |
| **Personales** | Gastos personales: solo restan del efectivo en caja |
| **Resumen** | Total comedor, total ingresos, efectivo en caja, dinero en tarjetas y ganancia, con el desglose. Botón para cerrar el corte; solo gerencia lo reabre |

La fecha del encabezado cambia el día del corte (‹ ›), para capturar días anteriores.

### Teclado en Comedor y DIDI

| Tecla | Acción |
|---|---|
| Números, `.` | Escriben en el campo marcado (ticket o monto) |
| `Enter` | Agrega el ticket o guarda la corrección |
| `Tab` / `Shift+Tab` | Cambia entre ticket, monto y las partes del pago dividido |
| `E` / `T` / `R` | Efectivo / Tarjeta / Transferencia |
| `Esc` | Limpia la captura |

Al agregar un ticket, la calculadora se limpia al instante para seguir capturando. Los envíos van en fila y en orden; si uno falla, sus datos regresan a la pantalla con el aviso.

---

## Tecnología

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Railway

## Correr en local

```bash
git clone https://github.com/RDeantes/elsauce-ventas-frontend.git
cd elsauce-ventas-frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL = dirección del backend de ventas
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) y entra con tu usuario de nómina (Admin, Gerente o Cajera).

## Desplegar en Railway

1. Crea un servicio nuevo desde este repo.
2. Agrega la variable `NEXT_PUBLIC_API_URL` con la dirección pública del backend de ventas.
3. En el backend, pon la dirección de este frontend en `CORS_ORIGINS`.

## Estructura

```
src/app/page.tsx            # Pantalla del corte (pestañas, fecha, feria)
src/app/login/page.tsx      # Inicio de sesión
src/components/             # CapturaTickets, Movimientos, PuntosVenta, ResumenCorte, Rieles, ModalCancelar…
src/lib/api.ts              # Llamadas al backend
src/lib/auth.ts             # Sesión
src/lib/tipos.ts            # Tipos de datos
src/lib/formato.ts          # Dinero, fechas y colores por forma de pago
```

---

Hecho por [Reyna Deantes](https://github.com/RDeantes).
