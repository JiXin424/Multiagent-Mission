import { readFileSync } from "fs";
import { join } from "path";
import { MissionConfigSchema, type MissionConfig } from "@mission/shared";

const CONFIG_PATH = ".mission/config.json";

export function loadConfig(workdir: string): MissionConfig {
  const fullPath = join(workdir, CONFIG_PATH);
  try {
    const raw = readFileSync(fullPath, "utf-8");
    const parsed = JSON.parse(raw);
    return MissionConfigSchema.parse(parsed);
  } catch (err: any) {
    if (err.code === "ENOENT") return MissionConfigSchema.parse({});
    if (err instanceof SyntaxError) throw new Error(`Invalid config JSON in ${fullPath}: ${err.message}`);
    throw err;
  }
}
