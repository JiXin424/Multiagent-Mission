from pathlib import Path

from engine.state_manager import StateManager

_state_managers: dict[str, StateManager] = {}


def get_state_manager(workdir: Path) -> StateManager:
    key = str(workdir)
    if key not in _state_managers:
        _state_managers[key] = StateManager(workdir)
    return _state_managers[key]
