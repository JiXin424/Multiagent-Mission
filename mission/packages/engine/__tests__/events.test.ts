import { describe, it, expect } from "vitest";
import { EventBus } from "../src/events.js";
import type { AgentEvent } from "@mission/shared";

describe("EventBus", () => {
  it("publishes and receives events", () => {
    const bus = new EventBus();
    const received: AgentEvent[] = [];
    bus.on("agent_stdout", (e: AgentEvent) => received.push(e));

    bus.emit("agent_stdout", { type: "agent_stdout", role: "worker", data: "hello" });
    expect(received).toHaveLength(1);
    expect(received[0].data).toBe("hello");
  });

  it("tracks history", () => {
    const bus = new EventBus();
    bus.emit("agent_stdout", { type: "agent_stdout", role: "worker", data: "a" });
    bus.emit("agent_stdout", { type: "agent_stdout", role: "worker", data: "b" });
    const history = bus.getHistory();
    expect(history).toHaveLength(2);
  });

  it("caps history at maxHistory", () => {
    const bus = new EventBus(10);
    for (let i = 0; i < 20; i++) {
      bus.emit("agent_stdout", { type: "agent_stdout", role: "worker", data: `msg-${i}` });
    }
    const history = bus.getHistory();
    expect(history).toHaveLength(10);
    expect(history[0].data).toBe("msg-10");
  });
});
