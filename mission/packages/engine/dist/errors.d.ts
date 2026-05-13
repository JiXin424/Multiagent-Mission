export declare const ErrorCodes: {
    readonly E_PORT_CONFLICT: "E001";
    readonly E_APPROVAL_REQUIRED: "E002";
    readonly E_PLAN_FAILED: "E003";
    readonly E_EXECUTE_FAILED: "E004";
    readonly E_CLI_NOT_FOUND: "E005";
    readonly E_TIMEOUT: "E006";
    readonly E_API_ERROR: "E007";
    readonly E_NO_FEATURES: "E008";
    readonly E_PERMISSION_DENIED: "E009";
    readonly E_UNKNOWN: "E999";
};
export declare class MissionError extends Error {
    readonly code: string;
    readonly detail: string;
    readonly suggestions: string[];
    constructor(code: string, message: string, detail?: string, suggestions?: string[]);
    toDisplay(): string;
    toJSON(): string;
    toEventData(): string;
}
export declare function makeError(code: string, message: string, detail?: string): MissionError;
