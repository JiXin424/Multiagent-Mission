import { Agent, type ToolResultInfo } from "./base.js";
import { ReadTool, WriteTool } from "./tools.js";
import { buildOrchestratorPrompt } from "./prompts.js";
import { loadPromptTemplate } from "../prompts.js";
import { loadMemoryIndex } from "../memory/index.js";
import type { MissionConfig } from "@mission/shared";
import Anthropic from "@anthropic-ai/sdk";

const TOOLS: Anthropic.Tool[] = [
  { name: "Write", description: "Write content to a file", input_schema: { type: "object", properties: { file_path: { type: "string" }, content: { type: "string" } }, required: ["file_path", "content"] } },
  { name: "Read", description: "Read file content", input_schema: { type: "object", properties: { file_path: { type: "string" } }, required: ["file_path"] } },
];

export class OrchestratorAgent extends Agent {
  private writeTool: WriteTool;
  private readTool: ReadTool;

  constructor(workdir: string, config: MissionConfig, promptDir = "prompts") {
    super({
      model: config.role_models.orchestrator ?? config.model,
      systemPrompt: loadPromptTemplate(workdir, "orchestrator", promptDir),
      tools: TOOLS, maxTurns: 30, maxTokens: 16000,
      apiKey: config.api_key, baseURL: config.base_url,
    });
    this.writeTool = new WriteTool(workdir);
    this.readTool = new ReadTool(workdir);
  }

  static buildPrompt(goal: string, workdir: string): string {
    return buildOrchestratorPrompt(goal, workdir, loadMemoryIndex(workdir) ?? undefined);
  }

  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    const input = call.input as any;
    try {
      if (call.name === "Write") return { id: call.id, output: await this.writeTool.execute(input) };
      if (call.name === "Read") return { id: call.id, output: await this.readTool.execute(input) };
      return { id: call.id, output: `Unknown tool: ${call.name}` };
    } catch (err: any) { return { id: call.id, output: `Error: ${err.message}` }; }
  }
}
