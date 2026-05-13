export const ErrorCodes = {
    E_PORT_CONFLICT: "E001",
    E_APPROVAL_REQUIRED: "E002",
    E_PLAN_FAILED: "E003",
    E_EXECUTE_FAILED: "E004",
    E_CLI_NOT_FOUND: "E005",
    E_TIMEOUT: "E006",
    E_API_ERROR: "E007",
    E_NO_FEATURES: "E008",
    E_PERMISSION_DENIED: "E009",
    E_UNKNOWN: "E999",
};
const DESCRIPTIONS = {
    [ErrorCodes.E_PORT_CONFLICT]: "Port conflict — another process is using this port",
    [ErrorCodes.E_APPROVAL_REQUIRED]: "Mission not approved — auto-approve is off",
    [ErrorCodes.E_PLAN_FAILED]: "Planning phase failed — orchestrator could not complete",
    [ErrorCodes.E_EXECUTE_FAILED]: "Execution phase failed — worker/validator error",
    [ErrorCodes.E_CLI_NOT_FOUND]: "'claude' CLI not found — ensure Claude Code is installed",
    [ErrorCodes.E_TIMEOUT]: "Agent timed out — exceeded maximum allowed duration",
    [ErrorCodes.E_API_ERROR]: "REST API error — server communication failed",
    [ErrorCodes.E_NO_FEATURES]: "No features produced — orchestrator did not generate a plan",
    [ErrorCodes.E_PERMISSION_DENIED]: "Permission denied — check file/directory access",
    [ErrorCodes.E_UNKNOWN]: "Unknown error",
};
const SUGGESTIONS = {
    [ErrorCodes.E_PORT_CONFLICT]: [
        "Change port with --port <number>",
        "Kill the existing process: lsof -i :<port> | grep LISTEN",
        "Or connect to the existing server instead",
    ],
    [ErrorCodes.E_APPROVAL_REQUIRED]: [
        "Add --yes flag to auto-approve",
        "Or use interactive mode to approve manually",
    ],
    [ErrorCodes.E_PLAN_FAILED]: [
        "Check .mission/logs/orchestrator.jsonl for details",
        "Verify the goal description is clear and specific",
    ],
    [ErrorCodes.E_EXECUTE_FAILED]: [
        "Check .mission/logs/worker.jsonl and validator.jsonl",
        "Review .mission/validations/ for assertion failures",
    ],
    [ErrorCodes.E_TIMEOUT]: [
        "Increase timeout in .mission/config.json (timeout_multiplier)",
        "Reduce feature scope — each feature should be <= 2 hours",
    ],
    [ErrorCodes.E_NO_FEATURES]: [
        "Check .mission/logs/orchestrator.jsonl for orchestrator output",
        "The orchestrator may have failed to produce features.json",
        "Try a more specific goal description",
    ],
};
export class MissionError extends Error {
    code;
    detail;
    suggestions;
    constructor(code, message, detail = "", suggestions) {
        super(message);
        this.code = code;
        this.detail = detail;
        this.suggestions = suggestions ?? SUGGESTIONS[code] ?? [];
    }
    toDisplay() {
        const lines = [];
        const desc = DESCRIPTIONS[this.code] ?? this.message;
        lines.push(`Error ${this.code}: ${desc}`);
        if (this.detail) {
            for (const line of this.detail.split("\n"))
                lines.push(`  ${line}`);
        }
        if (this.suggestions.length > 0) {
            lines.push("  Suggestions:");
            for (const s of this.suggestions)
                lines.push(`    - ${s}`);
        }
        return lines.join("\n");
    }
    toJSON() {
        return JSON.stringify({
            error: { code: this.code, message: this.message, detail: this.detail, suggestions: this.suggestions },
        });
    }
    toEventData() {
        return `[ERROR] ${this.toJSON()}`;
    }
}
export function makeError(code, message, detail = "") {
    return new MissionError(code, message, detail);
}
//# sourceMappingURL=errors.js.map