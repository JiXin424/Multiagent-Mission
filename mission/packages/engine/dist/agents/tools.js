import { execFile } from "child_process";
import { readFileSync, writeFileSync } from "fs";
import { resolve, isAbsolute } from "path";
const DENIED_PATTERNS = [/rm\s+-rf\s+\//, /sudo\s+/, /curl\s+.*\|\s*sh/, /wget\s+.*\|\s*sh/];
export class BashTool {
    workdir;
    opts;
    constructor(workdir, opts = {}) {
        this.workdir = workdir;
        this.opts = opts;
    }
    async execute(input) {
        const cmd = input.command.trim();
        for (const pattern of DENIED_PATTERNS) {
            if (pattern.test(cmd))
                throw new Error(`Command denied: ${cmd}`);
        }
        const timeoutMs = this.opts.timeoutMs ?? 120_000;
        return new Promise((resolve, reject) => {
            execFile("bash", ["-c", cmd], {
                cwd: this.workdir, timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024,
            }, (err, stdout, stderr) => {
                if (err && err.killed) {
                    reject(new Error(`Timed out after ${timeoutMs}ms: ${cmd}`));
                    return;
                }
                resolve({ stdout: stdout ?? "", stderr: stderr ?? "", exitCode: err ? 1 : 0 });
            });
        });
    }
}
function validatePath(filePath, workdir) {
    const resolved = isAbsolute(filePath) ? filePath : resolve(workdir, filePath);
    if (!resolved.startsWith(resolve(workdir)))
        throw new Error(`Path outside workdir: ${filePath}`);
    return resolved;
}
export class ReadTool {
    workdir;
    constructor(workdir) {
        this.workdir = workdir;
    }
    async execute(input) {
        return readFileSync(validatePath(input.file_path, this.workdir), "utf-8");
    }
}
export class WriteTool {
    workdir;
    constructor(workdir) {
        this.workdir = workdir;
    }
    async execute(input) {
        const resolved = validatePath(input.file_path, this.workdir);
        writeFileSync(resolved, input.content, "utf-8");
        return `Wrote ${input.content.length} chars to ${input.file_path}`;
    }
}
export class EditTool {
    workdir;
    constructor(workdir) {
        this.workdir = workdir;
    }
    async execute(input) {
        const resolved = validatePath(input.file_path, this.workdir);
        const content = readFileSync(resolved, "utf-8");
        if (input.replace_all) {
            writeFileSync(resolved, content.split(input.old_string).join(input.new_string), "utf-8");
            return `Replaced all occurrences in ${input.file_path}`;
        }
        const idx = content.indexOf(input.old_string);
        if (idx === -1)
            throw new Error(`old_string not found in ${input.file_path}`);
        if (content.indexOf(input.old_string, idx + 1) !== -1)
            throw new Error(`Multiple matches. Use replace_all.`);
        writeFileSync(resolved, content.slice(0, idx) + input.new_string + content.slice(idx + input.old_string.length), "utf-8");
        return `Edited ${input.file_path}`;
    }
}
//# sourceMappingURL=tools.js.map