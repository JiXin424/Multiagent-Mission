import Anthropic from "@anthropic-ai/sdk";
import { EventEmitter } from "events";

export interface AgentConfig {
  model: string;
  systemPrompt: string;
  tools: Anthropic.Tool[];
  maxTurns: number;
  maxTokens: number;
  apiKey?: string;
  baseURL?: string;
}

export interface ToolCallInfo { id: string; name: string; input: any; }
export interface ToolResultInfo { id: string; output: string; }

export interface AgentOutput {
  text: string;
  toolResults: ToolResultInfo[];
  usage: { input_tokens: number; output_tokens: number };
  durationMs: number;
}

export class Agent extends EventEmitter {
  protected client: Anthropic;
  protected config: AgentConfig;
  protected messages: Anthropic.MessageParam[] = [];

  constructor(config: AgentConfig) {
    super();
    this.client = new Anthropic({
      apiKey: config.apiKey || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_API_KEY,
      baseURL: config.baseURL || process.env.ANTHROPIC_BASE_URL,
    });
    this.config = config;
  }

  async run(userPrompt: string): Promise<AgentOutput> {
    this.messages.push({ role: "user", content: userPrompt });
    this.emit("start");
    const start = Date.now();
    let turns = 0;
    let finalText = "";
    const allToolResults: ToolResultInfo[] = [];
    const totalUsage = { input_tokens: 0, output_tokens: 0 };

    while (turns < this.config.maxTurns) {
      const stream = this.client.messages.stream({
        model: this.config.model,
        system: this.config.systemPrompt,
        messages: this.messages,
        tools: this.config.tools,
        max_tokens: this.config.maxTokens,
      });

      stream.on("text", (text: string) => { this.emit("token", text); });
      const message = await stream.finalMessage();
      totalUsage.input_tokens += message.usage.input_tokens;
      totalUsage.output_tokens += message.usage.output_tokens;
      this.messages.push({ role: "assistant", content: message.content });

      const toolCalls = message.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (toolCalls.length === 0) {
        finalText = message.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map(b => b.text).join("");
        break;
      }

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const tc of toolCalls) {
        this.emit("tool_use", { id: tc.id, name: tc.name, input: tc.input });
        const result = await this.executeTool(tc);
        allToolResults.push(result);
        this.emit("tool_result", result);
        toolResults.push({ type: "tool_result", tool_use_id: tc.id, content: result.output });
      }
      this.messages.push({ role: "user", content: toolResults });
      turns++;
    }

    const durationMs = Date.now() - start;
    this.emit("end", { durationMs });
    return { text: finalText, toolResults: allToolResults, usage: totalUsage, durationMs };
  }

  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    throw new Error(`Tool not implemented: ${call.name}`);
  }
}
