"""Agrégation des visites en « lieux » anonymisés sur une grille."""

from __future__ import annotations

import numpy as np
import pandas as pd

from .geo import haversine_m, snap
from .privacy import BLOCK_CELL_DEG, BLOCK_RING, Center, cell_index

GRID_LAT_DEG = 0.002  # ≈ 220 m
GRID_LNG_DEG = 0.003  # ≈ 230 m à 47° N
BLUR_DEG = 0.01  # ≈ 1 km : grille grossière pour domicile / travail
KIND_LABELS = {"home": "Domicile", "work": "Travail"}
PLACE_COLUMNS = ["id", "lat", "lng", "kind", "label", "hours", "visits"]


def _covering_center(lat: float, lng: float, centers: list[Center]) -> int:
    """Centre sensible le plus proche dont le bloc de cellules contient le point, sinon -1."""
    i, j = cell_index(lat, lng, BLOCK_CELL_DEG)
    covering = []
    for k, c in enumerate(centers):
        ci, cj = cell_index(c.lat, c.lng, BLOCK_CELL_DEG)
        if abs(i - ci) <= BLOCK_RING and abs(j - cj) <= BLOCK_RING:
            covering.append(k)
    if not covering:
        return -1
    return min(covering, key=lambda k: float(haversine_m(lat, lng, centers[k].lat, centers[k].lng)))


def _place_key(lat: float, lng: float, centers: list[Center], blur_step: float) -> tuple:
    grid = snap(lat, lng, GRID_LAT_DEG, GRID_LNG_DEG)
    # position brute OU position publiée dans un bloc sensible : la grille fine peut franchir un bord
    center = _covering_center(lat, lng, centers)
    if center < 0:
        center = _covering_center(*grid, centers)
    if center >= 0:
        c = centers[center]
        return ("sensitive", *snap(c.lat, c.lng, blur_step, blur_step), c.kind)
    return ("grid", *grid, "place")


def _labels(places: pd.DataFrame) -> list[str]:
    counters: dict[str, int] = {}
    labels = []
    for kind in places["kind"]:
        if kind not in KIND_LABELS:
            labels.append("")
            continue
        counters[kind] = counters.get(kind, 0) + 1
        suffix = "" if counters[kind] == 1 else f" {counters[kind]}"
        labels.append(KIND_LABELS[kind] + suffix)
    return labels


def build_places(
    visits: pd.DataFrame,
    centers: list[Center],
    blur_step: float = BLUR_DEG,
) -> tuple[pd.DataFrame, np.ndarray]:
    """Lieux classés par durée de présence, et lieu de chaque visite.

    Les visites situées dans le bloc de cellules d'un centre sensible sont fusionnées et repositionnées au
    centre d'une cellule grossière (floutage) ; les autres sont agrégées sur une
    grille fine. Aucune coordonnée brute n'est conservée.
    """
    if visits.empty:
        return pd.DataFrame(columns=PLACE_COLUMNS), np.array([], dtype=int)

    keys = [_place_key(lat, lng, centers, blur_step) for lat, lng in zip(visits["lat"], visits["lng"])]
    hours = (visits["end"] - visits["start"]).dt.total_seconds() / 3600
    frame = pd.DataFrame(
        {
            "key": keys,
            "lat": [k[-3] for k in keys],
            "lng": [k[-2] for k in keys],
            "kind": [k[-1] for k in keys],
            "hours": hours.to_numpy(),
        }
    )
    grouped = (
        frame.groupby("key", sort=False)
        .agg(
            lat=("lat", "first"),
            lng=("lng", "first"),
            kind=("kind", "first"),
            hours=("hours", "sum"),
            visits=("hours", "size"),
        )
        .sort_values("hours", ascending=False, kind="stable")
        .reset_index()
    )
    places = grouped.assign(id=np.arange(len(grouped)))
    places = places.assign(label=_labels(places), hours=places["hours"].round(2))
    rank = dict(zip(places["key"], places["id"]))
    visit_place = np.array([rank[k] for k in keys], dtype=int)
    return places[PLACE_COLUMNS], visit_place
