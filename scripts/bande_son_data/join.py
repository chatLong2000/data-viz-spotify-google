"""Jointure temporelle écoutes ↔ segments Timeline, et heure locale des écoutes."""

from __future__ import annotations

import numpy as np
import pandas as pd

NS_PER_MINUTE = 60_000_000_000
DEFAULT_TIMEZONE = "Europe/Zurich"
COUNTRY_TIMEZONES = {
    "CH": "Europe/Zurich",
    "FR": "Europe/Paris",
    "BE": "Europe/Brussels",
    "DE": "Europe/Berlin",
    "IT": "Europe/Rome",
    "ES": "Europe/Madrid",
    "PT": "Europe/Lisbon",
    "GB": "Europe/London",
    "VN": "Asia/Ho_Chi_Minh",
    "TH": "Asia/Bangkok",
    "MX": "America/Mexico_City",
    "US": "America/New_York",
}


def _covering_segment(mid: np.ndarray, segments: pd.DataFrame) -> np.ndarray:
    """Indice du dernier segment commencé avant `mid` qui le couvre encore, sinon -1."""
    if segments.empty or len(mid) == 0:
        return np.full(len(mid), -1)
    starts = segments["start"].to_numpy()
    ends = segments["end"].to_numpy()
    idx = np.searchsorted(starts, mid, side="right") - 1
    safe = np.clip(idx, 0, None)
    covered = (idx >= 0) & (mid < ends[safe])
    return np.where(covered, idx, -1)


def assign_context(plays: pd.DataFrame, visits: pd.DataFrame, activities: pd.DataFrame) -> pd.DataFrame:
    """Ajoute ctx ("activity" | "visit" | "none"), seg (indice) et offset_min.

    Une écoute est rattachée par son instant médian. Un déplacement a priorité sur
    une visite chevauchante (contexte plus spécifique).
    """
    mid = (plays["start"] + (plays["end"] - plays["start"]) / 2).to_numpy()
    act_idx = _covering_segment(mid, activities)
    vis_idx = _covering_segment(mid, visits)
    in_activity = act_idx >= 0
    in_visit = ~in_activity & (vis_idx >= 0)

    ctx = np.where(in_activity, "activity", np.where(in_visit, "visit", "none"))
    seg = np.where(in_activity, act_idx, np.where(in_visit, vis_idx, -1))
    offset = np.full(len(plays), np.nan)
    if not activities.empty:
        offset[in_activity] = activities["offset_min"].to_numpy()[act_idx[in_activity]]
    if not visits.empty:
        offset[in_visit] = visits["offset_min"].to_numpy()[vis_idx[in_visit]]
    return plays.assign(ctx=ctx, seg=seg, offset_min=offset)


def local_minutes(plays: pd.DataFrame) -> pd.Series:
    """Minutes locales depuis l'époque Unix pour le début de chaque écoute.

    Priorité au décalage du segment Timeline (exact) ; à défaut, fuseau du pays
    de connexion Spotify.
    """
    utc_min = plays["start"].astype("int64") // NS_PER_MINUTE
    offsets = plays["offset_min"].astype("float64").copy()
    missing = offsets.isna()
    for country, group in plays[missing].groupby("country"):
        zone = COUNTRY_TIMEZONES.get(country, DEFAULT_TIMEZONE)
        local = group["start"].dt.tz_convert(zone)
        offsets.loc[group.index] = local.apply(lambda ts: ts.utcoffset().total_seconds() / 60)
    return (utc_min + offsets.round().astype("int64")).rename("local_min")
