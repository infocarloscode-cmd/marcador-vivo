import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Panel } from "./Panel";
import { OverlayMarcador, OverlayRotulo, OverlayCronometro } from "./overlays";
import "./estilos.css";

// Enrutado mínimo: no hace falta una librería para cinco rutas fijas.
// Las URLs de overlay son las que se pegan en OBS como "Fuente de navegador".
const rutas: Record<string, () => React.ReactNode> = {
  "/overlay/marcador": OverlayMarcador,
  "/overlay/rotulo": OverlayRotulo,
  "/overlay/cronometro": OverlayCronometro,
};

const ruta = window.location.pathname.replace(/\/+$/, "") || "/";
const Vista = rutas[ruta] ?? Panel;
if (ruta.startsWith("/overlay/")) document.body.classList.add("modo-overlay");

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <Vista />
  </StrictMode>,
);
