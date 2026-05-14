#!/usr/bin/env node
import { createInterface } from "readline";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { homedir } from "os";
import { MissionEngine, getEventBus, listMissionSummaries, StateManager } from "@mission/engine";
import { buildApp } from "./app.js";

const C = {
  R: "\x1b[0m", B: "\x1b[1m", D: "\x1b[2m",
  BLUE: "\x1b[94m", GREEN: "\x1b[92m", RED: "\x1b[91m", CYAN: "\x1b[96m",
  YELLOW: "\x1b[93m", PURPLE: "\x1b[95m", GRAY: "\x1b[90m",
};

const ROLE_COLOR: Record<string, string> = {
  orchestrator: C.BLUE,
  worker: C.GREEN,
  validator: C.PURPLE,
  system: C.GRAY,
};

let rl: any = null;

// Write a line above the prompt, then re-display prompt at bottom
function log(text: string) {
  if (!rl) { process.stdout.write(text + "\n"); return; }
  process.stdout.write("\r\x1b[2K");   // clear prompt line
  process.stdout.write(text + "\n");    // write output
  rl.prompt(true);                      // redraw prompt at bottom
}

function printBanner() {
  process.stdout.write(`\n  ${C.B}${C.CYAN}◆ Mission${C.R} ${C.D}v0.1${C.R}  ${C.D}Multi-Agent Orchestration${C.R}\n\n`);
}

