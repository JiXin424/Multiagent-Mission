import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
const FALLBACKS = {
    orchestrator: "You are a Mission Orchestrator. Plan the mission and generate a validation contract.",
    worker: "You are a Worker Agent. Implement the assigned feature.",
    validator: "You are a Validator Agent. Adversarially verify the implementation.",
};
export function loadPromptTemplate(workdir, role, promptDir) {
    const localPath = join(workdir, promptDir, `${role}.md`);
    if (existsSync(localPath))
        return readFileSync(localPath, "utf-8");
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "..", promptDir, `${role}.md`);
    if (existsSync(pkgPath))
        return readFileSync(pkgPath, "utf-8");
    return FALLBACKS[role] ?? `You are a ${role} agent.`;
}
//# sourceMappingURL=prompts.js.map