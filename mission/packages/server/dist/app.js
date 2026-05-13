import Fastify from "fastify";
import websocket from "@fastify/websocket";
import { registerRoutes } from "./routes.js";
import { registerWebSocket } from "./websocket.js";
export async function buildApp(workdir) {
    const app = Fastify({ logger: false });
    await app.register(websocket);
    await app.register(registerRoutes, { workdir });
    await app.register(registerWebSocket);
    return app;
}
//# sourceMappingURL=app.js.map