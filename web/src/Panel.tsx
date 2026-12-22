import { useState } from "react";
import { mapasParaGanar, restanteEn, type Accion, type Equipo, type Lado, type MejorDe } from "../../src/shared/estado";
import { formatearTiempo, guardarClave, leerClave, useAhora, useMarcador } from "./conexion";

export function Panel() {
  const [clave, setClave] = useState(leerClave);
  const { estado, conexion, puedeEditar, error, enviar } = useMarcador(clave);

  if (!estado) return <p className="panel-cargando">Conectando con el servidor…</p>;
  const { marcador, rotulo } = estado;
  const tope = mapasParaGanar(marcador.mejorDe);
  const serieTerminada = marcador.a.mapas >= tope || marcador.b.mapas >= tope;

  return (
    <main className="panel">
      <header className="panel-cabecera">
        <h1>Marcador Vivo</h1>
        <span className={`punto ${conexion}`}>{conexion}</span>
      </header>

      {!puedeEditar && (
        <form
          className="tarjeta aviso"
          onSubmit={(e) => {
            e.preventDefault();
            const valor = String(new FormData(e.currentTarget).get("clave") ?? "");
            guardarClave(valor);
            setClave(valor);
          }}
        >
          <p>Este panel está en modo lectura. Escribe la clave del panel para poder editar.</p>
          <input name="clave" type="password" autoComplete="current-password" placeholder="Clave del panel" />
          <button>Entrar</button>
        </form>
      )}
      {error && <p className="tarjeta error">{error}</p>}

      <fieldset disabled={!puedeEditar} className="panel-cuerpo">
        <section className="tarjeta">
          <div className="fila-titulo">
            <h2>Marcador</h2>
            <Interruptor activo={marcador.visible} onCambio={(v) => enviar({ tipo: "marcador/visible", visible: v })} />
          </div>

          <label className="campo">
            Título
            <TextoDiferido valor={marcador.titulo} onConfirmar={(t) => enviar({ tipo: "marcador/titulo", titulo: t })} />
          </label>

          <div className="equipos">
            <ControlEquipo lado="a" equipo={marcador.a} enviar={enviar} serieTerminada={serieTerminada} />
            <ControlEquipo lado="b" equipo={marcador.b} enviar={enviar} serieTerminada={serieTerminada} />
          </div>

          <div className="fila-botones">
            <label className="campo en-linea">
              Serie
              <select
                value={marcador.mejorDe}
                onChange={(e) => enviar({ tipo: "marcador/mejorDe", mejorDe: Number(e.target.value) as MejorDe })}
              >
                <option value={1}>Mejor de 1</option>
                <option value={3}>Mejor de 3</option>
                <option value={5}>Mejor de 5</option>
              </select>
            </label>
            <button onClick={() => enviar({ tipo: "marcador/intercambiar" })}>⇄ Cambiar lados</button>
            <button
              className="peligro"
              onClick={() => confirm("¿Poner el marcador y los mapas en cero?") && enviar({ tipo: "marcador/reiniciar" })}
            >
              Reiniciar serie
            </button>
          </div>
        </section>

        <section className="tarjeta">
          <div className="fila-titulo">
            <h2>Rótulo</h2>
            <Interruptor activo={rotulo.visible} onCambio={(v) => enviar({ tipo: "rotulo/visible", visible: v })} />
          </div>
          <label className="campo">
            Título
            <TextoDiferido
              valor={rotulo.titulo}
              placeholder="Ej.: Ana «Nova» Pérez"
              onConfirmar={(t) => enviar({ tipo: "rotulo/editar", titulo: t })}
            />
          </label>
          <label className="campo">
            Subtítulo
            <TextoDiferido
              valor={rotulo.subtitulo}
              placeholder="Ej.: Narrador"
              onConfirmar={(t) => enviar({ tipo: "rotulo/editar", subtitulo: t })}
            />
          </label>
        </section>

        <ControlCronometro estado={estado.cronometro} enviar={enviar} />

        <section className="tarjeta">
          <h2>URLs para OBS</h2>
          <p className="ayuda">
            En OBS: <em>Fuentes → + → Navegador</em>, pega la URL y usa 1920×1080. El fondo es transparente.
          </p>
          {["marcador", "rotulo", "cronometro"].map((nombre) => (
            <UrlCopiable key={nombre} url={`${location.origin}/overlay/${nombre}`} />
          ))}
        </section>
      </fieldset>
    </main>
  );
}

