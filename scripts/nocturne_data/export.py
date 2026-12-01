"""Index, encodage colonnaire compact et écriture des fichiers JSON du front."""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

import numpy as np
import pandas as pd


def artist_index(plays: pd.DataFrame) -> tuple[list[str], np.ndarray]:
    """Artistes triés par temps d'écoute décroissant, et indice par écoute."""
    totals = plays.groupby("artist")["ms"].sum().sort_values(ascending=False, kind="stable")
    names = totals.index.tolist()
    rank = {name: i for i, name in enumerate(names)}
    return names, plays["artist"].map(rank).to_numpy(dtype=int)


def track_index(plays: pd.DataFrame, artist_ids: np.ndarray) -> tuple[list[list], np.ndarray]:
    """Morceaux [titre, artiste] triés par temps d'écoute, et indice par écoute."""
    keyed = plays.assign(artist_id=artist_ids)
    totals = keyed.groupby(["track", "artist_id"])["ms"].sum().sort_values(ascending=False, kind="stable")
    tracks = [[name, int(artist)] for name, artist in totals.index]
    rank = {key: i for i, key in enumerate(totals.index)}
    ids = np.array([rank[key] for key in zip(keyed["track"], keyed["artist_id"])], dtype=int)
    return tracks, ids


def encode_plays(local_min, seconds, artist, track, skipped, place, mode, trip) -> dict:
    """Colonnes compactes triées par minute locale ; t est encodé en deltas."""
    order = np.argsort(local_min, kind="stable")
    t_sorted = np.asarray(local_min)[order]
    t0 = int(t_sorted[0]) if len(t_sorted) else 0
    deltas = np.diff(t_sorted, prepend=t0) if len(t_sorted) else t_sorted

    def column(values) -> list[int]:
        return np.asarray(values)[order].astype(int).tolist()

    return {
        "t0": t0,
        "t": deltas.astype(int).tolist(),
        "d": np.rint(np.asarray(seconds, dtype=float)[order]).astype(int).tolist(),
        "a": column(artist),
        "k": column(track),
        "s": column(skipped),
        "p": column(place),
        "m": column(mode),
        "r": column(trip),
    }


def _local_bounds(segments: pd.DataFrame) -> list[tuple[pd.Timestamp, pd.Timestamp]]:
    shift = pd.to_timedelta(segments["offset_min"], unit="m")
    starts = (segments["start"] + shift).dt.tz_localize(None)
    ends = (segments["end"] + shift).dt.tz_localize(None)
    return list(zip(starts, ends))


def coverage_by_day(visits: pd.DataFrame, activities: pd.DataFrame, first: dt.date, last: dt.date) -> list[float]:
    """Heures couvertes par la Timeline pour chaque jour local de [first, last]."""
    n_days = (last - first).days + 1
    hours = np.zeros(n_days)
    origin = pd.Timestamp(first)
    for frame in (visits, activities):
        if frame.empty:
            continue
        for start, end in _local_bounds(frame):
            cursor = start
            while cursor < end:
                day = cursor.normalize()
                chunk_end = min(end, day + pd.Timedelta(days=1))
                index = (day - origin).days
                if 0 <= index < n_days:
                    hours[index] += (chunk_end - cursor).total_seconds() / 3600
                cursor = chunk_end
    return np.minimum(hours, 24).round(2).tolist()


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
