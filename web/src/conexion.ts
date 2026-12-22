import { useEffect, useRef, useState } from "react";
import type { Accion, Estado } from "../../src/shared/estado";
import type { MensajeServidor } from "../../src/shared/mensajes";

export type EstadoConexion = "conectando" | "conectado" | "desconectado";

const CLAVE_ALMACENADA = "marcador-vivo:clave";

export function leerClave(): string {
  return new URLSearchParams(location.search).get("clave") ?? localStorage.getItem(CLAVE_ALMACENADA) ?? "";
}

export function guardarClave(clave: string) {
  if (clave) localStorage.setItem(CLAVE_ALMACENADA, clave);
  else localStorage.removeItem(CLAVE_ALMACENADA);
}

/**
 * Mantiene una conexión WebSocket con el servidor y devuelve el estado más
 * reciente. Si la conexión se cae (por ejemplo, al reiniciar el servidor en
 * pleno directo), reintenta con espera creciente hasta 5 s.
 */
export function useMarcador(clave = "") {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [conexion, setConexion] = useState<EstadoConexion>("conectando");
  const [puedeEditar, setPuedeEditar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let cerrado = false;
    let intentos = 0;
    let reintento: number | undefined;

    const conectar = () => {
      setConexion("conectando");
      const protocolo = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${protocolo}://${location.host}/ws?clave=${encodeURIComponent(clave)}`);
      socket.current = ws;

      ws.onopen = () => {
        intentos = 0;
        setConexion("conectado");
      };
      ws.onmessage = (evento) => {
        const mensaje = JSON.parse(evento.data) as MensajeServidor;
        if (mensaje.tipo === "error") return setError(mensaje.mensaje);
        // Descarta estados viejos que lleguen fuera de orden.
        setEstado((actual) => (actual && actual.version > mensaje.estado.version ? actual : mensaje.estado));
        if (mensaje.puedeEditar !== undefined) setPuedeEditar(mensaje.puedeEditar);
      };
      ws.onclose = () => {
        if (cerrado) return;
        setConexion("desconectado");
        reintento = window.setTimeout(conectar, Math.min(5000, 500 * 2 ** intentos++));
      };
    };

    conectar();
    return () => {
      cerrado = true;
      window.clearTimeout(reintento);
      socket.current?.close();
    };
  }, [clave]);

  const enviar = (accion: Accion) => {
    setError(null);
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(accion));
    else setError("Sin conexión con el servidor");
  };

  return { estado, conexion, puedeEditar, error, enviar };
}

/** Fuerza un re-render periódico, para el cronómetro. */
export function useAhora(intervaloMs = 200) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), intervaloMs);
    return () => window.clearInterval(id);
  }, [intervaloMs]);
  return ahora;
}

export function formatearTiempo(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const dos = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`;
}
