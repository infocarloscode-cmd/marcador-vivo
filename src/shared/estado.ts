// Estado compartido entre el servidor, el panel de control y los overlays.
//
// Todo cambio pasa por `aplicarAccion`, una función pura: recibe el estado
// actual y una acción, y devuelve un estado nuevo. Así el servidor es la única
// fuente de verdad y la lógica se puede probar sin red ni navegador.

export type Lado = "a" | "b";
export type MejorDe = 1 | 3 | 5;

export interface Equipo {
  nombre: string;
  abreviatura: string;
  /** Color en formato #RRGGBB. */
  color: string;
  /** Puntos (rondas) del mapa en curso. */
  puntos: number;
  /** Mapas ganados en la serie. */
  mapas: number;
}

export interface Marcador {
  titulo: string;
  a: Equipo;
  b: Equipo;
  mejorDe: MejorDe;
  visible: boolean;
}

export interface Rotulo {
  titulo: string;
  subtitulo: string;
  visible: boolean;
}

export interface Cronometro {
  etiqueta: string;
  duracionMs: number;
  /** Tiempo restante en el momento en que se pausó (o al iniciar). */
  restanteMs: number;
  /** Marca de tiempo (ms) desde la que corre; null si está pausado. */
  corriendoDesde: number | null;
  visible: boolean;
}

export interface Estado {
  /** Aumenta con cada cambio. Sirve para descartar mensajes viejos. */
  version: number;
  marcador: Marcador;
  rotulo: Rotulo;
  cronometro: Cronometro;
}

export type Accion =
  | { tipo: "marcador/sumar"; lado: Lado; delta: number }
  | { tipo: "marcador/ganarMapa"; lado: Lado }
  | { tipo: "marcador/editarEquipo"; lado: Lado; cambios: Partial<Pick<Equipo, "nombre" | "abreviatura" | "color">> }
  | { tipo: "marcador/titulo"; titulo: string }
  | { tipo: "marcador/mejorDe"; mejorDe: MejorDe }
  | { tipo: "marcador/intercambiar" }
  | { tipo: "marcador/reiniciar" }
  | { tipo: "marcador/visible"; visible: boolean }
  | { tipo: "rotulo/editar"; titulo?: string; subtitulo?: string }
  | { tipo: "rotulo/visible"; visible: boolean }
  | { tipo: "cronometro/fijar"; minutos: number; etiqueta?: string }
  | { tipo: "cronometro/iniciar" }
  | { tipo: "cronometro/pausar" }
  | { tipo: "cronometro/reiniciar" }
  | { tipo: "cronometro/visible"; visible: boolean };

export const LIMITE_TEXTO = 60;
export const MAX_PUNTOS = 999;
export const MAX_MINUTOS = 180;

export function estadoInicial(): Estado {
  return {
    version: 0,
    marcador: {
      titulo: "Gran final",
      a: { nombre: "Equipo Azul", abreviatura: "AZU", color: "#3B82F6", puntos: 0, mapas: 0 },
      b: { nombre: "Equipo Rojo", abreviatura: "ROJ", color: "#EF4444", puntos: 0, mapas: 0 },
      mejorDe: 3,
      visible: true,
    },
    rotulo: { titulo: "", subtitulo: "", visible: false },
    cronometro: {
      etiqueta: "Empezamos en",
      duracionMs: 5 * 60_000,
      restanteMs: 5 * 60_000,
      corriendoDesde: null,
      visible: false,
    },
  };
}

/** Mapas necesarios para ganar la serie (Bo3 → 2, Bo5 → 3). */
export function mapasParaGanar(mejorDe: MejorDe): number {
  return Math.ceil(mejorDe / 2);
}

/** Tiempo que le queda al cronómetro en el instante `ahora`. */
export function restanteEn(c: Cronometro, ahora: number): number {
  if (c.corriendoDesde === null) return c.restanteMs;
  return Math.max(0, c.restanteMs - (ahora - c.corriendoDesde));
}

