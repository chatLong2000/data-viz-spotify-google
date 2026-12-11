"""Analyse de l'export Google Maps Timeline (format « on-device », 2024+)."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import NamedTuple

import pandas as pd

from .geo import parse_geo, parse_offset_minutes

log = logging.getLogger(__name__)

MODE_MAP = {
    "in passenger vehicle": "car",
    "walking": "walk",
    "cycling": "bike",
    "in bus": "bus",
    "in train": "train",
    "motorcycling": "moto",
    "in subway": "metro",
    "in tram": "metro",
    "flying": "plane",
    "in ferry": "ferry",
}

VISIT_COLUMNS = ["start", "end", "offset_min", "lat", "lng", "semantic"]
ACTIVITY_COLUMNS = ["start", "end", "offset_min", "mode", "distance_m", "slat", "slng", "elat", "elng"]
POINT_COLUMNS = ["t", "lat", "lng"]


class Segments(NamedTuple):
    visits: pd.DataFrame
    activities: pd.DataFrame
    points: pd.DataFrame


def read_timeline(file: Path) -> list[dict]:
    with file.open(encoding="utf-8") as handle:
        raw = json.load(handle)
    if isinstance(raw, dict) and "semanticSegments" in raw:
        return raw["semanticSegments"]
    if not isinstance(raw, list):
        raise TypeError(f"Format Timeline inattendu dans {file}")
    return raw


def _visit_row(seg: dict) -> dict | None:
    visit = seg["visit"]
    if str(visit.get("hierarchyLevel", "0")) != "0":
        return None
    candidate = visit.get("topCandidate", {})
    lat, lng = parse_geo(candidate["placeLocation"])
    return {
        "start": seg["startTime"],
        "end": seg["endTime"],
        "offset_min": parse_offset_minutes(seg["startTime"]),
        "lat": lat,
        "lng": lng,
        "semantic": candidate.get("semanticType", "Unknown"),
    }


def _activity_row(seg: dict) -> dict:
    act = seg["activity"]
    slat, slng = parse_geo(act["start"])
    elat, elng = parse_geo(act["end"])
    mode = act.get("topCandidate", {}).get("type", "unknown")
    return {
        "start": seg["startTime"],
        "end": seg["endTime"],
        "offset_min": parse_offset_minutes(seg["startTime"]),
        "mode": MODE_MAP.get(mode, "unknown"),
        "distance_m": float(act.get("distanceMeters", 0) or 0),
        "slat": slat,
        "slng": slng,
        "elat": elat,
        "elng": elng,
    }


def _path_rows(seg: dict) -> list[dict]:
    origin = pd.Timestamp(seg["startTime"]).tz_convert("UTC")
    rows = []
    for point in seg["timelinePath"]:
        lat, lng = parse_geo(point["point"])
        offset = pd.Timedelta(minutes=float(point.get("durationMinutesOffsetFromStartTime", 0)))
        rows.append({"t": origin + offset, "lat": lat, "lng": lng})
    return rows


def _frame(rows: list[dict], columns: list[str], time_columns: tuple[str, ...]) -> pd.DataFrame:
    frame = pd.DataFrame(rows, columns=columns)
    for column in time_columns:
        frame[column] = pd.to_datetime(frame[column], utc=True, format="ISO8601").dt.as_unit("ns")
    sort_key = time_columns[0]
    return frame.sort_values(sort_key, kind="stable").reset_index(drop=True)


def parse_segments(raw: list[dict], since: str | None = None) -> Segments:
    """Sépare visites, déplacements et points GPS ; les horodatages sont en UTC."""
    visits, activities, points = [], [], []
    skipped = 0
    for seg in raw:
        if since and seg.get("startTime", "") < since:
            continue
        try:
            if "visit" in seg:
                row = _visit_row(seg)
                if row:
                    visits.append(row)
            elif "activity" in seg:
                activities.append(_activity_row(seg))
            elif "timelinePath" in seg:
                points.extend(_path_rows(seg))
        except (KeyError, ValueError) as error:
            skipped += 1
            log.debug("Segment ignoré (%s) : %s", error, seg.get("startTime"))
    if skipped:
        log.warning("%d segments Timeline malformés ignorés", skipped)
    return Segments(
        visits=_frame(visits, VISIT_COLUMNS, ("start", "end")),
        activities=_frame(activities, ACTIVITY_COLUMNS, ("start", "end")),
        points=_frame(points, POINT_COLUMNS, ("t",)),
    )
