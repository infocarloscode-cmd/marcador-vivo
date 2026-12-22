import { mapasParaGanar, restanteEn, type Equipo, type MejorDe } from "../../src/shared/estado";
import { formatearTiempo, useAhora, useMarcador } from "./conexion";

// Los overlays solo leen: nunca envían la clave, así que aunque alguien vea
// la URL en el directo no puede cambiar nada.

export function OverlayMarcador() {
  const { estado } = useMarcador();
  if (!estado) return null;
  const { a, b, titulo, mejorDe, visible } = estado.marcador;

  return (
    <div className={`marcador ${visible ? "entra" : "sale"}`} aria-hidden={!visible}>
      <LadoMarcador equipo={a} mejorDe={mejorDe} lado="a" />
      <div className="marcador-centro">
        <span className="marcador-titulo">{titulo}</span>
        <span className="marcador-puntos">
          {a.puntos} <small>–</small> {b.puntos}
        </span>
        {mejorDe > 1 && <span className="marcador-serie">Bo{mejorDe}</span>}
      </div>
      <LadoMarcador equipo={b} mejorDe={mejorDe} lado="b" />
    </div>
  );
}

function LadoMarcador({ equipo, mejorDe, lado }: { equipo: Equipo; mejorDe: MejorDe; lado: "a" | "b" }) {
  const tope = mapasParaGanar(mejorDe);
  return (
    <div className={`marcador-equipo lado-${lado}`} style={{ "--color": equipo.color } as React.CSSProperties}>
      <span className="marcador-nombre">{equipo.nombre}</span>
      {mejorDe > 1 && (
        <span className="marcador-mapas" aria-label={`${equipo.mapas} de ${tope} mapas`}>
          {Array.from({ length: tope }, (_, i) => (
            <i key={i} className={i < equipo.mapas ? "ganado" : ""} />
          ))}
        </span>
      )}
    </div>
  );
}

export function OverlayRotulo() {
  const { estado } = useMarcador();
  if (!estado) return null;
  const { titulo, subtitulo, visible } = estado.rotulo;
  return (
    <div className={`rotulo ${visible && titulo ? "entra" : "sale"}`}>
      <strong>{titulo}</strong>
      {subtitulo && <span>{subtitulo}</span>}
    </div>
  );
}

export function OverlayCronometro() {
  const { estado } = useMarcador();
  const ahora = useAhora();
  if (!estado) return null;
  const c = estado.cronometro;
  const restante = restanteEn(c, ahora);
  return (
    <div className={`cronometro ${c.visible ? "entra" : "sale"} ${restante === 0 ? "terminado" : ""}`}>
      {c.etiqueta && <span>{c.etiqueta}</span>}
      <strong>{formatearTiempo(restante)}</strong>
    </div>
  );
}
