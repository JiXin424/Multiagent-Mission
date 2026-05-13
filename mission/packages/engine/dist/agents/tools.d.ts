export interface BashResult {
    stdout: string;
    stderr: string;
    exitCode: number;
}
export declare class BashTool {
    private workdir;
    private opts;
    constructor(workdir: string, opts?: {
        timeoutMs?: number;
    });
    execute(input: {
        command: string;
    }): Promise<BashResult>;
}
export declare class ReadTool {
    private workdir;
    constructor(workdir: string);
    execute(input: {
        file_path: string;
    }): Promise<string>;
}
export declare class WriteTool {
    private workdir;
    constructor(workdir: string);
    execute(input: {
        file_path: string;
        content: string;
    }): Promise<string>;
}
export declare class EditTool {
    private workdir;
    constructor(workdir: string);
    execute(input: {
        file_path: string;
        old_string: string;
        new_string: string;
        replace_all?: boolean;
    }): Promise<string>;
}
