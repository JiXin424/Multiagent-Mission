import type { FastifyInstance } from "fastify";
import { getEventBus } from "@mission/engine";
import type { AgentEvent } from "@mission/shared";

export async function registerWebSocket(app: FastifyInstance) {
  const bus = getEventBus();

  app.get("/ws", { websocket: true }, (socket, _req) => {
    const forward = (event: AgentEvent) => {
      try { socket.send(JSON.stringify({ type: "agent_event", event })); } catch {}
    };

    bus.on("agent_stdout", forward);
    bus.on("agent_tool", forward);
    bus.on("agent_end", forward);

    socket.on("close", () => {
      bus.off("agent_stdout", forward);
      bus.off("agent_tool", forward);
      bus.off("agent_end", forward);
    });
  });
}
