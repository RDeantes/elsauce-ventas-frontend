// Sesión del usuario (mismo usuario y contraseña que nómina)
export type Rol = "ADMIN" | "GERENTE" | "CAJERA" | "MESERAS";
export type Usuario = { id: number; username: string; rol: Rol };

const KEY_TOKEN = "sauce_ventas_token";
const KEY_USUARIO = "sauce_ventas_usuario";

export function guardarSesion(token: string, usuario: Usuario) {
  try {
    localStorage.setItem(KEY_TOKEN, token);
    localStorage.setItem(KEY_USUARIO, JSON.stringify(usuario));
  } catch {}
}

export function actualizarToken(token: string) {
  try {
    localStorage.setItem(KEY_TOKEN, token);
  } catch {}
}

export function obtenerToken(): string | null {
  try {
    return localStorage.getItem(KEY_TOKEN);
  } catch {
    return null;
  }
}

export function obtenerSesion(): { token: string; usuario: Usuario } | null {
  try {
    const token = localStorage.getItem(KEY_TOKEN);
    const u = localStorage.getItem(KEY_USUARIO);
    if (!token || !u) return null;
    return { token, usuario: JSON.parse(u) };
  } catch {
    return null;
  }
}

export function cerrarSesion() {
  try {
    localStorage.removeItem(KEY_TOKEN);
    localStorage.removeItem(KEY_USUARIO);
  } catch {}
}

export const puedeReabrir = (rol?: string) => rol === "ADMIN" || rol === "GERENTE";
