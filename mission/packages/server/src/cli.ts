#!/usr/bin/env node
import { MissionEngine, getEventBus, listMissionSummaries, StateManager } from "@mission/engine";
import { buildApp } from "./app.js";

const ANSI = { R: "\x1b[0m", D: "\x1b[2m" };

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help") {
    console.log("Usage: mission <command> [options]");
    console.log("Commands: mission, serve, status");
    return;
  }

  const workdir = process.cwd();

  if (command === "status") {
    const sm = new StateManager(workdir);
    const meta = sm.loadMetadata();
    if (!meta) { console.log("No mission found."); return; }
    console.log(`Mission: ${meta.id}\nGoal: ${meta.goal}\nStatus: ${meta.status}`);
    return;
  }

  if (command === "serve") {
    const port = parseInt(args.find(a => a.startsWith("--port="))?.split("=")[1] ?? "9000");
    const app = await buildApp(workdir);
    await app.listen({ port, host: "0.0.0.0" });
    console.log(`Mission Control at http://localhost:${port}`);
    return;
  }

  if (command === "mission") {
    let goal = args[1];
    const yes = args.includes("--yes") || args.includes("-y");
    const port = parseInt(args.find(a => a.startsWith("--port="))?.split("=")[1] ?? "9000");

    if (!goal) {
      const { createInterface } = await import("readline");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      goal = await new Promise<string>(res => rl.question("  Goal> ", answer => { rl.close(); res(answer.trim()); }));
      if (!goal) return;
    }

    try {
      const dashboardApp = await buildApp(workdir);
      await dashboardApp.listen({ port, host: "0.0.0.0" });
      console.log(`  Dashboard: http://localhost:${port}`);
    } catch { console.log(`  Dashboard: port ${port} in use`); }

    const bus = getEventBus();
    bus.on("agent_stdout", (e: any) => {
      if (e.data.startsWith("[STATUS]")) {
        console.log(`  ${ANSI.D}${e.data.slice(9)}${ANSI.R}`);
      } else if (!e.data.startsWith("[SYSTEM PROMPT]") && !e.data.startsWith("[USER PROMPT]")) {
        console.log(`    ${ANSI.D}${e.data.slice(0, 140)}${ANSI.R}`);
      }
    });

    const engine = new MissionEngine(workdir);

    try {
      await engine.plan(goal);
    } catch (err: any) {
      console.error(`  Plan failed: ${err.message}`);
      return;
    }

    if (!yes) {
      const { createInterface } = await import("readline");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await new Promise<string>(res => rl.question("  Approve? [Y/n] ", a => { rl.close(); res(a.trim().toLowerCase()); }));
      if (answer === "n" || answer === "no") return;
    }

    engine.approve();
    await engine.execute();
    console.log("\n  Done.");
  }
}

main().catch(err => { console.error(err); process.exit(1); });