const limpiarTexto = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, LIMITE_TEXTO);
const acotar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function conEquipo(m: Marcador, lado: Lado, cambio: (e: Equipo) => Equipo): Marcador {
  return { ...m, [lado]: cambio(m[lado]) };
}

export function aplicarAccion(estado: Estado, accion: Accion, ahora: number = Date.now()): Estado {
  const siguiente = reducir(estado, accion, ahora);
  return siguiente === estado ? estado : { ...siguiente, version: estado.version + 1 };
}

function reducir(estado: Estado, accion: Accion, ahora: number): Estado {
  const { marcador, rotulo, cronometro } = estado;

  switch (accion.tipo) {
    case "marcador/sumar": {
      const m = conEquipo(marcador, accion.lado, (e) => ({
        ...e,
        puntos: acotar(e.puntos + Math.trunc(accion.delta), 0, MAX_PUNTOS),
      }));
      return m[accion.lado].puntos === marcador[accion.lado].puntos ? estado : { ...estado, marcador: m };
    }

    case "marcador/ganarMapa": {
      const tope = mapasParaGanar(marcador.mejorDe);
      if (marcador.a.mapas >= tope || marcador.b.mapas >= tope) return estado; // la serie ya terminó
      const m = conEquipo(marcador, accion.lado, (e) => ({ ...e, mapas: e.mapas + 1 }));
      // Al cerrar un mapa, las rondas vuelven a cero para el siguiente.
      return {
        ...estado,
        marcador: { ...m, a: { ...m.a, puntos: 0 }, b: { ...m.b, puntos: 0 } },
      };
    }

    case "marcador/editarEquipo": {
      const { nombre, abreviatura, color } = accion.cambios;
      return {
        ...estado,
        marcador: conEquipo(marcador, accion.lado, (e) => ({
          ...e,
          ...(nombre !== undefined && { nombre: limpiarTexto(nombre) }),
          ...(abreviatura !== undefined && { abreviatura: limpiarTexto(abreviatura).toUpperCase().slice(0, 4) }),
          ...(color !== undefined && esColor(color) && { color: color.toUpperCase() }),
        })),
      };
    }

    case "marcador/titulo":
      return { ...estado, marcador: { ...marcador, titulo: limpiarTexto(accion.titulo) } };

    case "marcador/mejorDe": {
      const tope = mapasParaGanar(accion.mejorDe);
      return {
        ...estado,
        marcador: {
          ...marcador,
          mejorDe: accion.mejorDe,
          a: { ...marcador.a, mapas: Math.min(marcador.a.mapas, tope) },
          b: { ...marcador.b, mapas: Math.min(marcador.b.mapas, tope) },
        },
      };
    }

    case "marcador/intercambiar":
      return { ...estado, marcador: { ...marcador, a: marcador.b, b: marcador.a } };

    case "marcador/reiniciar":
      return {
        ...estado,
        marcador: {
          ...marcador,
          a: { ...marcador.a, puntos: 0, mapas: 0 },
          b: { ...marcador.b, puntos: 0, mapas: 0 },
        },
      };

    case "marcador/visible":
      return marcador.visible === accion.visible ? estado : { ...estado, marcador: { ...marcador, visible: accion.visible } };

    case "rotulo/editar":
      return {
        ...estado,
        rotulo: {
          ...rotulo,
          ...(accion.titulo !== undefined && { titulo: limpiarTexto(accion.titulo) }),
          ...(accion.subtitulo !== undefined && { subtitulo: limpiarTexto(accion.subtitulo) }),
        },
      };

    case "rotulo/visible":
      return rotulo.visible === accion.visible ? estado : { ...estado, rotulo: { ...rotulo, visible: accion.visible } };

    case "cronometro/fijar": {
      const ms = Math.round(acotar(accion.minutos, 0, MAX_MINUTOS) * 60_000);
      return {
        ...estado,
        cronometro: {
          ...cronometro,
          etiqueta: accion.etiqueta !== undefined ? limpiarTexto(accion.etiqueta) : cronometro.etiqueta,
          duracionMs: ms,
          restanteMs: ms,
          corriendoDesde: null,
        },
      };
    }

    case "cronometro/iniciar":
      if (cronometro.corriendoDesde !== null || cronometro.restanteMs <= 0) return estado;
      return { ...estado, cronometro: { ...cronometro, corriendoDesde: ahora } };

    case "cronometro/pausar":
      if (cronometro.corriendoDesde === null) return estado;
      return {
        ...estado,
        cronometro: { ...cronometro, restanteMs: restanteEn(cronometro, ahora), corriendoDesde: null },
      };

    case "cronometro/reiniciar":
      return { ...estado, cronometro: { ...cronometro, restanteMs: cronometro.duracionMs, corriendoDesde: null } };

    case "cronometro/visible":
      return cronometro.visible === accion.visible
        ? estado
        : { ...estado, cronometro: { ...cronometro, visible: accion.visible } };
  }
}

