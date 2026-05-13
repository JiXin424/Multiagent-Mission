import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { join } from "path";

const MEMORY_DIR = ".mission/memory";
const MAX_INDEX_LINES = 200;

export function saveMissionContext(
  workdir: string, missionId: string, goal: string,
  features: Array<{ id: string; title: string; description: string; status: string }>,
  handoffs: Record<string, any>,
  validations: Record<string, any>,
): void {
  const memDir = join(workdir, MEMORY_DIR);
  mkdirSync(memDir, { recursive: true });
  writeMissionDetail(memDir, missionId, goal, features, handoffs, validations);
  rebuildIndex(memDir);
}

function writeMissionDetail(
  memDir: string, missionId: string, goal: string,
  features: Array<{ id: string; title: string; description: string; status: string }>,
  handoffs: Record<string, any>, validations: Record<string, any>,
): void {
  const missionsDir = join(memDir, "missions");
  mkdirSync(missionsDir, { recursive: true });
  const now = new Date().toISOString().slice(0, 16) + " UTC";
  const lines: string[] = [`# ${missionId}: ${goal}`, `Date: ${now}`, ""];
  const allFiles: string[] = [];

  for (const f of features) {
    const fid = f.id;
    const handoff = handoffs[fid] ?? {};
    const validation = validations[fid] ?? {};
    const verdict = validation.verdict ?? "?";
    const passRate = validation.pass_rate;
    const rate = passRate != null ? ` (${Math.round(passRate * 100)}%)` : "";
    lines.push(`## ${fid}: ${f.title} — ${verdict}${rate}`);
    lines.push(`Status: ${f.status}`);
    const files = handoff.files_changed ?? handoff.implemented ?? [];
    if (files.length > 0) { allFiles.push(...files); lines.push("Files: " + files.slice(0, 10).join(", ")); }
    const issues = handoff.issues_discovered ?? [];
    if (issues.length > 0) { lines.push("Issues discovered:"); for (const issue of issues.slice(0, 5)) lines.push(`  - ${issue}`); }
    const suggestions = validation.fix_suggestions ?? [];
    if (suggestions.length > 0) { lines.push("Fix suggestions:"); for (const s of suggestions.slice(0, 5)) lines.push(`  - ${s}`); }
    lines.push("");
  }
  if (allFiles.length > 0) {
    const unique = [...new Set(allFiles.map(String))];
    lines.push(`## All files changed (${unique.length})`);
    for (const fp of unique) lines.push(`- ${fp}`);
  }
  writeFileSync(join(missionsDir, `${missionId}.md`), lines.join("\n"), "utf-8");
}

function rebuildIndex(memDir: string): void {
  const missionsDir = join(memDir, "missions");
  if (!existsSync(missionsDir)) return;
  const files = readdirSync(missionsDir).filter(f => f.endsWith(".md")).sort();
  if (files.length === 0) return;
  const lines: string[] = ["# Mission Memory Index", ""];
  const allIssues: string[] = [];

  for (const fileName of files) {
    const content = readFileSync(join(missionsDir, fileName), "utf-8");
    const firstLine = content.split("\n")[0];
    const rawTitle = firstLine.startsWith("#") ? firstLine.slice(2).trim() : fileName.replace(".md", "");
    const colonIdx = rawTitle.indexOf(": ");
    const mid = colonIdx >= 0 ? rawTitle.slice(0, colonIdx) : rawTitle;
    const goal = colonIdx >= 0 ? rawTitle.slice(colonIdx + 2) : rawTitle;
    let dateStr = "";
    for (const cl of content.split("\n")) { if (cl.startsWith("Date: ")) { dateStr = cl.slice(6, 16); break; } }
    const vr: Record<string, number> = {};
    let m: RegExpExecArray | null;
    const verdictRegex = /— (pass|fail|partial|blocked)/g;
    while ((m = verdictRegex.exec(content)) !== null) vr[m[1]] = (vr[m[1]] ?? 0) + 1;
    const total = Object.values(vr).reduce((a, b) => a + b, 0);
    const passed = vr["pass"] ?? 0;
    const summary = total > 0 ? `${passed}/${total} passed` : "no features";
    const datePrefix = dateStr ? `${dateStr} ` : "";
    lines.push(`- [${datePrefix}${mid}](missions/${fileName}): "${goal.slice(0, 60)}" (${summary})`);
    const issueRegex = /^\s+- (.+)$/gm;
    let im: RegExpExecArray | null;
    while ((im = issueRegex.exec(content)) !== null) { if (im[1].trim().length > 10) allIssues.push(im[1].trim()); }
  }
  if (allIssues.length > 0) {
    lines.push("", "## Notable Issues");
    for (const issue of allIssues.slice(-10)) lines.push(`- ${issue.slice(0, 120)}`);
  }
  if (lines.length > MAX_INDEX_LINES) {
    const header = lines.slice(0, 2);
    const entries = lines.slice(2);
    lines.splice(0, lines.length, ...header, ...entries.slice(-(MAX_INDEX_LINES - 3)), "... (older entries trimmed)");
  }
  writeFileSync(join(memDir, "MEMORY.md"), lines.join("\n"), "utf-8");
}

export function loadMemoryIndex(workdir: string): string | null {
  try {
    const content = readFileSync(join(workdir, MEMORY_DIR, "MEMORY.md"), "utf-8");
    return content.trim() || null;
  } catch { return null; }
}

export function listMissionSummaries(workdir: string): Array<{
  mission_id: string; goal: string; date: string;
  total: number; passed: number; summary: string;
}> {
  const missionsDir = join(workdir, MEMORY_DIR, "missions");
  if (!existsSync(missionsDir)) return [];
  const summaries: Array<any> = [];
  for (const fileName of readdirSync(missionsDir).filter(f => f.endsWith(".md")).sort()) {
    const content = readFileSync(join(missionsDir, fileName), "utf-8");
    const firstLine = content.split("\n")[0];
    const rawTitle = firstLine.startsWith("#") ? firstLine.slice(2).trim() : fileName.replace(".md", "");
    const colonIdx = rawTitle.indexOf(": ");
    const mid = colonIdx >= 0 ? rawTitle.slice(0, colonIdx) : rawTitle;
    const goal = colonIdx >= 0 ? rawTitle.slice(colonIdx + 2) : rawTitle;
    let dateStr = "";
    for (const cl of content.split("\n")) { if (cl.startsWith("Date: ")) { dateStr = cl.slice(6); break; } }
    const vr: Record<string, number> = {};
    const verdictRegex = /— (pass|fail|partial|blocked)/g;
    let m: RegExpExecArray | null;
    while ((m = verdictRegex.exec(content)) !== null) vr[m[1]] = (vr[m[1]] ?? 0) + 1;
    const total = Object.values(vr).reduce((a, b) => a + b, 0);
    const passed = vr["pass"] ?? 0;
    summaries.push({ mission_id: mid, goal, date: dateStr, total, passed, summary: total > 0 ? `${passed}/${total} passed` : "no features" });
  }
  return summaries;
}
