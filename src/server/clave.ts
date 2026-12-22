import { timingSafeEqual } from "node:crypto";

/**
 * Compara la clave recibida con la configurada sin filtrar información por
 * el tiempo de respuesta. Si no hay clave configurada, todo cliente puede editar.
 */
export function claveValida(configurada: string | null, recibida: string | null | undefined): boolean {
  if (!configurada) return true;
  if (!recibida) return false;
  const a = Buffer.from(configurada);
  const b = Buffer.from(recibida);
  return a.length === b.length && timingSafeEqual(a, b);
}
