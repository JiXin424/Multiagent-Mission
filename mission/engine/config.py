from __future__ import annotations

import json
from pathlib import Path

from pydantic import ValidationError

from engine.models import MissionConfig

CONFIG_REL_PATH = ".mission/config.json"


def load_config(workdir: Path) -> MissionConfig:
    config_path = Path(workdir) / CONFIG_REL_PATH
    if not config_path.exists():
        return MissionConfig()
    try:
        raw = json.loads(config_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid config JSON in {config_path}: {e}") from e
    try:
        return MissionConfig.model_validate(raw)
    except ValidationError as e:
        raise ValueError(f"Config validation error in {config_path}: {e}") from e
