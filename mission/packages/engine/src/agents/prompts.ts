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
  parts.push("");
  parts.push("## features.json EXACT FORMAT");
  parts.push("You MUST output features.json in this exact JSON structure (no other fields, no markdown fences in the file):");
  parts.push("```");
  parts.push('{');
  parts.push('  "mission_id": "M001",');
  parts.push('  "features": [');
  parts.push('    {');
  parts.push('      "id": "F001",');
  parts.push('      "title": "Short title",');
  parts.push('      "description": "What to implement",');
  parts.push('      "order": 1,');
  parts.push('      "status": "pending",');
  parts.push('      "depends_on": [],');
  parts.push('      "assertion_ids": ["A1", "A2"]');
  parts.push('    }');
  parts.push('  ]');
  parts.push('}');
  parts.push("```");
  parts.push("Field names MUST be exactly: mission_id, id, title, description, order, status, depends_on, assertion_ids.");
  parts.push("Do NOT use: name, estimated_hours, or any other field names.");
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
    "",
    "## handoff report EXACT FORMAT",
    "You MUST output the handoff report in this exact JSON structure (no markdown fences in the file):",
    "```",
    "{",
    '  "feature_id": "F001",',
    '  "worker_id": "worker-1",',
    '  "timestamp": "2025-01-01T00:00:00.000Z",',
    '  "status": "completed",',
    '  "implemented": ["what was implemented"],',
    '  "not_implemented": [],',
    '  "commands_run": [{ "cmd": "npm test", "exit_code": 0 }],',
    '  "issues_discovered": [],',
    '  "procedures_followed": true,',
    '  "files_changed": ["src/file.ts"],',
    '  "lines_added": 10,',
    '  "lines_removed": 2',
    "}",
    "```",
    "Field types MUST be exactly:",
    "- implemented: array of strings (NOT boolean)",
    "- commands_run: array of objects with {cmd: string, exit_code: number} (NOT array of strings)",
    "- procedures_followed: boolean true/false (NOT array)",
    "- status: must be one of: completed, partial, failed",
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

export function buildSummaryPrompt(goal: string, context: {
  features: { id: string; title: string; status: string; description: string }[];
  handoffs: Record<string, any>;
  validations: Record<string, any>;
}): string {
  const parts: string[] = [
    "# Mission Summary Request\n",
    `**Original Goal**: ${goal}\n`,
    "## Feature Results",
  ];

  for (const f of context.features) {
    parts.push(`\n### ${f.id}: ${f.title} [${f.status}]`);
    parts.push(`Description: ${f.description}`);
    const h = context.handoffs[f.id];
    if (h) {
      if (h.implemented?.length) parts.push(`Implemented: ${h.implemented.join("; ")}`);
      if (h.files_changed?.length) parts.push(`Files: ${h.files_changed.join(", ")}`);
      if (h.issues_discovered?.length) parts.push(`Issues: ${h.issues_discovered.join("; ")}`);
    }
    const v = context.validations[f.id];
    if (v) {
      parts.push(`Verdict: ${v.verdict}`);
      if (v.overall_assessment) parts.push(`Assessment: ${v.overall_assessment}`);
    }
  }

  parts.push("\n## Your Task");
  parts.push("Write a concise mission summary in the SAME LANGUAGE as the original goal. Include:");
  parts.push("1. What was accomplished (key features delivered)");
  parts.push("2. How to use the result (e.g. how to open the file, run the app, access the endpoint)");
  parts.push("3. Any notable issues or limitations");
  parts.push("Keep it under 200 words. Write in a direct, helpful tone. Do NOT use markdown headers or bullet points — write plain paragraphs.");

  return parts.join("\n");
}
