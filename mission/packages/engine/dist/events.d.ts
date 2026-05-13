import { EventEmitter } from "events";
import type { AgentEvent } from "@mission/shared";
export declare class EventBus extends EventEmitter {
    private history;
    private readonly maxHistory;
    constructor(maxHistory?: number);
    emit(event: string, data: AgentEvent): boolean;
    getHistory(limit?: number): AgentEvent[];
    clear(): void;
}
export declare function getEventBus(): EventBus;
export declare function resetEventBus(): void;
