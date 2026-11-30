"""Protection de la vie privée : détection et floutage des lieux sensibles."""

from __future__ import annotations

from typing import NamedTuple

import numpy as np
import pandas as pd

from .geo import haversine_m

SENSITIVE_KINDS = {
    "Home": "home",
    "Inferred Home": "home",
    "Work": "work",
    "Inferred Work": "work",
}
CLUSTER_CELL_DEG = 0.005
# Bloc de cellules masqué autour de chaque lieu sensible : la frontière du bloc dépend de la
# grille, pas du lieu — couper les tracés à un rayon fixe dessinerait un anneau dont le
# centre trahirait l'adresse.
BLOCK_CELL_DEG = 0.01
BLOCK_RING = 1
_EPS = 1e-9

Cell = tuple[int, int]


class Center(NamedTuple):
    lat: float
    lng: float
    kind: str


def sensitive_centers(visits: pd.DataFrame, min_visits: int = 1) -> list[Center]:
    """Centroïdes des domiciles / lieux de travail (par défaut : dès une seule visite)."""
    sensitive = visits[visits["semantic"].isin(SENSITIVE_KINDS)]
    if sensitive.empty:
        return []
    cells = sensitive.assign(
        kind=sensitive["semantic"].map(SENSITIVE_KINDS),
        cell_lat=(sensitive["lat"] / CLUSTER_CELL_DEG).round(),
        cell_lng=(sensitive["lng"] / CLUSTER_CELL_DEG).round(),
    )
    centers = []
    for _, group in cells.groupby(["cell_lat", "cell_lng"]):
        if len(group) < min_visits:
            continue
        kind = group["kind"].mode().iloc[0]
        centers.append(Center(float(group["lat"].mean()), float(group["lng"].mean()), kind))
    return centers


def cell_index(lat: float, lng: float, step: float = BLOCK_CELL_DEG) -> Cell:
    return int(np.floor(lat / step + _EPS)), int(np.floor(lng / step + _EPS))


def sensitive_cells(centers: list[Center], step: float = BLOCK_CELL_DEG, ring: int = BLOCK_RING) -> set[Cell]:
    """Cellules du bloc (2·ring+1)² centré sur la cellule de chaque lieu sensible."""
    cells: set[Cell] = set()
    for center in centers:
        i, j = cell_index(center.lat, center.lng, step)
        cells.update((i + di, j + dj) for di in range(-ring, ring + 1) for dj in range(-ring, ring + 1))
    return cells


def in_cells(lats: np.ndarray, lngs: np.ndarray, cells: set[Cell], step: float = BLOCK_CELL_DEG) -> np.ndarray:
    """Vrai pour chaque point situé dans une cellule masquée."""
    if not cells or len(lats) == 0:
        return np.zeros(len(lats), dtype=bool)
    rows = np.floor(np.asarray(lats) / step + _EPS).astype(np.int64)
    cols = np.floor(np.asarray(lngs) / step + _EPS).astype(np.int64)
    return np.array([(r, c) in cells for r, c in zip(rows, cols)], dtype=bool)


def near_any(lats: np.ndarray, lngs: np.ndarray, centers: list[Center], radius_m: float) -> np.ndarray:
    """Vrai pour chaque point situé à moins de radius_m d'un centre sensible."""
    mask = np.zeros(len(lats), dtype=bool)
    for center in centers:
        mask |= haversine_m(lats, lngs, center.lat, center.lng) < radius_m
    return mask
