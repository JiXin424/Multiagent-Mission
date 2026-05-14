import Fastify from "fastify";
import websocket from "@fastify/websocket";
import fastifyStatic from "@fastify/static";
import { registerRoutes } from "./routes.js";
import { registerWebSocket } from "./websocket.js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const webDist = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "dist");

let indexHtml: string;

export async function buildApp(workdir: string) {
  const app = Fastify({ logger: false });
  await app.register(websocket);
  await app.register(registerRoutes, { workdir });
  await app.register(registerWebSocket);

  // Serve web frontend static files
  await app.register(fastifyStatic, {
    root: webDist,
    prefix: "/",
    decorateReply: false,
  });

  // SPA fallback: non-API routes serve index.html
  try { indexHtml = readFileSync(resolve(webDist, "index.html"), "utf-8"); } catch { indexHtml = "<h1>Web frontend not built</h1><p>Run: cd packages/web && pnpm build</p>"; }
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api") || req.url.startsWith("/ws")) {
      reply.code(404).send({ error: "Not found" });
    } else {
      reply.header("Content-Type", "text/html; charset=utf-8").send(indexHtml);
    }
  });

  return app;
}