function ControlEquipo(props: { lado: Lado; equipo: Equipo; enviar: (a: Accion) => void; serieTerminada: boolean }) {
  const { lado, equipo, enviar, serieTerminada } = props;
  const editar = (cambios: Partial<Pick<Equipo, "nombre" | "abreviatura" | "color">>) =>
    enviar({ tipo: "marcador/editarEquipo", lado, cambios });

  return (
    <div className="equipo" style={{ "--color": equipo.color } as React.CSSProperties}>
      <div className="equipo-datos">
        <input
          type="color"
          value={equipo.color}
          aria-label="Color del equipo"
          onChange={(e) => editar({ color: e.target.value })}
        />
        <TextoDiferido valor={equipo.nombre} etiqueta="Nombre del equipo" onConfirmar={(nombre) => editar({ nombre })} />
      </div>
      <div className="equipo-puntos">
        <button aria-label="Restar punto" onClick={() => enviar({ tipo: "marcador/sumar", lado, delta: -1 })}>
          −
        </button>
        <output>{equipo.puntos}</output>
        <button aria-label="Sumar punto" onClick={() => enviar({ tipo: "marcador/sumar", lado, delta: 1 })}>
          +
        </button>
      </div>
      <button disabled={serieTerminada} onClick={() => enviar({ tipo: "marcador/ganarMapa", lado })}>
        Gana el mapa ({equipo.mapas})
      </button>
    </div>
  );
}

function ControlCronometro({ estado: c, enviar }: { estado: Parameters<typeof restanteEn>[0]; enviar: (a: Accion) => void }) {
  const ahora = useAhora(250);
  const [minutos, setMinutos] = useState(String(c.duracionMs / 60_000));
  const corriendo = c.corriendoDesde !== null;

  return (
    <section className="tarjeta">
      <div className="fila-titulo">
        <h2>Cronómetro</h2>
        <Interruptor activo={c.visible} onCambio={(v) => enviar({ tipo: "cronometro/visible", visible: v })} />
      </div>
      <p className="cronometro-panel">{formatearTiempo(restanteEn(c, ahora))}</p>
      <label className="campo">
        Etiqueta
        <TextoDiferido valor={c.etiqueta} onConfirmar={(t) => enviar({ tipo: "cronometro/fijar", minutos: c.duracionMs / 60_000, etiqueta: t })} />
      </label>
      <div className="fila-botones">
        <label className="campo en-linea">
          Minutos
          <input type="number" min={0} max={180} step={0.5} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        </label>
        <button onClick={() => enviar({ tipo: "cronometro/fijar", minutos: Number(minutos) || 0 })}>Fijar</button>
        {corriendo ? (
          <button onClick={() => enviar({ tipo: "cronometro/pausar" })}>Pausar</button>
        ) : (
          <button className="primario" onClick={() => enviar({ tipo: "cronometro/iniciar" })}>
            Iniciar
          </button>
        )}
        <button onClick={() => enviar({ tipo: "cronometro/reiniciar" })}>Reiniciar</button>
      </div>
    </section>
  );
}

/**
 * Campo de texto que solo envía el cambio al salir del campo o pulsar Enter,
 * para no mandar una acción por cada tecla en pleno directo.
 */
function TextoDiferido(props: { valor: string; onConfirmar: (v: string) => void; placeholder?: string; etiqueta?: string }) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = () => {
    if (borrador !== null && borrador !== props.valor) props.onConfirmar(borrador);
    setBorrador(null);
  };
  return (
    <input
      value={borrador ?? props.valor}
      placeholder={props.placeholder}
      aria-label={props.etiqueta}
      maxLength={60}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === "Enter") confirmar();
        if (e.key === "Escape") setBorrador(null);
      }}
    />
  );
}

function Interruptor({ activo, onCambio }: { activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={activo} className={`interruptor ${activo ? "activo" : ""}`} onClick={() => onCambio(!activo)}>
      {activo ? "En pantalla" : "Oculto"}
    </button>
  );
}

function UrlCopiable({ url }: { url: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="url">
      <code>{url}</code>
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1500);
        }}
      >
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
