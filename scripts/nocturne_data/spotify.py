"""Chargement de l'historique d'écoute Spotify étendu (pistes musicales uniquement)."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

COLUMNS = ["start", "end", "ms", "artist", "track", "skipped", "country"]


def read_spotify_dir(directory: Path) -> list[dict]:
    """Lit tous les fichiers Streaming_History_Audio_*.json (ignore les vidéos)."""
    files = sorted(directory.glob("Streaming_History_Audio_*.json"))
    if not files:
        raise FileNotFoundError(f"Aucun fichier Streaming_History_Audio_*.json dans {directory}")
    records: list[dict] = []
    for file in files:
        with file.open(encoding="utf-8") as handle:
            records.extend(json.load(handle))
    return records


def load_plays(records: list[dict]) -> pd.DataFrame:
    """Écoutes musicales triées par début.

    `ts` est l'heure de FIN de lecture (UTC) : début = ts − ms_played.
    Seules les colonnes utiles sont conservées (jamais ip_addr ni identifiants).
    """
    if not records:
        return pd.DataFrame({c: pd.Series(dtype="object") for c in COLUMNS})
    raw = pd.DataFrame.from_records(records)
    music = raw[raw["master_metadata_track_name"].notna() & (raw["ms_played"] > 0)]
    end = pd.to_datetime(music["ts"], utc=True).dt.as_unit("ns")
    plays = pd.DataFrame(
        {
            "start": end - pd.to_timedelta(music["ms_played"], unit="ms"),
            "end": end,
            "ms": music["ms_played"].astype("int64"),
            "artist": music["master_metadata_album_artist_name"].fillna("Inconnu"),
            "track": music["master_metadata_track_name"],
            "skipped": music["skipped"].fillna(False).astype(bool),
            "country": music["conn_country"].fillna("ZZ"),
        }
    )
    return plays.sort_values("start", kind="stable").reset_index(drop=True)
