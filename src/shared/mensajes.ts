import type { Estado } from "./estado.ts";

/** Mensajes que el servidor envía por WebSocket. */
export type MensajeServidor =
  | { tipo: "estado"; estado: Estado; puedeEditar?: boolean }
  | { tipo: "error"; mensaje: string };
