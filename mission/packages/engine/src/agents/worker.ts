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
  private readTool: ReadTool;
  private writeTool: WriteTool;
  private editTool: EditTool;
  private bashTool: BashTool;

  constructor(workdir: string, feature: { id: string; title: string; description: string }, config: MissionConfig, promptDir = "prompts") {
    super({
      model: config.role_models.worker ?? config.model,
      systemPrompt: loadPromptTemplate(workdir, "worker", promptDir),
      tools: TOOLS, maxTurns: 80, maxTokens: 16000,
      apiKey: config.api_key, baseURL: config.base_url,
    });
    this.readTool = new ReadTool(workdir);
    this.writeTool = new WriteTool(workdir);
    this.editTool = new EditTool(workdir);
    this.bashTool = new BashTool(workdir);
  }

  static buildPrompt(feature: { id: string; title: string; description: string }, workdir: string): string {
    return buildWorkerPrompt(feature, workdir);
  }

  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    const input = call.input as any;
    try {
      switch (call.name) {
        case "Read": return { id: call.id, output: await this.readTool.execute(input) };
        case "Write": return { id: call.id, output: await this.writeTool.execute(input) };
        case "Edit": return { id: call.id, output: await this.editTool.execute(input) };
        case "Bash": {
          const r = await this.bashTool.execute(input);
          return { id: call.id, output: `[exit ${r.exitCode}]\n${r.stdout}${r.stderr}` };
        }
        default: return { id: call.id, output: `Unknown tool: ${call.name}` };
      }
    } catch (err: any) { return { id: call.id, output: `Error: ${err.message}` }; }
  }
}
