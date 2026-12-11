"""Primitives géographiques et temporelles partagées par le pipeline."""

from __future__ import annotations

import math
import re

import numpy as np

EARTH_RADIUS_M = 6_371_008.8
_GEO_PATTERN = re.compile(r"^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$")
_OFFSET_PATTERN = re.compile(r"([+-])(\d{2}):(\d{2})$")


def parse_geo(value: str) -> tuple[float, float]:
    """Convertit "geo:lat,lng" en (lat, lng)."""
    match = _GEO_PATTERN.match(value or "")
    if not match:
        raise ValueError(f"Coordonnée géographique invalide : {value!r}")
    return float(match.group(1)), float(match.group(2))


def parse_offset_minutes(iso: str) -> int:
    """Décalage UTC (minutes) d'un horodatage ISO 8601 ; "Z" vaut 0."""
    match = _OFFSET_PATTERN.search(iso)
    if not match:
        return 0
    sign = 1 if match.group(1) == "+" else -1
    return sign * (int(match.group(2)) * 60 + int(match.group(3)))


def haversine_m(lat1, lng1, lat2, lng2):
    """Distance orthodromique en mètres (scalaire ou vectorisée numpy)."""
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dp = p2 - p1
    dl = np.radians(np.asarray(lng2) - np.asarray(lng1))
    a = np.sin(dp / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_M * np.arcsin(np.sqrt(np.clip(a, 0, 1)))


def snap(lat: float, lng: float, step_lat: float, step_lng: float) -> tuple[float, float]:
    """Centre de la cellule de grille contenant le point (anonymisation spatiale)."""
    cell_lat = math.floor(lat / step_lat) * step_lat + step_lat / 2
    cell_lng = math.floor(lng / step_lng) * step_lng + step_lng / 2
    return round(cell_lat, 6), round(cell_lng, 6)


def interpolate_great_circle(a: tuple[float, float], b: tuple[float, float], count: int) -> list[tuple[float, float]]:
    """Points régulièrement espacés sur l'arc de grand cercle entre a et b (vols)."""
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    delta = 2 * math.asin(
        math.sqrt(math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2)
    )
    if delta == 0:
        return [a] * count
    points = []
    for i in range(count):
        f = i / (count - 1)
        k1 = math.sin((1 - f) * delta) / math.sin(delta)
        k2 = math.sin(f * delta) / math.sin(delta)
        x = k1 * math.cos(lat1) * math.cos(lng1) + k2 * math.cos(lat2) * math.cos(lng2)
        y = k1 * math.cos(lat1) * math.sin(lng1) + k2 * math.cos(lat2) * math.sin(lng2)
        z = k1 * math.sin(lat1) + k2 * math.sin(lat2)
        points.append((math.degrees(math.atan2(z, math.hypot(x, y))), math.degrees(math.atan2(y, x))))
    return points