function printHelp() {
  log(`  ${C.B}Commands:${C.R}  <goal> | status | history | serve | help | exit`);
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + "...";
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

async function printSummary(engine: MissionEngine) {
  const features = engine.state.loadFeatures();
  const meta = engine.state.loadMetadata();
  if (!features || !meta) return;

  // Collect handoffs, validations
  const handoffs: Record<string, any> = {};
  const validations: Record<string, any> = {};
  for (const f of features.features) {
    const h = engine.state.loadHandoff(f.id);
    if (h) handoffs[f.id] = h;
    const v = engine.state.loadValidation(f.id);
    if (v) validations[f.id] = v;
  }

  // Budget data
  const budget = engine.budget.getSummary();
  const byRole: Record<string, number> = {};
  for (const e of budget.entries) {
    byRole[e.role] = (byRole[e.role] ?? 0) + e.duration_seconds;
  }

  log(`\n  ${C.B}── Summary ──────────────────────────${C.R}`);

  // LLM-generated natural language summary (streamed)
  process.stdout.write("  ");
  await engine.summarize((token) => process.stdout.write(token));
  process.stdout.write("\n");

  // Key operations
  for (const f of features.features) {
    const h = handoffs[f.id];
    if (h?.implemented?.length) {
      log(`  ${C.CYAN}${f.id}${C.R} ${h.implemented[0]}`);
      for (let i = 1; i < Math.min(h.implemented.length, 4); i++) {
        log(`    ${C.D}${h.implemented[i]}${C.R}`);
      }
      if (h.implemented.length > 4) {
        log(`    ${C.D}... +${h.implemented.length - 4} more${C.R}`);
      }
    }
  }

  // File changes
  const allFiles: { path: string; added: number; removed: number }[] = [];
  for (const f of features.features) {
    const h = handoffs[f.id];
    if (!h) continue;
    const changed = h.files_changed ?? h.files_modified ?? [];
    for (const p of changed) {
      const existing = allFiles.find(x => x.path === p);
      if (existing) {
        existing.added += h.lines_added ?? 0;
        existing.removed += h.lines_removed ?? 0;
      } else {
        allFiles.push({ path: p, added: h.lines_added ?? 0, removed: h.lines_removed ?? 0 });
      }
    }
  }
  if (allFiles.length > 0) {
    log(`\n  ${C.B}Files changed:${C.R}`);
    for (const f of allFiles) {
      const info = [];
      if (f.added) info.push(`+${f.added}`);
      if (f.removed) info.push(`-${f.removed}`);
      const suffix = info.length ? ` ${C.GREEN}${info.join(" ")}${C.R}` : "";
      log(`    ${f.path}${suffix}`);
    }
  }

  // Validation results
  const completedFeatures = features.features.filter(f => f.status === "completed");
  if (completedFeatures.length > 0) {
    let totalAssertions = 0;
    let passedAssertions = 0;
    let totalTests = 0;
    let passedTests = 0;
    let codeIssues = 0;
    for (const f of completedFeatures) {
      const v = validations[f.id];
      if (!v) continue;
      if (Array.isArray(v.assertion_results)) {
        totalAssertions += v.assertion_results.length;
        passedAssertions += v.assertion_results.filter((a: any) => a.status === "pass").length;
      } else if (typeof v.assertion_results === "object") {
        const results = Object.values(v.assertion_results as Record<string, any>);
        totalAssertions += results.length;
        passedAssertions += results.filter((a: any) => a.status === "pass").length;
      }
      if (v.test_results) {
        const tr = v.test_results;
        totalTests += tr.tests_total ?? tr.tests_passed ?? 0;
        passedTests += tr.tests_passed ?? 0;
      } else if (v.test_suite_results) {
        const tr = v.test_suite_results;
        totalTests += tr.tests_total ?? 0;
        passedTests += tr.tests_passed ?? 0;
      }
      if (Array.isArray(v.code_review_issues)) {
        codeIssues += v.code_review_issues.length;
      }
    }
    const parts: string[] = [];
    if (totalAssertions > 0) parts.push(`${C.GREEN}${passedAssertions}${C.R}/${totalAssertions} assertions passed`);
    if (totalTests > 0) parts.push(`${C.GREEN}${passedTests}${C.R}/${totalTests} tests passed`);
    if (codeIssues > 0) parts.push(`${C.YELLOW}${codeIssues}${C.R} code review issues`);
    if (parts.length > 0) {
      log(`\n  ${C.B}Validation:${C.R} ${parts.join(", ")}`);
    }
  }

  // Time & token statistics
  const total = budget.total_seconds;
  const parts: string[] = [];
  if (byRole.orchestrator) parts.push(`orchestrator ${formatDuration(byRole.orchestrator)}`);
  if (byRole.worker) parts.push(`worker ${formatDuration(byRole.worker)}`);
  if (byRole.validator) parts.push(`validator ${formatDuration(byRole.validator)}`);
  log(`\n  ${C.B}Duration:${C.R} ${formatDuration(total)} total (${parts.join(", ")})`);

  const totalTokens = (budget.total_input_tokens ?? 0) + (budget.total_output_tokens ?? 0);
  if (totalTokens > 0) {
    const inTok = budget.total_input_tokens ?? 0;
    const outTok = budget.total_output_tokens ?? 0;
    const byRoleTokens: Record<string, { input: number; output: number }> = {};
    for (const e of budget.entries) {
      if (!byRoleTokens[e.role]) byRoleTokens[e.role] = { input: 0, output: 0 };
      byRoleTokens[e.role].input += e.input_tokens ?? 0;
      byRoleTokens[e.role].output += e.output_tokens ?? 0;
    }
    const tokParts: string[] = [];
    for (const [role, t] of Object.entries(byRoleTokens)) {
      tokParts.push(`${role} ${((t.input + t.output) / 1000).toFixed(1)}k`);
    }
    log(`  ${C.B}Tokens:${C.R}  ${(totalTokens / 1000).toFixed(1)}k total (in ${(inTok / 1000).toFixed(1)}k / out ${(outTok / 1000).toFixed(1)}k) — ${tokParts.join(", ")}`);
  }
}

function pipeBusToCli() {
  const bus = getEventBus();
  bus.on("agent_stdout", (e: any) => {
    const data = e.data ?? "";
    const role = e.role ?? "system";
    const rc = ROLE_COLOR[role] ?? C.GRAY;
    const tag = role.toUpperCase().slice(0, 4).padEnd(4);

    if (data.startsWith("[STATUS]")) {
      log(`  ${C.D}${data.slice(9)}${C.R}`);
    } else if (data.startsWith("[tool]")) {
      const detail = truncate(data.slice(6).trim(), 60);
      log(`    ${rc}${tag}${C.R} ${C.D}${detail}${C.R}`);
    }
  });
}

function ask(question: string): Promise<string> {
  return new Promise<string>(res => {
    rl.question(question, (a: string) => res(a.trim()));
  });
}

async function runMission(workdir: string, goal: string, opts: { autoApprove?: boolean } = {}) {
  try {
    const app = await buildApp(workdir);
    await app.listen({ port: 9000, host: "0.0.0.0" });
    log(`  ${C.D}Dashboard: http://localhost:9000${C.R}`);
  } catch {}

  const engine = new MissionEngine(workdir);

  log(`\n  ${C.BLUE}Planning...${C.R}`);
  try {
    await engine.plan(goal);
  } catch (err: any) {
    log(`  ${C.RED}Plan failed: ${err.message}${C.R}\n`);
    return;
  }

  const fl = engine.state.loadFeatures();
  if (!fl) { log(`  ${C.RED}No features generated.${C.R}\n`); return; }

  log(`\n  ${C.B}Plan — ${fl.features.length} features:${C.R}`);
  for (const f of fl.features) log(`    ${C.CYAN}${f.id}${C.R} ${f.title}`);
  log("");

  if (!opts.autoApprove) {
    const ans = await ask(`  ${C.B}Approve? [Y/n]${C.R} `);
    if (ans && ans !== "y" && ans !== "yes") { log(`  ${C.D}Cancelled.${C.R}\n`); return; }
  }
  engine.approve();

  log(`  ${C.GREEN}Executing...${C.R}`);
  await engine.execute();

  const features = engine.state.loadFeatures();
  const meta = engine.state.loadMetadata();
  if (features && meta) {
    const passed = features.features.filter(f => f.status === "completed").length;
    const failed = features.features.filter(f => f.status === "failed" || f.status === "blocked").length;
    const other = features.features.length - passed - failed;

    log(`\n  ${C.B}── Result ──────────────────────────${C.R}`);
    for (const f of features.features) {
      const icon = f.status === "completed" ? `${C.GREEN}✓${C.R}`
        : (f.status === "failed" || f.status === "blocked") ? `${C.RED}✗${C.R}`
        : `${C.YELLOW}~${C.R}`;
      log(`  ${icon} ${C.CYAN}${f.id}${C.R} ${f.title} ${C.D}[${f.status}]${C.R}`);
    }

    log("");
    log(`  ${C.B}Mission ${C.CYAN}${meta.id}${C.R} — ${meta.goal}`);
    log(`  ${C.GREEN}${passed} passed${C.R}${failed ? `, ${C.RED}${failed} failed${C.R}` : ""}${other ? `, ${C.YELLOW}${other} pending${C.R}` : ""} out of ${features.features.length} features`);

    if (passed === features.features.length) {
      log(`  ${C.GREEN}All features completed successfully.${C.R}`);
    } else if (failed > 0) {
      log(`  ${C.RED}Some features failed — check validations/ for details.${C.R}`);
    }

    log(`  ${C.D}Workdir: ${workdir}${C.R}`);

    await printSummary(engine);
    log("");
  }
}

async function main() {
  const args = process.argv.slice(2);

  // Resolve workdir: find nearest .mission/config.json going up
  let workdir = process.cwd();
  for (let dir = workdir; dir !== "/"; dir = dirname(dir)) {
    if (existsSync(join(dir, ".mission", "config.json"))) { workdir = dir; break; }
  }

  // If no local config, check MISSION_HOME env or ~/.mission/
  if (!existsSync(join(workdir, ".mission", "config.json"))) {
    const home = process.env.MISSION_HOME || join(homedir(), ".mission");
    if (existsSync(join(home, "config.json"))) {
      // Symlink or copy global config into cwd's .mission/
      mkdirSync(join(workdir, ".mission"), { recursive: true });
      const src = join(home, "config.json");
      const dst = join(workdir, ".mission", "config.json");
      writeFileSync(dst, readFileSync(src, "utf-8"), "utf-8");
    }
  }

  // Non-interactive commands
  if (args[0] === "serve") {
    const port = parseInt(args.find(a => a.startsWith("--port="))?.split("=")[1] ?? "9000");
    const app = await buildApp(workdir);
    await app.listen({ port, host: "0.0.0.0" });
    process.stdout.write(`Mission Control at http://localhost:${port}\n`);
    return;
  }
  if (args[0] === "status") {
    const sm = new StateManager(workdir);
    const meta = sm.loadMetadata();
    if (!meta) { process.stdout.write("No mission found.\n"); return; }
    process.stdout.write(`${meta.id}: ${meta.status} — ${meta.goal}\n`);
    return;
  }

  // Interactive mode
  rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt(`  ${C.CYAN}❯${C.R} `);
  printBanner();
  pipeBusToCli();

  // If goal passed as arg, run it then enter REPL
  if (args.length > 0 && args[0] !== "help") {
    await runMission(workdir, args.join(" "), { autoApprove: true });
  } else {
    printHelp();
  }

  // REPL loop
  while (true) {
    const input = await ask(`  ${C.CYAN}❯${C.R} `);
    if (!input) continue;
    if (["exit", "quit", "q"].includes(input)) { log(`  ${C.D}Bye!${C.R}\n`); rl.close(); break; }
    if (input === "help") { printHelp(); continue; }
    if (input === "status") {
      const sm = new StateManager(workdir);
      const meta = sm.loadMetadata();
      log(meta ? `  ${C.CYAN}${meta.id}${C.R} ${meta.status} — ${meta.goal}` : `  ${C.D}No active mission.${C.R}`);
      continue;
    }
    if (input === "history") {
      const summaries = listMissionSummaries(workdir);
      if (!summaries.length) { log(`  ${C.D}No history.${C.R}`); continue; }
      for (const s of summaries) log(`  ${C.CYAN}${s.mission_id}${C.R} ${s.goal} ${C.D}(${s.summary})${C.R}`);
      continue;
    }
    if (input === "serve") {
      try { const app = await buildApp(workdir); await app.listen({ port: 9000, host: "0.0.0.0" }); log(`  Dashboard: http://localhost:9000`); }
      catch { log(`  ${C.D}Dashboard already running.${C.R}`); }
      continue;
    }

    await runMission(workdir, input, { autoApprove: true });
  }
}

main().catch(err => { console.error(err); process.exit(1); });
