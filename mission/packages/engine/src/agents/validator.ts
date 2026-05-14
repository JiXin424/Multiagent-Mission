import { Agent, type ToolResultInfo } from "./base.js";
import { ReadTool, BashTool } from "./tools.js";
import { buildValidatorPrompt } from "./prompts.js";
import { loadPromptTemplate } from "../prompts.js";
import type { MissionConfig } from "@mission/shared";
import Anthropic from "@anthropic-ai/sdk";

const TOOLS: Anthropic.Tool[] = [
  { name: "Read", description: "Read file content", input_schema: { type: "object", properties: { file_path: { type: "string" } }, required: ["file_path"] } },
  { name: "Bash", description: "Execute a bash command", input_schema: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } },
];

export class ValidatorAgent extends Agent {
  private readTool: ReadTool;
  private bashTool: BashTool;

  constructor(workdir: string, feature: { id: string; title: string; description: string }, config: MissionConfig, promptDir = "prompts") {
    super({
      model: config.role_models.validator ?? config.model,
      systemPrompt: loadPromptTemplate(workdir, "validator", promptDir),
      tools: TOOLS, maxTurns: 40, maxTokens: 16000,
      apiKey: config.api_key, baseURL: config.base_url,
    });
    this.readTool = new ReadTool(workdir);
    this.bashTool = new BashTool(workdir);
  }

  static buildPrompt(feature: { id: string; title: string; description: string }, workdir: string): string {
    return buildValidatorPrompt(feature, workdir);
  }

  protected async executeTool(call: Anthropic.ToolUseBlock): Promise<ToolResultInfo> {
    const input = call.input as any;
    try {
      switch (call.name) {
        case "Read": return { id: call.id, output: await this.readTool.execute(input) };
        case "Bash": {
          const r = await this.bashTool.execute(input);
          return { id: call.id, output: `[exit ${r.exitCode}]\n${r.stdout}${r.stderr}` };
        }
        default: return { id: call.id, output: `Unknown tool: ${call.name}` };
      }
    } catch (err: any) { return { id: call.id, output: `Error: ${err.message}` }; }
  }
}
