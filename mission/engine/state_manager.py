from __future__ import annotations

import json
import tempfile
from pathlib import Path

from engine.models import (
    Feature,
    FeatureList,
    FeatureStatus,
    HandoffReport,
    MissionMetadata,
    ValidationReport,
)

MISSION_DIR_NAME = ".mission"


class StateManager:
    def __init__(self, workdir: Path) -> None:
        self.workdir = workdir
        self.mission_dir = workdir / MISSION_DIR_NAME
        self._ensure_dirs()

    def _ensure_dirs(self) -> None:
        for subdir in ["", "handoffs", "validations", "logs"]:
            (self.mission_dir / subdir).mkdir(parents=True, exist_ok=True)

    def _atomic_write(self, path: Path, data: str) -> None:
        fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".tmp_")
        try:
            with open(fd, "w", encoding="utf-8") as f:
                f.write(data)
            tmp_path = Path(tmp)
            tmp_path.replace(path)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise

    def _read_json(self, path: Path) -> dict | list | None:
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None

    # --- Metadata ---

    def save_metadata(self, meta: MissionMetadata) -> None:
        path = self.mission_dir / "mission.json"
        self._atomic_write(path, meta.model_dump_json(indent=2))

    def load_metadata(self) -> MissionMetadata | None:
        data = self._read_json(self.mission_dir / "mission.json")
        if data is None:
            return None
        return MissionMetadata.model_validate(data)

    def update_metadata_status(self, status: str, approved: bool | None = None) -> None:
        meta = self.load_metadata()
        if meta is None:
            raise ValueError("No mission metadata to update")
        meta.status = status
        if approved is not None:
            meta.approved = approved
        self.save_metadata(meta)

    # --- Features ---

    def save_features(self, fl: FeatureList) -> None:
        path = self.mission_dir / "features.json"
        self._atomic_write(path, fl.model_dump_json(indent=2))

    def load_features(self) -> FeatureList | None:
        data = self._read_json(self.mission_dir / "features.json")
        if data is None:
            return None
        return FeatureList.model_validate(data)

    def update_feature_status(self, feature_id: str, status: FeatureStatus) -> None:
        fl = self.load_features()
        if fl is None:
            raise ValueError("No features.json to update")
        for f in fl.features:
            if f.id == feature_id:
                f.status = status
                break
        self.save_features(fl)

    def get_pending_features(self) -> list[Feature]:
        fl = self.load_features()
        if fl is None:
            return []
        return sorted(
            [f for f in fl.features if f.status == FeatureStatus.PENDING],
            key=lambda f: f.order,
        )

    def increment_retry_count(self, feature_id: str) -> None:
        fl = self.load_features()
        if fl is None:
            raise ValueError("No features.json to update")
        for f in fl.features:
            if f.id == feature_id:
                f.retry_count += 1
                break
        self.save_features(fl)

    # --- Handoffs ---

    def save_handoff(self, h: HandoffReport) -> None:
        path = self.mission_dir / "handoffs" / f"{h.feature_id}_handoff.json"
        self._atomic_write(path, h.model_dump_json(indent=2))

    def load_handoff(self, feature_id: str) -> HandoffReport | None:
        path = self.mission_dir / "handoffs" / f"{feature_id}_handoff.json"
        data = self._read_json(path)
        if data is None:
            return None
        return HandoffReport.model_validate(data)

    # --- Validations ---

    def save_validation(self, v: ValidationReport) -> None:
        path = self.mission_dir / "validations" / f"{v.feature_id}_validation.json"
        self._atomic_write(path, v.model_dump_json(indent=2))

    def load_validation(self, feature_id: str) -> ValidationReport | None:
        path = self.mission_dir / "validations" / f"{feature_id}_validation.json"
        data = self._read_json(path)
        if data is None:
            return None
        return ValidationReport.model_validate(data)