// ---------------------------------------------------------------------------
// Validación de lo que llega por la red. Nada que venga de un cliente se
// aplica sin pasar por aquí.
// ---------------------------------------------------------------------------

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const esLado = (x: unknown): x is Lado => x === "a" || x === "b";
const esBool = (x: unknown): x is boolean => typeof x === "boolean";
const esTextoOpcional = (x: unknown) => x === undefined || typeof x === "string";
const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
export const esColor = (x: unknown): x is string => typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x);

export function esAccion(x: unknown): x is Accion {
  if (!esObjeto(x) || typeof x.tipo !== "string") return false;

  switch (x.tipo) {
    case "marcador/sumar":
      return esLado(x.lado) && esNumero(x.delta) && Math.abs(x.delta) <= MAX_PUNTOS;
    case "marcador/ganarMapa":
      return esLado(x.lado);
    case "marcador/editarEquipo": {
      if (!esLado(x.lado) || !esObjeto(x.cambios)) return false;
      const { nombre, abreviatura, color, ...resto } = x.cambios;
      return (
        Object.keys(resto).length === 0 &&
        esTextoOpcional(nombre) &&
        esTextoOpcional(abreviatura) &&
        (color === undefined || esColor(color))
      );
    }
    case "marcador/titulo":
      return typeof x.titulo === "string";
    case "marcador/mejorDe":
      return x.mejorDe === 1 || x.mejorDe === 3 || x.mejorDe === 5;
    case "marcador/intercambiar":
    case "marcador/reiniciar":
    case "cronometro/iniciar":
    case "cronometro/pausar":
    case "cronometro/reiniciar":
      return true;
    case "marcador/visible":
    case "rotulo/visible":
    case "cronometro/visible":
      return esBool(x.visible);
    case "rotulo/editar":
      return esTextoOpcional(x.titulo) && esTextoOpcional(x.subtitulo);
    case "cronometro/fijar":
      return esNumero(x.minutos) && x.minutos >= 0 && x.minutos <= MAX_MINUTOS && esTextoOpcional(x.etiqueta);
    default:
      return false;
  }
}

/**
 * Recupera un estado guardado en disco. Si el archivo es de una versión vieja
 * o está dañado, completa lo que falte con los valores iniciales en lugar de
 * romper el servidor.
 */
export function restaurarEstado(guardado: unknown): Estado {
  const base = estadoInicial();
  if (!esObjeto(guardado)) return base;
  const g = guardado as Partial<Estado>;
  return {
    version: esNumero(g.version) ? g.version : 0,
    marcador: {
      ...base.marcador,
      ...(esObjeto(g.marcador) ? g.marcador : {}),
      a: { ...base.marcador.a, ...(esObjeto(g.marcador?.a) ? g.marcador.a : {}) },
      b: { ...base.marcador.b, ...(esObjeto(g.marcador?.b) ? g.marcador.b : {}) },
    },
    rotulo: { ...base.rotulo, ...(esObjeto(g.rotulo) ? g.rotulo : {}) },
    // Un cronómetro que corría cuando se apagó el servidor vuelve pausado.
    cronometro: { ...base.cronometro, ...(esObjeto(g.cronometro) ? g.cronometro : {}), corriendoDesde: null },
  };
}
