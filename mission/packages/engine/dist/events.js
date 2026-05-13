import { EventEmitter } from "events";
export class EventBus extends EventEmitter {
    history = [];
    maxHistory;
    constructor(maxHistory = 2000) {
        super();
        this.maxHistory = maxHistory;
    }
    emit(event, data) {
        this.history.push(data);
        if (this.history.length > this.maxHistory) {
            this.history = this.history.slice(-this.maxHistory);
        }
        return super.emit(event, data);
    }
    getHistory(limit = 200) {
        return this.history.slice(-limit);
    }
    clear() {
        this.history = [];
        this.removeAllListeners();
    }
}
let _instance = null;
export function getEventBus() {
    if (!_instance)
        _instance = new EventBus();
    return _instance;
}
export function resetEventBus() {
    if (_instance)
        _instance.clear();
    _instance = null;
}
//# sourceMappingURL=events.js.map