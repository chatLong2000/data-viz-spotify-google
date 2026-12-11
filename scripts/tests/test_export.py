import json

import numpy as np
import pandas as pd
import pytest

from bande_son_data.export import (
    artist_index,
    coverage_by_day,
    encode_plays,
    track_index,
    write_json,
)
from bande_son_data.spotify import load_plays
from bande_son_data.timeline import parse_segments


def test_artist_index_ranks_by_total_listening_time(make_spotify):
    plays = load_plays(
        [
            make_spotify("2022-01-01T10:00:00Z", 1000, artist="B"),
            make_spotify("2022-01-01T11:00:00Z", 5000, artist="A"),
            make_spotify("2022-01-01T12:00:00Z", 1000, artist="B"),
        ]
    )

    names, ids = artist_index(plays)

    assert names == ["A", "B"]
    assert list(ids) == [1, 0, 1]


def test_track_index_keeps_artist_reference(make_spotify):
    plays = load_plays(
        [
            make_spotify("2022-01-01T10:00:00Z", 1000, artist="B", track="t1"),
            make_spotify("2022-01-01T11:00:00Z", 5000, artist="A", track="t2"),
        ]
    )
    _, artist_ids = artist_index(plays)

    tracks, ids = track_index(plays, artist_ids)

    assert tracks == [["t2", 0], ["t1", 1]]
    assert list(ids) == [1, 0]


def test_encode_plays_delta_encodes_sorted_local_time():
    columns = encode_plays(
        local_min=np.array([100, 90, 130]),
        seconds=np.array([10.4, 20.6, 30]),
        artist=np.array([0, 1, 2]),
        track=np.array([5, 6, 7]),
        skipped=np.array([True, False, False]),
        place=np.array([-1, 3, -1]),
        mode=np.array([-1, -1, 2]),
        trip=np.array([-1, -1, 4]),
    )

    assert columns["t0"] == 90
    assert columns["t"] == [0, 10, 30]
    assert columns["d"] == [21, 10, 30]
    assert columns["a"] == [1, 0, 2]
    assert columns["s"] == [0, 1, 0]
    assert columns["p"] == [3, -1, -1]
    assert columns["r"] == [-1, -1, 4]


def test_encode_plays_empty():
    empty = np.array([], dtype=int)
    columns = encode_plays(empty, empty, empty, empty, empty.astype(bool), empty, empty, empty)
    assert columns["t"] == []


def test_coverage_splits_segments_across_local_midnight(make_visit):
    visits = parse_segments(
        [
            make_visit("2022-07-01T22:00:00+02:00", "2022-07-02T03:00:00+02:00", 44.9, 9.8),
        ]
    ).visits
    empty = visits.iloc[0:0]

    days = coverage_by_day(visits, empty, pd.Timestamp("2022-07-01").date(), pd.Timestamp("2022-07-03").date())

    assert days == pytest.approx([2.0, 3.0, 0.0])


def test_write_json_is_compact_and_utf8(tmp_path):
    target = tmp_path / "out" / "x.json"
    write_json(target, {"é": [1, 2]})
    text = target.read_text(encoding="utf-8")
    assert text == '{"é":[1,2]}'
    assert json.loads(text) == {"é": [1, 2]}
