import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { aplicarAccion, esAccion, type Accion, type Estado } from "../shared/estado.ts";
import type { MensajeServidor } from "../shared/mensajes.ts";
import { Almacen } from "./almacen.ts";
import { claveValida } from "./clave.ts";

const PUERTO = Number(process.env.PUERTO ?? 4545);
/** Si se define, el panel tiene que mandar esta clave para cambiar algo. Los overlays solo leen. */
const CLAVE = process.env.CLAVE_PANEL?.trim() || null;
const RAIZ = resolve(import.meta.dirname, "../..");
const CARPETA_WEB = join(RAIZ, "dist/web");

const almacen = new Almacen(join(RAIZ, "data/estado.json"));
let estado: Estado = await almacen.cargar();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));

app.get("/api/estado", (_req, res) => {
  res.json(estado);
});

app.post("/api/accion", (req, res) => {
  if (!claveValida(CLAVE, req.get("x-clave-panel"))) {
    res.status(401).json({ error: "Clave del panel incorrecta" });
    return;
  }
  if (!esAccion(req.body)) {
    res.status(400).json({ error: "Acción inválida" });
    return;
  }
  despachar(req.body);
  res.json(estado);
});

app.get("/api/salud", (_req, res) => {
  res.json({ ok: true, version: estado.version, clientes: wss.clients.size });
});

// En producción el mismo servidor entrega el panel y los overlays ya compilados.
if (existsSync(CARPETA_WEB)) {
  app.use(express.static(CARPETA_WEB));
  app.get(/^\/(?!api|ws).*/, (_req, res) => res.sendFile(join(CARPETA_WEB, "index.html")));
}

const servidor = createServer(app);
const wss = new WebSocketServer({ server: servidor, path: "/ws", maxPayload: 16 * 1024 });

wss.on("connection", (socket, req) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const puedeEditar = claveValida(CLAVE, url.searchParams.get("clave"));

  enviar(socket, { tipo: "estado", estado, puedeEditar });

  socket.on("message", (datos) => {
    let mensaje: unknown;
    try {
      mensaje = JSON.parse(datos.toString());
    } catch {
      return enviar(socket, { tipo: "error", mensaje: "JSON inválido" });
    }
    if (!puedeEditar) return enviar(socket, { tipo: "error", mensaje: "Esta conexión es solo de lectura" });
    if (!esAccion(mensaje)) return enviar(socket, { tipo: "error", mensaje: "Acción inválida" });
    despachar(mensaje);
  });
});

// Mantiene vivas las conexiones detrás de proxies que cortan sockets inactivos.
const latido = setInterval(() => {
  for (const cliente of wss.clients) if (cliente.readyState === WebSocket.OPEN) cliente.ping();
}, 25_000);

function despachar(accion: Accion) {
  const nuevo = aplicarAccion(estado, accion);
  if (nuevo === estado) return;
  estado = nuevo;
  almacen.guardar(estado);
  for (const cliente of wss.clients) enviar(cliente, { tipo: "estado", estado });
}

function enviar(socket: WebSocket, mensaje: MensajeServidor) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(mensaje));
}

function direccionesLocales(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i!.address);
}

servidor.listen(PUERTO, () => {
  console.log(`\nMarcador Vivo escuchando en http://localhost:${PUERTO}`);
  for (const ip of direccionesLocales()) console.log(`  En tu red:  http://${ip}:${PUERTO}/control`);
  console.log(CLAVE ? "  Panel protegido con CLAVE_PANEL." : "  Panel sin clave (define CLAVE_PANEL para protegerlo).");
});

async function apagar() {
  clearInterval(latido);
  await almacen.vaciar();
  process.exit(0);
}
process.on("SIGINT", apagar);
process.on("SIGTERM", apagar);
