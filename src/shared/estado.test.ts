import { describe, expect, it } from "vitest";
import {
  aplicarAccion,
  esAccion,
  estadoInicial,
  mapasParaGanar,
  restanteEn,
  restaurarEstado,
  type Accion,
  type Estado,
} from "./estado";

const aplicar = (estado: Estado, ...acciones: Accion[]) =>
  acciones.reduce((e, a) => aplicarAccion(e, a, 0), estado);

describe("marcador", () => {
  it("suma y resta puntos sin bajar de cero", () => {
    const e = aplicar(
      estadoInicial(),
      { tipo: "marcador/sumar", lado: "a", delta: 2 },
      { tipo: "marcador/sumar", lado: "a", delta: -5 },
    );
    expect(e.marcador.a.puntos).toBe(0);
  });

  it("no cambia la versión si la acción no cambia nada", () => {
    const inicial = estadoInicial();
    const e = aplicar(inicial, { tipo: "marcador/sumar", lado: "b", delta: -1 });
    expect(e).toBe(inicial);
    expect(e.version).toBe(0);
  });

  it("sube la versión con cada cambio real", () => {
    const e = aplicar(
      estadoInicial(),
      { tipo: "marcador/sumar", lado: "a", delta: 1 },
      { tipo: "marcador/sumar", lado: "b", delta: 1 },
    );
    expect(e.version).toBe(2);
  });

  it("al ganar un mapa suma el mapa y reinicia las rondas de ambos", () => {
    const e = aplicar(
      estadoInicial(),
      { tipo: "marcador/sumar", lado: "a", delta: 13 },
      { tipo: "marcador/sumar", lado: "b", delta: 9 },
      { tipo: "marcador/ganarMapa", lado: "a" },
    );
    expect(e.marcador.a.mapas).toBe(1);
    expect(e.marcador.a.puntos).toBe(0);
    expect(e.marcador.b.puntos).toBe(0);
  });

  it("no deja sumar mapas cuando la serie ya terminó", () => {
    const e = aplicar(
      estadoInicial(), // mejor de 3
      { tipo: "marcador/ganarMapa", lado: "b" },
      { tipo: "marcador/ganarMapa", lado: "b" },
      { tipo: "marcador/ganarMapa", lado: "a" },
    );
    expect(e.marcador.b.mapas).toBe(2);
    expect(e.marcador.a.mapas).toBe(0);
  });

  it("al bajar a mejor de 1 recorta los mapas ganados", () => {
    const e = aplicar(
      estadoInicial(),
      { tipo: "marcador/mejorDe", mejorDe: 5 },
      { tipo: "marcador/ganarMapa", lado: "a" },
      { tipo: "marcador/ganarMapa", lado: "a" },
      { tipo: "marcador/mejorDe", mejorDe: 1 },
    );
    expect(e.marcador.a.mapas).toBe(1);
  });

  it("intercambia los lados con todos sus datos", () => {
    const inicial = estadoInicial();
    const e = aplicar(inicial, { tipo: "marcador/sumar", lado: "a", delta: 3 }, { tipo: "marcador/intercambiar" });
    expect(e.marcador.b.nombre).toBe(inicial.marcador.a.nombre);
    expect(e.marcador.b.puntos).toBe(3);
  });

  it("limpia los textos y normaliza la abreviatura", () => {
    const e = aplicar(estadoInicial(), {
      tipo: "marcador/editarEquipo",
      lado: "a",
      cambios: { nombre: "   Los   Halcones  ", abreviatura: "halcon", color: "#00ff88" },
    });
    expect(e.marcador.a.nombre).toBe("Los Halcones");
    expect(e.marcador.a.abreviatura).toBe("HALC");
    expect(e.marcador.a.color).toBe("#00FF88");
  });

  it("reiniciar pone rondas y mapas en cero pero conserva los nombres", () => {
    const e = aplicar(
      estadoInicial(),
      { tipo: "marcador/editarEquipo", lado: "a", cambios: { nombre: "Halcones" } },
      { tipo: "marcador/sumar", lado: "a", delta: 4 },
      { tipo: "marcador/ganarMapa", lado: "a" },
      { tipo: "marcador/reiniciar" },
    );
    expect(e.marcador.a).toMatchObject({ nombre: "Halcones", puntos: 0, mapas: 0 });
  });

  it("calcula los mapas necesarios para ganar", () => {
    expect([1, 3, 5].map((n) => mapasParaGanar(n as 1 | 3 | 5))).toEqual([1, 2, 3]);
  });
});

