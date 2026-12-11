"""Génère les JSON anonymisés et agrégés consommés par l'application Bande-son.

Usage :
    .venv/bin/python scripts/build_data.py [--data data] [--out app/public/data]
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from bande_son_data.export import artist_index, coverage_by_day, encode_plays, track_index, write_json
from bande_son_data.join import assign_context, local_minutes
from bande_son_data.places import build_places
from bande_son_data.privacy import sensitive_centers
from bande_son_data.spotify import load_plays, read_spotify_dir
from bande_son_data.timeline import parse_segments, read_timeline
from bande_son_data.travel import find_journeys
from bande_son_data.trips import build_trips

log = logging.getLogger("build_data")

ROOT = Path(__file__).resolve().parent.parent
MODES = ["walk", "bike", "car", "bus", "train", "moto", "metro", "plane", "ferry", "unknown"]
DEFAULT_SINCE = "2021-09-01"
MIN_SENSITIVE_VISITS = 1


def _play_columns(
    played: pd.DataFrame, visit_place: np.ndarray, activities: pd.DataFrame
) -> tuple[np.ndarray, np.ndarray]:
    seg = played["seg"].to_numpy()
    in_visit = played["ctx"].to_numpy() == "visit"
    in_activity = played["ctx"].to_numpy() == "activity"
    place = np.where(in_visit, visit_place[np.where(in_visit, seg, 0)] if len(visit_place) else -1, -1)
    mode_ids = activities["mode"].map(MODES.index).to_numpy() if not activities.empty else np.array([0])
    mode = np.where(in_activity, mode_ids[np.where(in_activity, seg, 0)], -1)
    return place, mode


def _origin(places: pd.DataFrame) -> tuple[float, float] | None:
    """Point de référence des voyages : domicile principal (flouté), sinon lieu le plus fréquenté."""
    if places.empty:
        return None
    homes = places[places["kind"] == "home"]
    ref = homes.iloc[0] if not homes.empty else places.iloc[0]
    return float(ref["lat"]), float(ref["lng"])


def build(
    data_dir: Path, out_dir: Path, since: str = DEFAULT_SINCE, min_sensitive_visits: int = MIN_SENSITIVE_VISITS
) -> dict:
    plays = load_plays(read_spotify_dir(data_dir / "Spotify Extended Streaming History"))
    segments = parse_segments(read_timeline(data_dir / "google" / "Timeline.json"), since=since)
    visits, activities = segments.visits, segments.activities

    centers = sensitive_centers(visits, min_visits=min_sensitive_visits)
    places, visit_place = build_places(visits, centers)
    played = assign_context(plays, visits, activities)
    local = local_minutes(played).to_numpy()

    artists, artist_ids = artist_index(played)
    tracks, track_ids = track_index(played, artist_ids)
    trips, play_trip = build_trips(activities, segments.points, played, artist_ids, centers)
    place, mode = _play_columns(played, visit_place, activities)

    local_days = pd.to_datetime(local, unit="m").normalize()
    first_day, last_day = local_days.min().date(), local_days.max().date()

    columns = encode_plays(
        local,
        played["ms"].to_numpy() / 1000,
        artist_ids,
        track_ids,
        played["skipped"].to_numpy(),
        place,
        mode,
        play_trip,
    )
    meta = {
        "firstDay": first_day.isoformat(),
        "lastDay": last_day.isoformat(),
        "modes": MODES,
        "artists": artists,
        "tracks": tracks,
        "coverage": coverage_by_day(visits, activities, first_day, last_day),
        "journeys": find_journeys(visits, origin) if (origin := _origin(places)) else [],
        "matchRate": round(float((played["ctx"] != "none").mean()), 4),
    }
    trips_out = [{**trip, "mode": MODES.index(trip["mode"])} for trip in trips]
    places_out = places.to_dict(orient="records")

    write_json(out_dir / "meta.json", meta)
    write_json(out_dir / "plays.json", columns)
    write_json(out_dir / "places.json", places_out)
    write_json(out_dir / "trips.json", trips_out)
    return {
        "plays": len(played),
        "matched": int((played["ctx"] != "none").sum()),
        "places": len(places_out),
        "trips": len(trips_out),
        "sensitiveZones": len(centers),
        "artists": len(artists),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=ROOT / "data")
    parser.add_argument("--out", type=Path, default=ROOT / "app" / "public" / "data")
    parser.add_argument("--since", default=DEFAULT_SINCE, help="ignore les segments Timeline antérieurs")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        summary = build(args.data, args.out, since=args.since)
    except (FileNotFoundError, ValueError) as error:
        log.error("Échec de la génération : %s", error)
        return 1
    for key, value in summary.items():
        log.info("%-15s %s", key, value)
    sizes = {f.name: f"{f.stat().st_size / 1e6:.2f} Mo" for f in sorted(args.out.glob("*.json"))}
    log.info("fichiers       %s", sizes)
    return 0


if __name__ == "__main__":
    sys.exit(main())
