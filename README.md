# Marcador Vivo

Overlays en vivo para OBS (un marcador, un rótulo y un cronómetro) que se controlan desde un panel web. Cualquier cambio en el panel aparece en el directo en menos de un segundo, sin tocar OBS.

Está pensado para streamers y organizadores de torneos pequeños. El ayudante del stream puede llevar el marcador desde el móvil mientras el streamer juega.

| Panel de control | Overlay en OBS |
| --- | --- |
| ![Panel de control](docs/panel.png) | ![Overlay del marcador](docs/overlay-marcador.png) |

## Qué hace

- **Marcador**:
  - dos equipos con nombre, color, rondas y mapas ganados;
  - series al mejor de 1, 3 o 5;
  - cambiar de lado y reiniciar la serie.
- **Rótulo**: nombre y cargo de la persona en pantalla (narrador, invitado, jugador).
- **Cronómetro**: cuenta atrás para «Empezamos en…» o para las pausas. Parpadea al llegar a cero.
- **Mostrar u ocultar** cada overlay con una animación, sin tocar las escenas de OBS.
- **Varios paneles a la vez**: dos personas pueden controlar el mismo directo y lo que cambia una lo ve la otra al momento.
- **Resiste reinicios**: el estado se guarda en disco. Si el servidor se cae, los overlays se reconectan solos y siguen mostrando lo último.
- **Panel protegido con clave**. Las URLs de los overlays son solo de lectura, así que no pasa nada si alguien las ve.

## Cómo funciona

```
 Panel (React) ──acción──▶ Servidor (Node + WebSocket) ──estado──▶ Overlays (React en OBS)
                               │
                               └─▶ data/estado.json
```

- **Una sola fuente de verdad.** Los clientes no cambian el estado. Envían *acciones* (`marcador/sumar`, `cronometro/iniciar`…) y el servidor las aplica y reparte el estado nuevo a todos.
- **Lógica pura y probada.** Todas las reglas están en [`src/shared/estado.ts`](src/shared/estado.ts), en la función `aplicarAccion`, sin red ni DOM. Por ejemplo:
  - al ganar un mapa, las rondas vuelven a cero;
  - no se pueden sumar mapas cuando la serie ya terminó;
  - bajar de Bo5 a Bo1 recorta los mapas ganados.
- **Nada se aplica sin validar.** `esAccion` revisa cada mensaje que llega por WebSocket o HTTP: tipos, rangos, colores `#RRGGBB` y que no haya campos extra. Los textos se limpian y se recortan.
- **El cronómetro no depende de un intervalo en el servidor.** Se guarda *desde cuándo corre* y *cuánto quedaba*. Cada overlay calcula el tiempo restante por su cuenta, así no se desincroniza aunque se pierdan mensajes.
- **Versionado.** Cada cambio sube `version` y los clientes descartan estados viejos que lleguen fuera de orden.
- **Escritura a disco agrupada y atómica.** Se escribe a un archivo temporal y luego se renombra, para que nunca quede un JSON a medias.

## Uso

Requiere Node 20 o superior.

```bash
npm install
npm run build          # compila el panel y los overlays
CLAVE_PANEL=miclave npm start
```

En Windows (PowerShell): `$env:CLAVE_PANEL="miclave"; npm start`.

1. Abre `http://localhost:4545/control?clave=miclave`. La clave se queda guardada en ese navegador.
2. En OBS: **Fuentes → + → Navegador**, pega una de estas URLs y usa un tamaño de 1920×1080:
   - `http://localhost:4545/overlay/marcador`
   - `http://localhost:4545/overlay/rotulo`
   - `http://localhost:4545/overlay/cronometro`
3. Para llevarlo desde el móvil, abre la dirección de red que muestra la consola al arrancar (`http://192.168.x.x:4545/control`).

Si no defines `CLAVE_PANEL`, cualquiera que abra el panel en tu red puede editar.

### Desarrollo

```bash
npm run dev        # servidor con recarga + Vite en http://localhost:5173
npm test           # pruebas (Vitest)
npm run typecheck  # TypeScript estricto
```

## Estructura

```
src/shared/estado.ts     Tipos, reglas (aplicarAccion), validación y restauración
src/shared/mensajes.ts   Mensajes del servidor por WebSocket
src/server/index.ts      Express + WebSocket, difusión y apagado limpio
src/server/almacen.ts    Persistencia en JSON con escrituras agrupadas
src/server/clave.ts      Comparación de la clave en tiempo constante
web/src/Panel.tsx        Panel de control
web/src/overlays.tsx     Overlays para OBS
web/src/conexion.ts      Hook de WebSocket con reconexión exponencial
```

## Próximos pasos

- Atajos de teclado en el panel para sumar puntos sin mirar.
- Temas visuales para los overlays (colores y tipografías por torneo).
- Varias salas en un mismo servidor, para llevar más de un directo.
- Lista de jugadores para cambiar el rótulo con un clic.

## Licencia

MIT. Hecho por Carlos Gómez ([Carloscode_](https://infocarloscode-cmd.github.io)).
