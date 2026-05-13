import { Agent, type ToolResultInfo } from "./base.js";
import { ReadTool, WriteTool, EditTool, BashTool } from "./tools.js";
import { buildWorkerPrompt } from "./prompts.js";
import { loadPromptTemplate } from "../prompts.js";
import type { MissionConfig } from "@mission/shared";
import Anthropic from "@anthropic-ai/sdk";

const TOOLS: Anthropic.Tool[] = [
  { name: "Read", description: "Read file content", input_schema: { type: "object", properties: { file_path: { type: "string" } }, required: ["file_path"] } },
  { name: "Write", description: "Write content to a file", input_schema: { type: "object", properties: { file_path: { type: "string" }, content: { type: "string" } }, required: ["file_path", "content"] } },
  { name: "Edit", description: "Edit file with string replacement", input_schema: { type: "object", properties: { file_path: { type: "string" }, old_string: { type: "string" }, new_string: { type: "string" }, replace_all: { type: "boolean" } }, required: ["file_path", "old_string", "new_string"] } },
  { name: "Bash", description: "Execute a bash command", input_schema: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } },
];

export class WorkerAgent extends Agent {
  constructor(workdir: string, feature: { id: string; title: string; description: string }, config: MissionConfig, promptDir = "prompts") {
    super({
      model: config.role_models.worker ?? config.model,
      systemPrompt: loadPromptTemplate(workdir, "worker", promptDir),
      tools: TOOLS, maxTurns: 80, maxTokens: 16000,
    });
  }

  static buildPrompt(feature: { id: string; title: string; description: string }, workdir: string): string {
    return buildWorkerPrompt(feature, workdir);
  }

  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    return { id: call.id, output: `Tool execution handled by base class override` };
  }
}
