import pytest
from pathlib import Path


@pytest.fixture
def mission_dir(tmp_path: Path) -> Path:
    """创建一个带有 .mission/ 子目录的临时目录。"""
    m = tmp_path / ".mission"
    m.mkdir()
    (m / "handoffs").mkdir()
    (m / "validations").mkdir()
    (m / "logs").mkdir()
    return tmp_path
