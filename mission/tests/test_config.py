import json
import pytest
from pathlib import Path
from engine.config import load_config


class TestLoadConfig:
    def test_load_from_json_file(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({
            "model": "opus",
            "max_retries": 5,
            "budget_usd": 25.0,
            "workspace_mode": "direct",
        }))
        config = load_config(mission_dir)
        assert config.model == "opus"
        assert config.max_retries == 5
        assert config.budget_usd == 25.0
        assert config.workspace_mode == "direct"

    def test_load_returns_defaults_when_no_file(self, mission_dir: Path):
        config = load_config(mission_dir)
        assert config.model == "glm-5-turbo"
        assert config.max_retries == 3
        assert config.budget_usd == 10.0

    def test_load_partial_config_merges_defaults(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({"model": "haiku"}))
        config = load_config(mission_dir)
        assert config.model == "haiku"
        assert config.max_retries == 3
        assert config.budget_usd == 10.0

    def test_load_invalid_json_raises(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text("not valid json{{{")
        with pytest.raises(ValueError, match="Invalid config JSON"):
            load_config(mission_dir)

    def test_load_invalid_field_raises(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({"max_retries": -1}))
        with pytest.raises(ValueError, match="Config validation error"):
            load_config(mission_dir)