describe("cronómetro", () => {
  it("descuenta mientras corre y se congela al pausar", () => {
    let e = aplicarAccion(estadoInicial(), { tipo: "cronometro/fijar", minutos: 1 }, 0);
    e = aplicarAccion(e, { tipo: "cronometro/iniciar" }, 1_000);
    expect(restanteEn(e.cronometro, 21_000)).toBe(40_000);

    e = aplicarAccion(e, { tipo: "cronometro/pausar" }, 21_000);
    expect(e.cronometro.corriendoDesde).toBeNull();
    expect(restanteEn(e.cronometro, 999_999)).toBe(40_000);
  });

  it("nunca baja de cero", () => {
    let e = aplicarAccion(estadoInicial(), { tipo: "cronometro/fijar", minutos: 1 }, 0);
    e = aplicarAccion(e, { tipo: "cronometro/iniciar" }, 0);
    expect(restanteEn(e.cronometro, 10 * 60_000)).toBe(0);
  });

  it("iniciar dos veces no reinicia la cuenta", () => {
    let e = aplicarAccion(estadoInicial(), { tipo: "cronometro/iniciar" }, 1_000);
    const otra = aplicarAccion(e, { tipo: "cronometro/iniciar" }, 5_000);
    expect(otra).toBe(e);
    e = otra;
    expect(e.cronometro.corriendoDesde).toBe(1_000);
  });

  it("reiniciar vuelve a la duración fijada y lo deja pausado", () => {
    let e = aplicarAccion(estadoInicial(), { tipo: "cronometro/fijar", minutos: 2 }, 0);
    e = aplicarAccion(e, { tipo: "cronometro/iniciar" }, 0);
    e = aplicarAccion(e, { tipo: "cronometro/reiniciar" }, 30_000);
    expect(e.cronometro.restanteMs).toBe(120_000);
    expect(e.cronometro.corriendoDesde).toBeNull();
  });
});

describe("validación de acciones", () => {
  it.each<[string, unknown]>([
    ["nulo", null],
    ["sin tipo", {}],
    ["tipo desconocido", { tipo: "borrarTodo" }],
    ["lado inválido", { tipo: "marcador/sumar", lado: "c", delta: 1 }],
    ["delta no numérico", { tipo: "marcador/sumar", lado: "a", delta: "1" }],
    ["delta infinito", { tipo: "marcador/sumar", lado: "a", delta: Infinity }],
    ["color inválido", { tipo: "marcador/editarEquipo", lado: "a", cambios: { color: "red" } }],
    ["campo extra en cambios", { tipo: "marcador/editarEquipo", lado: "a", cambios: { puntos: 99 } }],
    ["mejor de 2", { tipo: "marcador/mejorDe", mejorDe: 2 }],
    ["minutos negativos", { tipo: "cronometro/fijar", minutos: -1 }],
    ["visible no booleano", { tipo: "rotulo/visible", visible: "sí" }],
  ])("rechaza: %s", (_, valor) => {
    expect(esAccion(valor)).toBe(false);
  });

  it.each<Accion>([
    { tipo: "marcador/sumar", lado: "a", delta: -1 },
    { tipo: "marcador/editarEquipo", lado: "b", cambios: { nombre: "X", color: "#123ABC" } },
    { tipo: "rotulo/editar", titulo: "Hola" },
    { tipo: "cronometro/fijar", minutos: 10, etiqueta: "Pausa" },
    { tipo: "marcador/intercambiar" },
  ])("acepta: $tipo", (accion) => {
    expect(esAccion(accion)).toBe(true);
  });
});

describe("restaurar estado guardado", () => {
  it("completa campos que faltan y pausa el cronómetro", () => {
    const e = restaurarEstado({
      version: 7,
      marcador: { a: { nombre: "Halcones" } },
      cronometro: { corriendoDesde: 123, restanteMs: 5_000 },
    });
    expect(e.version).toBe(7);
    expect(e.marcador.a.nombre).toBe("Halcones");
    expect(e.marcador.a.color).toBe("#3B82F6");
    expect(e.marcador.b.nombre).toBe("Equipo Rojo");
    expect(e.cronometro.corriendoDesde).toBeNull();
    expect(e.cronometro.restanteMs).toBe(5_000);
  });

  it("si el archivo está dañado, arranca desde cero", () => {
    expect(restaurarEstado("basura")).toEqual(estadoInicial());
  });
});
