import { join } from "path";

export function buildOrchestratorPrompt(goal: string, workdir: string, memory?: string): string {
  const missionDir = join(workdir, ".mission");
  const parts = ["# Mission Planning Request\n", `**Goal**: ${goal}\n`];
  if (memory) {
    parts.push("## Memory (past mission context)");
    parts.push(memory);
    parts.push(`Read \`.mission/memory/missions/\` files for detailed history.\n`);
  }
  parts.push("## Your Task");
  parts.push("IMPORTANT: Do NOT ask questions. Proceed directly with planning.");
  parts.push(`1. Write \`requirements.md\` to \`${join(missionDir, "requirements.md")}\`.`);
  parts.push(`2. Write \`features.json\` to \`${join(missionDir, "features.json")}\`.`);
  parts.push(`3. Write \`validation_contract.md\` to \`${join(missionDir, "validation_contract.md")}\` with >= 5 assertions per feature.`);
  parts.push("4. Each Feature should be scoped to <= 2 hours of work.");
  parts.push("IMPORTANT: Use these exact absolute paths.");
  return parts.join("\n");
}

export function buildWorkerPrompt(feature: { id: string; title: string; description: string }, workdir: string): string {
  const handoffPath = join(workdir, ".mission", "handoffs", `${feature.id}_handoff.json`);
  return [
    "# Task Assignment\n",
    `**Feature ID**: ${feature.id}`,
    `**Title**: ${feature.title}`,
    `**Description**: ${feature.description}\n`,
    "## Instructions",
    "1. Read the Feature description above.",
    "2. Implement the feature. Write tests.",
    "3. Run lint, typecheck, and tests to verify.",
    `4. Write a handoff report to \`${handoffPath}\`.`,
    "   JSON fields: feature_id, worker_id, timestamp, status, implemented, commands_run, issues_discovered, procedures_followed, files_changed.",
  ].join("\n");
}

export function buildValidatorPrompt(feature: { id: string; title: string; description: string }, workdir: string): string {
  const validationPath = join(workdir, ".mission", "validations", `${feature.id}_validation.json`);
  return [
    "# Validation Assignment\n",
    `**Feature ID**: ${feature.id}`,
    `**Title**: ${feature.title}\n`,
    "## Instructions",
    "1. Check the implementation against the validation contract.",
    "2. Run the FULL test suite.",
    `3. Write a validation report to \`${validationPath}\`.`,
    "   JSON fields: feature_id, validator_id, timestamp, verdict (pass/fail/partial), assertion_results, pass_rate, code_review_issues, fix_suggestions, overall_assessment.",
  ].join("\n");
}
