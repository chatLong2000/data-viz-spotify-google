"""Détection des voyages (séjours éloignés du domicile) à partir des visites Timeline."""

from __future__ import annotations

import math

import numpy as np
import pandas as pd

from .geo import haversine_m

MIN_JOURNEY_KM = 150
MAX_GAP_DAYS = 3
CITY_RADIUS_KM = 250
BBOX_STEP_DEG = 0.1

# Répertoire volontairement court : villes-repères pour nommer les séjours
# sans appel à un service de géocodage externe.
CITIES = [
    ("Paris", 48.857, 2.352),
    ("Lyon", 45.764, 4.836),
    ("Marseille", 43.296, 5.370),
    ("Montpellier", 43.611, 3.877),
    ("Nice", 43.710, 7.262),
    ("Dijon", 47.322, 5.041),
    ("Strasbourg", 48.573, 7.752),
    ("Bordeaux", 44.838, -0.579),
    ("Nantes", 47.218, -1.554),
    ("Turin", 45.070, 7.687),
    ("Milan", 45.464, 9.190),
    ("Gênes", 44.405, 8.946),
    ("Florence", 43.770, 11.256),
    ("Pise", 43.716, 10.402),
    ("Sienne", 43.318, 11.331),
    ("Rome", 41.903, 12.496),
    ("Naples", 40.852, 14.268),
    ("Venise", 45.441, 12.316),
    ("Barcelone", 41.385, 2.173),
    ("Madrid", 40.417, -3.704),
    ("Porto", 41.150, -8.611),
    ("Lisbonne", 38.722, -9.139),
    ("Bruxelles", 50.850, 4.352),
    ("Namur", 50.467, 4.872),
    ("Amsterdam", 52.368, 4.904),
    ("Londres", 51.507, -0.128),
    ("Berlin", 52.520, 13.405),
    ("Munich", 48.135, 11.582),
    ("Hambourg", 53.551, 9.994),
    ("Francfort", 50.110, 8.682),
    ("Prague", 50.076, 14.438),
    ("Liberec", 50.767, 15.056),
    ("Vienne", 48.208, 16.373),
    ("Budapest", 47.498, 19.040),
    ("Istanbul", 41.008, 28.978),
    ("Athènes", 37.984, 23.728),
    ("New York", 40.713, -74.006),
    ("Montréal", 45.502, -73.567),
    ("Mexico", 19.433, -99.133),
    ("Bangkok", 13.756, 100.502),
    ("Chiang Mai", 18.788, 98.985),
    ("Hanoï", 21.028, 105.854),
    ("Hô Chi Minh-Ville", 10.823, 106.630),
    ("Hội An", 15.880, 108.338),
    ("Phnom Penh", 11.556, 104.928),
    ("Siem Reap", 13.367, 103.845),
    ("Vientiane", 17.975, 102.633),
    ("Luang Prabang", 19.886, 102.135),
]
_NAMES = [c[0] for c in CITIES]
_LATS = np.array([c[1] for c in CITIES])
_LNGS = np.array([c[2] for c in CITIES])


def nearest_city(lat: float, lng: float, radius_km: float = CITY_RADIUS_KM) -> str | None:
    distances = haversine_m(_LATS, _LNGS, lat, lng) / 1000
    best = int(np.argmin(distances))
    return _NAMES[best] if distances[best] <= radius_km else None


def _coarse_bbox(extent: pd.DataFrame) -> list[float]:
    """Emprise arrondie vers l'extérieur au dixième de degré (~10 km) : jamais un lieu de séjour précis."""

    def down(v: float) -> float:
        return round(math.floor(v / BBOX_STEP_DEG + 1e-9) * BBOX_STEP_DEG, 1)

    def up(v: float) -> float:
        return round(math.floor(v / BBOX_STEP_DEG + 1e-9) * BBOX_STEP_DEG + BBOX_STEP_DEG, 1)

    return [down(extent["lng"].min()), down(extent["lat"].min()), up(extent["lng"].max()), up(extent["lat"].max())]


def _journey(group: pd.DataFrame) -> dict:
    named = group[group["city"].map(lambda c: isinstance(c, str))]
    cities = list(dict.fromkeys(named["city"]))
    # l'emprise ignore les escales non nommées (aéroports de transit, etc.)
    extent = named if not named.empty else group
    return {
        "from": group["day"].iloc[0].isoformat(),
        "to": group["day"].iloc[-1].isoformat(),
        "days": (group["day"].iloc[-1] - group["day"].iloc[0]).days + 1,
        "places": cities[:4],
        "km": int(group["km"].max()),
        "bbox": _coarse_bbox(extent),
    }


def find_journeys(
    visits: pd.DataFrame,
    origin: tuple[float, float],
    min_km: float = MIN_JOURNEY_KM,
    max_gap_days: int = MAX_GAP_DAYS,
) -> list[dict]:
    """Séjours : jours consécutifs (écart ≤ max_gap_days) avec visites à > min_km."""
    if visits.empty:
        return []
    km = haversine_m(visits["lat"].to_numpy(), visits["lng"].to_numpy(), *origin) / 1000
    local_start = visits["start"] + pd.to_timedelta(visits["offset_min"], unit="m")
    far = visits.assign(km=km, day=local_start.dt.date)[km > min_km]
    if far.empty:
        return []
    far = far.sort_values("start", kind="stable")
    far = far.assign(city=[nearest_city(lat, lng) for lat, lng in zip(far["lat"], far["lng"])])
    gaps = pd.to_datetime(far["day"]).diff().dt.days.fillna(max_gap_days + 1)
    trip_ids = (gaps > max_gap_days).cumsum()
    return [_journey(group) for _, group in far.groupby(trip_ids, sort=True)]
