import json

import pandas as pd
import pytest

from bande_son_data.spotify import load_plays, read_spotify_dir


def test_start_is_end_minus_ms_played(make_spotify):
    plays = load_plays([make_spotify("2022-01-01T10:03:00Z", 180_000)])

    assert plays.loc[0, "end"] == pd.Timestamp("2022-01-01T10:03:00Z")
    assert plays.loc[0, "start"] == pd.Timestamp("2022-01-01T10:00:00Z")


def test_drops_podcasts_and_zero_length_plays(make_spotify):
    records = [
        make_spotify("2022-01-01T10:00:00Z", 1000),
        make_spotify("2022-01-01T11:00:00Z", 0),
        {**make_spotify("2022-01-01T12:00:00Z", 5000), "master_metadata_track_name": None},
    ]

    assert len(load_plays(records)) == 1


def test_never_keeps_sensitive_fields(make_spotify):
    plays = load_plays([make_spotify("2022-01-01T10:00:00Z", 1000)])

    assert "ip_addr" not in plays.columns
    assert set(plays.columns) == {"start", "end", "ms", "artist", "track", "skipped", "country"}


def test_sorted_by_start_and_skipped_is_boolean(make_spotify):
    records = [
        make_spotify("2022-01-02T10:00:00Z", 1000, skipped=None),
        make_spotify("2022-01-01T10:00:00Z", 1000, skipped=True),
    ]

    plays = load_plays(records)

    assert list(plays["skipped"]) == [True, False]
    assert plays["start"].is_monotonic_increasing


def test_empty_input_gives_empty_frame():
    assert load_plays([]).empty


def test_reads_only_audio_history_files(tmp_path, make_spotify):
    (tmp_path / "Streaming_History_Audio_2022.json").write_text(
        json.dumps([make_spotify("2022-01-01T10:00:00Z", 1000)])
    )
    (tmp_path / "Streaming_History_Video_2022.json").write_text(
        json.dumps([make_spotify("2022-01-01T11:00:00Z", 1000)])
    )

    assert len(read_spotify_dir(tmp_path)) == 1


def test_missing_audio_files_raise(tmp_path):
    with pytest.raises(FileNotFoundError):
        read_spotify_dir(tmp_path)
