"""Construction des trajets animables (comètes) colorés par la musique jouée."""

from __future__ import annotations

import numpy as np
import pandas as pd

from .geo import interpolate_great_circle
from .join import NS_PER_MINUTE
from .privacy import Center, in_cells, sensitive_cells

NS_PER_SECOND = 1_000_000_000
MAX_TRIP_HOURS = 12
FLIGHT_POINTS = 48
COORD_DECIMALS = 4
SILENCE = -1


def _base_vertices(act: pd.Series, points: pd.DataFrame, point_times: np.ndarray, flight_points: int) -> pd.DataFrame:
    start, end = act["start"].value, act["end"].value
    if act["mode"] == "plane":
        arc = interpolate_great_circle((act["slat"], act["slng"]), (act["elat"], act["elng"]), flight_points)
        times = np.linspace(start, end, flight_points).astype("int64")
        return pd.DataFrame({"t": times, "lat": [p[0] for p in arc], "lng": [p[1] for p in arc]})
    lo, hi = np.searchsorted(point_times, [start, end], side="left")
    inside = points.iloc[lo:hi]
    return pd.DataFrame(
        {
            "t": np.concatenate([[start], inside["t"].astype("int64").to_numpy(), [end]]),
            "lat": np.concatenate([[act["slat"]], inside["lat"].to_numpy(), [act["elat"]]]),
            "lng": np.concatenate([[act["slng"]], inside["lng"].to_numpy(), [act["elng"]]]),
        }
    )


def _with_track_boundaries(vertices: pd.DataFrame, act_plays: pd.DataFrame) -> pd.DataFrame:
    """Ajoute un sommet interpolé au début et à la fin de chaque écoute."""
    if act_plays.empty:
        return vertices
    lo, hi = vertices["t"].iloc[0], vertices["t"].iloc[-1]
    times = np.clip(np.concatenate([act_plays["start"].astype("int64"), act_plays["end"].astype("int64")]), lo, hi)
    extra = pd.DataFrame(
        {
            "t": times,
            "lat": np.interp(times, vertices["t"], vertices["lat"]),
            "lng": np.interp(times, vertices["t"], vertices["lng"]),
        }
    )
    merged = pd.concat([vertices, extra], ignore_index=True)
    return merged.drop_duplicates("t", keep="first").sort_values("t", kind="stable").reset_index(drop=True)


def _vertex_artists(times: np.ndarray, act_plays: pd.DataFrame, artist_ids: np.ndarray) -> list[int]:
    """Artiste en cours de lecture à chaque sommet (intervalle fermé), sinon SILENCE."""
    artists = np.full(len(times), SILENCE)
    starts = act_plays["start"].astype("int64").to_numpy()
    ends = act_plays["end"].astype("int64").to_numpy()
    for start, end, artist in zip(starts, ends, artist_ids):
        artists[(times >= start) & (times <= end)] = artist
    return artists.tolist()


def _round(values: np.ndarray) -> list[float]:
    return [round(float(v), COORD_DECIMALS) for v in values]


def build_trips(
    activities: pd.DataFrame,
    points: pd.DataFrame,
    plays: pd.DataFrame,
    play_artists: np.ndarray,
    centers: list[Center],
    max_hours: float = MAX_TRIP_HOURS,
    flight_points: int = FLIGHT_POINTS,
) -> tuple[list[dict], np.ndarray]:
    """Trajets exportables et indice de trajet pour chaque écoute (-1 sinon).

    `plays` doit contenir les colonnes ctx/seg produites par `assign_context`.
    Chaque trajet : mode, t0 (minute locale de départ), dur (s), km, path
    (lng, lat aplatis), ts (s depuis t0 par sommet), a (artiste par sommet).
    """
    play_trip = np.full(len(plays), -1)
    point_times = points["t"].astype("int64").to_numpy()
    in_activity = plays["ctx"].to_numpy() == "activity"
    # écoutes regroupées une seule fois par déplacement (évite un balayage complet par activité)
    rows_by_activity = (
        pd.Series(np.flatnonzero(in_activity)).groupby(plays["seg"].to_numpy()[in_activity]).agg(list).to_dict()
    )
    trips: list[dict] = []
    masked = sensitive_cells(centers)

    for idx, act in activities.iterrows():
        duration_s = (act["end"] - act["start"]).total_seconds()
        if not 0 < duration_s <= max_hours * 3600:
            continue
        rows = np.array(rows_by_activity.get(idx, []), dtype=int)
        act_plays = plays.iloc[rows]
        vertices = _with_track_boundaries(_base_vertices(act, points, point_times, flight_points), act_plays)
        artists = np.array(_vertex_artists(vertices["t"].to_numpy(), act_plays, play_artists[rows]))
        # masque appliqué aux coordonnées telles qu'exportées (arrondies) : aucun point ne peut y retomber
        rounded = vertices.assign(lat=vertices["lat"].round(COORD_DECIMALS), lng=vertices["lng"].round(COORD_DECIMALS))
        keep = ~in_cells(rounded["lat"].to_numpy(), rounded["lng"].to_numpy(), masked)
        if keep.sum() < 2:
            continue
        kept = rounded[keep]
        flat = np.column_stack([kept["lng"], kept["lat"]]).ravel()
        # référence = minute exportée (t0) : les sommets restent alignés à la seconde avec les écoutes
        minute = act["start"].value // NS_PER_MINUTE
        start_ns = minute * NS_PER_MINUTE
        trips.append(
            {
                "mode": act["mode"],
                "t0": int(minute + act["offset_min"]),
                "dur": round(duration_s),
                "km": round(act["distance_m"] / 1000, 1),
                "path": _round(flat),
                "ts": [round((t - start_ns) / NS_PER_SECOND) for t in kept["t"]],
                "a": artists[keep].tolist(),
            }
        )
        play_trip[rows] = len(trips) - 1
    return trips, play_trip
