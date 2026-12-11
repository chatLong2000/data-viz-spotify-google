"""Garde-fou : aucune coordonnée réelle d'un lieu sensible dans le code du dépôt.

Ne tourne qu'en local, quand les exports bruts sont présents dans data/.
"""

import re

import pytest

from bande_son_data.privacy import sensitive_centers
from bande_son_data.timeline import parse_segments, read_timeline
from build_data import DEFAULT_SINCE, ROOT

TIMELINE = ROOT / "data" / "google" / "Timeline.json"
# ≈ 2 km autour d'un lieu sensible
LAT_TOLERANCE = 0.02
LNG_TOLERANCE = 0.03
SOURCE_SUFFIXES = {".py", ".ts", ".js", ".svelte", ".html", ".md", ".css"}
SKIPPED_DIRS = {"data", "projet", ".venv", "node_modules", "dist", "coverage", ".git", "__pycache__", "__marimo__"}
NUMBER = re.compile(r"-?\d+\.\d+")


def _source_files():
    for path in ROOT.rglob("*"):
        if path.suffix in SOURCE_SUFFIXES and path.is_file() and not SKIPPED_DIRS & set(path.relative_to(ROOT).parts):
            yield path


def _reveals(numbers: set[float], lat: float, lng: float) -> bool:
    near_lat = any(abs(n - lat) < LAT_TOLERANCE for n in numbers)
    near_lng = any(abs(n - lng) < LNG_TOLERANCE for n in numbers)
    return near_lat and near_lng


@pytest.mark.skipif(not TIMELINE.exists(), reason="exports bruts absents")
def test_no_source_file_contains_a_real_sensitive_place():
    centers = sensitive_centers(parse_segments(read_timeline(TIMELINE), since=DEFAULT_SINCE).visits)

    leaking = []
    for path in _source_files():
        numbers = {float(n) for n in NUMBER.findall(path.read_text(encoding="utf-8", errors="ignore"))}
        if any(_reveals(numbers, c.lat, c.lng) for c in centers):
            leaking.append(str(path.relative_to(ROOT)))

    assert leaking == []
