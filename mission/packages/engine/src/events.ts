import { EventEmitter } from "events";
import type { AgentEvent } from "@mission/shared";

export class EventBus extends EventEmitter {
  private history: AgentEvent[] = [];
  private readonly maxHistory: number;

  constructor(maxHistory = 2000) {
    super();
    this.maxHistory = maxHistory;
  }

  emit(event: string, data: AgentEvent): boolean {
    this.history.push(data);
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }
    return super.emit(event, data);
  }

  getHistory(limit = 200): AgentEvent[] {
    return this.history.slice(-limit);
  }

  clear(): void {
    this.history = [];
    this.removeAllListeners();
  }
}

let _instance: EventBus | null = null;
export function getEventBus(): EventBus {
  if (!_instance) _instance = new EventBus();
  return _instance;
}
export function resetEventBus(): void {
  if (_instance) _instance.clear();
  _instance = null;
}
