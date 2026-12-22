import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { restaurarEstado, type Estado } from "../shared/estado.ts";

/**
 * Guarda el estado en un archivo JSON para que sobreviva a un reinicio
 * (por ejemplo, si se cierra la terminal en medio de un torneo).
 *
 * Las escrituras se agrupan: si llegan muchos cambios seguidos, solo se
 * escribe el último. Se escribe a un archivo temporal y luego se renombra,
 * para no dejar nunca un JSON a medias.
 */
export class Almacen {
  private pendiente: Estado | null = null;
  private temporizador: NodeJS.Timeout | null = null;
  private escribiendo: Promise<void> = Promise.resolve();

  constructor(
    private readonly ruta: string,
    private readonly esperaMs = 300,
  ) {}

  async cargar(): Promise<Estado> {
    try {
      const texto = await readFile(this.ruta, "utf8");
      return restaurarEstado(JSON.parse(texto));
    } catch {
      return restaurarEstado(undefined);
    }
  }

  guardar(estado: Estado): void {
    this.pendiente = estado;
    if (this.temporizador) return;
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.vaciar();
    }, this.esperaMs);
  }

  /** Escribe ya lo que esté pendiente. Se usa al apagar el servidor. */
  async vaciar(): Promise<void> {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    const estado = this.pendiente;
    if (!estado) return this.escribiendo;
    this.pendiente = null;

    this.escribiendo = this.escribiendo.then(async () => {
      await mkdir(dirname(this.ruta), { recursive: true });
      const temporal = `${this.ruta}.tmp`;
      await writeFile(temporal, JSON.stringify(estado, null, 2), "utf8");
      await rename(temporal, this.ruta);
    });
    return this.escribiendo;
  }
}
