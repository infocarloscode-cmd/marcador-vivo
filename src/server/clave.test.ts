import { describe, expect, it } from "vitest";
import { claveValida } from "./clave";

describe("clave del panel", () => {
  it("sin clave configurada, cualquiera puede editar", () => {
    expect(claveValida(null, undefined)).toBe(true);
  });

  it("con clave configurada, exige la misma", () => {
    expect(claveValida("torneo2026", "torneo2026")).toBe(true);
    expect(claveValida("torneo2026", "torneo2027")).toBe(false);
    expect(claveValida("torneo2026", "")).toBe(false);
    expect(claveValida("torneo2026", null)).toBe(false);
    expect(claveValida("torneo2026", "corta")).toBe(false);
  });
});
