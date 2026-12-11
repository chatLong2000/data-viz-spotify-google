"""Audit de confidentialité des fichiers publiés : échoue (code 1) à la moindre fuite.

Contrôles numériques (pas de simple recherche de chaînes) :
- aucun sommet de trajet dans une cellule masquée autour d'un domicile / lieu de travail,
  et distance minimale aux lieux sensibles ≥ MIN_DISTANCE_M ;
- lieux « home » / « work » exactement au centre d'une cellule de floutage ;
- aucun autre lieu dans une cellule masquée ;
- aucune adresse IP connue (frontières de mots), aucun identifiant de lieu Google, aucune clé suspecte.

Usage : .venv/bin/python scripts/audit_privacy.py [--target app/dist] [--target app/public/data]
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
from pathlib import Path

import numpy as np

from bande_son_data.geo import haversine_m
from bande_son_data.places import BLUR_DEG
from bande_son_data.privacy import Center, in_cells, sensitive_cells, sensitive_centers
from bande_son_data.spotify import read_spotify_dir
from bande_son_data.timeline import parse_segments, read_timeline
from build_data import DEFAULT_SINCE, ROOT

log = logging.getLogger("audit_privacy")
MIN_DISTANCE_M = 700
GRID_TOLERANCE = 1e-6
SUSPICIOUS_KEYS = re.compile(r"ip_?addr|place_?id|placeid|ip$", re.IGNORECASE)


def _keys(value, found: set[str]) -> set[str]:
    if isinstance(value, dict):
        for key, child in value.items():
            found.add(key)
            _keys(child, found)
    elif isinstance(value, list):
        for child in value[:50]:
            _keys(child, found)
    return found


def check_trips(trips: list[dict], centers: list[Center]) -> list[str]:
    if not trips or not centers:
        return []
    coords = np.array([c for trip in trips for c in trip["path"]], dtype=float).reshape(-1, 2)
    lngs, lats = coords[:, 0], coords[:, 1]
    problems = []
    inside = int(in_cells(lats, lngs, sensitive_cells(centers)).sum())
    if inside:
        problems.append(f"{inside} sommet(s) de trajet dans une cellule masquée")
    nearest = min(float(haversine_m(lats, lngs, c.lat, c.lng).min()) for c in centers)
    if nearest < MIN_DISTANCE_M:
        problems.append(f"sommet de trajet à {nearest:.0f} m d'un lieu sensible (< {MIN_DISTANCE_M} m)")
    log.info("trajets : distance minimale à un lieu sensible = %.0f m", nearest)
    return problems


def _on_blur_grid(value: float) -> bool:
    cells = value / BLUR_DEG - 0.5
    return abs(cells - round(cells)) < GRID_TOLERANCE


def check_places(places: list[dict], centers: list[Center]) -> list[str]:
    problems = []
    cells = sensitive_cells(centers)
    for place in places:
        if place["kind"] in ("home", "work"):
            if not (_on_blur_grid(place["lat"]) and _on_blur_grid(place["lng"])):
                problems.append(f"lieu « {place['kind']} » hors de la grille de floutage")
        elif in_cells(np.array([place["lat"]]), np.array([place["lng"]]), cells)[0]:
            problems.append("lieu ordinaire publié dans une cellule masquée")
    return problems


def check_text(text: str, ips: set[str]) -> list[str]:
    problems = []
    leaked = [ip for ip in ips if re.search(rf"(?<![\d.]){re.escape(ip)}(?![\d.])", text)]
    if leaked:
        problems.append(f"{len(leaked)} adresse(s) IP présentes")
    if "ChIJ" in text:
        problems.append("identifiant de lieu Google (placeID) présent")
    return problems


def audit(target: Path, centers: list[Center], ips: set[str]) -> list[str]:
    files = [f for f in target.rglob("*") if f.is_file()]
    if not files:
        raise FileNotFoundError(f"Rien à auditer dans {target}")
    text = "".join(f.read_text(encoding="utf-8", errors="ignore") for f in files)
    problems = check_text(text, ips)
    for data_file in [f for f in files if f.suffix == ".json"]:
        payload = json.loads(data_file.read_text(encoding="utf-8"))
        suspicious = sorted(k for k in _keys(payload, set()) if SUSPICIOUS_KEYS.search(k))
        if suspicious:
            problems.append(f"{data_file.name} : clés suspectes {suspicious}")
        if data_file.name == "trips.json":
            problems += check_trips(payload, centers)
        elif data_file.name == "places.json":
            problems += check_places(payload, centers)
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=ROOT / "data")
    parser.add_argument("--since", default=DEFAULT_SINCE)
    parser.add_argument("--target", type=Path, action="append")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    records = read_spotify_dir(args.data / "Spotify Extended Streaming History")
    ips = {r["ip_addr"] for r in records if r.get("ip_addr")}
    visits = parse_segments(read_timeline(args.data / "google" / "Timeline.json"), since=args.since).visits
    centers = sensitive_centers(visits)
    log.info("référence : %d IP connues, %d lieux sensibles", len(ips), len(centers))

    failed = False
    for target in args.target or [ROOT / "app" / "public" / "data", ROOT / "app" / "dist"]:
        try:
            problems = audit(target, centers, ips)
        except FileNotFoundError as error:
            log.warning("%s", error)
            continue
        for problem in problems:
            log.error("%s : %s", target, problem)
        failed = failed or bool(problems)
        if not problems:
            log.info("%s : aucune fuite détectée", target)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
