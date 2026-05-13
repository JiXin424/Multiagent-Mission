import { describe, it, expect, vi, beforeEach } from "vitest";
import { Agent, type ToolResultInfo } from "../src/agents/base.js";
import type Anthropic from "@anthropic-ai/sdk";

const mockStream = {
  on: vi.fn().mockReturnThis(),
  finalMessage: vi.fn(),
};

vi.mock("@anthropic-ai/sdk", () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: { stream: vi.fn().mockReturnValue(mockStream) },
  })),
}));

class TestAgent extends Agent {
  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    return { id: call.id, output: `mock result for ${call.name}` };
  }
}

describe("Agent", () => {
  beforeEach(() => { vi.clearAllMocks(); mockStream.on.mockReturnThis(); });

  it("emits start and end events", async () => {
    mockStream.finalMessage.mockResolvedValue({
      content: [{ type: "text", text: "done" }],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    const agent = new TestAgent({
      model: "test-model", systemPrompt: "test", tools: [], maxTurns: 5, maxTokens: 1000,
    });

    const events: string[] = [];
    agent.on("start", () => events.push("start"));
    agent.on("end", () => events.push("end"));

    const result = await agent.run("hello");
    expect(events).toEqual(["start", "end"]);
    expect(result.text).toBe("done");
  });

  it("handles tool use loop", async () => {
    mockStream.finalMessage
      .mockResolvedValueOnce({
        content: [{ type: "tool_use", id: "tu1", name: "Read", input: { file_path: "/test.txt" } }],
        usage: { input_tokens: 10, output_tokens: 5 },
      })
      .mockResolvedValueOnce({
        content: [{ type: "text", text: "final answer" }],
        usage: { input_tokens: 15, output_tokens: 10 },
      });

    const agent = new TestAgent({
      model: "test-model", systemPrompt: "test",
      tools: [{ name: "Read", description: "read", input_schema: { type: "object", properties: { file_path: { type: "string" } }, required: ["file_path"] } }],
      maxTurns: 5, maxTokens: 1000,
    });

    const toolCalls: any[] = [];
    agent.on("tool_use", (t) => toolCalls.push(t));

    const result = await agent.run("read file");
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0].name).toBe("Read");
    expect(result.text).toBe("final answer");
    expect(result.usage.input_tokens).toBe(25);
    expect(result.toolResults).toHaveLength(1);
    expect(result.toolResults[0].output).toContain("mock result");
  });
});
