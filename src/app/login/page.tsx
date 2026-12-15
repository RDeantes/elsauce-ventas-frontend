"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { pedir } from "@/lib/api";
import { guardarSesion, obtenerSesion, type Usuario } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (obtenerSesion()) router.replace("/"); }, [router]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) { setError("Escribe tu usuario y contraseña"); return; }
    setCargando(true);
    setError("");
    try {
      const r = await pedir<{ token: string; usuario: Usuario }>("POST", "/auth/login", { username: username.trim(), password });
      guardarSesion(r.token, r.usuario);
      router.replace("/");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={entrar} className="w-full max-w-sm bg-white border border-[#DDE2DA] rounded-2xl p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-bold">El Sauce</h1>
        <p className="text-sm text-[#4A5A50] mt-1 mb-6">Corte del día · entra con tu usuario de nómina</p>

        <label htmlFor="usuario" className="block text-sm font-medium mb-2">Usuario</label>
        <input id="usuario" type="text" autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)}
          className="w-full h-12 rounded-xl border border-[#CDD3CB] px-3 mb-4 text-lg" />

        <label htmlFor="clave" className="block text-sm font-medium mb-2">Contraseña</label>
        <div className="relative mb-2">
          <input id="clave" type={verPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full h-12 rounded-xl border border-[#CDD3CB] pl-3 pr-20 text-lg" />
          <button type="button" onClick={() => setVerPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#2F6B4F]">
            {verPassword ? "Ocultar" : "Ver"}
          </button>
        </div>

        {error && <p role="alert" className="text-sm font-semibold text-[#8A1F1F] mt-2">{error}</p>}

        <button type="submit" disabled={cargando} className="w-full h-12 rounded-xl bg-[#2F6B4F] text-white text-lg font-semibold mt-6 disabled:opacity-50">
          {cargando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
