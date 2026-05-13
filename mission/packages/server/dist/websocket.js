import { getEventBus } from "@mission/engine";
export async function registerWebSocket(app) {
    const bus = getEventBus();
    app.get("/ws", { websocket: true }, (socket, _req) => {
        const forward = (event) => {
            try {
                socket.send(JSON.stringify({ type: "agent_event", event }));
            }
            catch { }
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
//# sourceMappingURL=websocket.js.map