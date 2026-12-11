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

# Villes-repères pour nommer les séjours, sans service de géocodage externe.
CITIES = [
    ("Accra", 5.604, -0.187),
    ("Addis-Abeba", 9.03, 38.74),
    ("Ajaccio", 41.919, 8.739),
    ("Amman", 31.954, 35.911),
    ("Amsterdam", 52.368, 4.904),
    ("Antalya", 36.897, 30.713),
    ("Athènes", 37.984, 23.728),
    ("Auckland", -36.848, 174.763),
    ("Bangkok", 13.756, 100.502),
    ("Barcelone", 41.385, 2.173),
    ("Bari", 41.117, 16.872),
    ("Belgrade", 44.787, 20.457),
    ("Berlin", 52.52, 13.405),
    ("Berne", 46.948, 7.447),
    ("Beyrouth", 33.894, 35.502),
    ("Bilbao", 43.263, -2.935),
    ("Bogota", 4.711, -74.072),
    ("Bordeaux", 44.838, -0.579),
    ("Boston", 42.36, -71.059),
    ("Bruxelles", 50.85, 4.352),
    ("Bucarest", 44.427, 26.103),
    ("Budapest", 47.498, 19.04),
    ("Buenos Aires", -34.604, -58.382),
    ("Bâle", 47.56, 7.589),
    ("Cagliari", 39.224, 9.122),
    ("Cancún", 21.162, -86.851),
    ("Casablanca", 33.573, -7.59),
    ("Catane", 37.508, 15.083),
    ("Chiang Mai", 18.788, 98.985),
    ("Chicago", 41.878, -87.63),
    ("Clermont-Ferrand", 45.778, 3.087),
    ("Cologne", 50.938, 6.96),
    ("Colombo", 6.927, 79.861),
    ("Copenhague", 55.676, 12.568),
    ("Cuzco", -13.532, -71.968),
    ("Dakar", 14.716, -17.467),
    ("Delhi", 28.614, 77.209),
    ("Denpasar", -8.65, 115.217),
    ("Denver", 39.739, -104.99),
    ("Dijon", 47.322, 5.041),
    ("Doha", 25.286, 51.531),
    ("Dublin", 53.35, -6.26),
    ("Faro", 37.019, -7.93),
    ("Florence", 43.77, 11.256),
    ("Francfort", 50.11, 8.682),
    ("Fès", 34.033, -5.0),
    ("Genève", 46.204, 6.143),
    ("Grenade", 37.177, -3.599),
    ("Guadalajara", 20.659, -103.35),
    ("Gênes", 44.405, 8.946),
    ("Hambourg", 53.551, 9.994),
    ("Hanoï", 21.028, 105.854),
    ("Helsinki", 60.17, 24.938),
    ("Hong Kong", 22.32, 114.169),
    ("Hô Chi Minh-Ville", 10.823, 106.63),
    ("Hội An", 15.88, 108.338),
    ("Istanbul", 41.008, 28.978),
    ("Izmir", 38.424, 27.143),
    ("Jakarta", -6.209, 106.846),
    ("Johannesburg", -26.204, 28.047),
    ("Jérusalem", 31.769, 35.216),
    ("Katmandou", 27.717, 85.324),
    ("Kiev", 50.45, 30.523),
    ("Kuala Lumpur", 3.139, 101.687),
    ("Kyoto", 35.012, 135.768),
    ("La Havane", 23.113, -82.366),
    ("La Nouvelle-Orléans", 29.951, -90.072),
    ("La Paz", -16.49, -68.119),
    ("La Valette", 35.899, 14.514),
    ("Las Vegas", 36.17, -115.14),
    ("Le Caire", 30.044, 31.236),
    ("Le Cap", -33.925, 18.424),
    ("Leipzig", 51.34, 12.375),
    ("Liberec", 50.767, 15.056),
    ("Lille", 50.629, 3.057),
    ("Lima", -12.046, -77.043),
    ("Lisbonne", 38.722, -9.139),
    ("Ljubljana", 46.056, 14.506),
    ("Londres", 51.507, -0.128),
    ("Los Angeles", 34.052, -118.244),
    ("Luang Prabang", 19.886, 102.135),
    ("Lyon", 45.764, 4.836),
    ("Madrid", 40.417, -3.704),
    ("Malaga", 36.721, -4.421),
    ("Manchester", 53.481, -2.243),
    ("Manille", 14.6, 120.984),
    ("Marrakech", 31.629, -7.981),
    ("Marseille", 43.296, 5.37),
    ("Melbourne", -37.814, 144.963),
    ("Mexico", 19.433, -99.133),
    ("Miami", 25.762, -80.192),
    ("Milan", 45.464, 9.19),
    ("Montevideo", -34.901, -56.164),
    ("Montpellier", 43.611, 3.877),
    ("Montréal", 45.502, -73.567),
    ("Mumbai", 19.076, 72.878),
    ("Munich", 48.135, 11.582),
    ("Nairobi", -1.292, 36.822),
    ("Namur", 50.467, 4.872),
    ("Nantes", 47.218, -1.554),
    ("Naples", 40.852, 14.268),
    ("New York", 40.713, -74.006),
    ("Nice", 43.71, 7.262),
    ("Nicosie", 35.185, 33.382),
    ("Oaxaca", 17.073, -96.727),
    ("Oslo", 59.914, 10.752),
    ("Palerme", 38.116, 13.361),
    ("Paris", 48.857, 2.352),
    ("Perth", -31.95, 115.86),
    ("Phnom Penh", 11.556, 104.928),
    ("Phuket", 7.88, 98.392),
    ("Pise", 43.716, 10.402),
    ("Porto", 41.15, -8.611),
    ("Prague", 50.076, 14.438),
    ("Pékin", 39.904, 116.407),
    ("Quito", -0.18, -78.468),
    ("Québec", 46.814, -71.208),
    ("Rennes", 48.117, -1.678),
    ("Reykjavik", 64.147, -21.942),
    ("Riga", 56.95, 24.105),
    ("Rio de Janeiro", -22.907, -43.173),
    ("Rome", 41.903, 12.496),
    ("San Francisco", 37.775, -122.419),
    ("Santiago", -33.449, -70.669),
    ("Saragosse", 41.649, -0.889),
    ("Sarajevo", 43.856, 18.413),
    ("Seattle", 47.606, -122.332),
    ("Shanghai", 31.23, 121.474),
    ("Siem Reap", 13.367, 103.845),
    ("Sienne", 43.318, 11.331),
    ("Sofia", 42.698, 23.322),
    ("Split", 43.508, 16.44),
    ("Stockholm", 59.329, 18.069),
    ("Strasbourg", 48.573, 7.752),
    ("Stuttgart", 48.776, 9.183),
    ("Sydney", -33.869, 151.209),
    ("São Paulo", -23.551, -46.633),
    ("Séoul", 37.567, 126.978),
    ("Séville", 37.389, -5.984),
    ("Taipei", 25.033, 121.565),
    ("Tallinn", 59.437, 24.754),
    ("Thessalonique", 40.64, 22.944),
    ("Tirana", 41.328, 19.819),
    ("Tokyo", 35.676, 139.65),
    ("Toronto", 43.653, -79.383),
    ("Toulouse", 43.605, 1.444),
    ("Tunis", 36.806, 10.181),
    ("Turin", 45.07, 7.687),
    ("Téhéran", 35.689, 51.389),
    ("Valence", 39.47, -0.376),
    ("Vancouver", 49.283, -123.121),
    ("Varsovie", 52.23, 21.012),
    ("Venise", 45.441, 12.316),
    ("Vienne", 48.208, 16.373),
    ("Vientiane", 17.975, 102.633),
    ("Vilnius", 54.687, 25.28),
    ("Washington", 38.907, -77.037),
    ("Yangon", 16.84, 96.173),
    ("Zagreb", 45.815, 15.982),
    ("Zanzibar", -6.165, 39.202),
    ("Zurich", 47.377, 8.541),
    ("Édimbourg", 55.953, -3.188),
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
