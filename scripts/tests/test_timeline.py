import json

import pandas as pd
import pytest

from bande_son_data.timeline import parse_segments, read_timeline


def test_parses_visits_with_local_offset(make_visit):
    seg = parse_segments(
        [make_visit("2022-07-01T08:00:00.000+02:00", "2022-07-01T10:00:00.000+02:00", 44.9, 9.8, "Home")]
    )

    row = seg.visits.iloc[0]
    assert row["start"] == pd.Timestamp("2022-07-01T06:00:00Z")
    assert row["offset_min"] == 120
    assert (row["lat"], row["lng"], row["semantic"]) == (44.9, 9.8, "Home")
    assert "placeID" not in seg.visits.columns


def test_parses_activities_and_normalises_modes(make_activity):
    raw = [
        make_activity(
            "2022-07-01T08:00:00+02:00", "2022-07-01T08:30:00+02:00", "in passenger vehicle", (44.9, 9.8), (45.0, 9.9)
        ),
        make_activity("2022-07-01T09:00:00+02:00", "2022-07-01T09:30:00+02:00", "in subway", (44.9, 9.8), (45.0, 9.9)),
        make_activity("2022-07-01T10:00:00+02:00", "2022-07-01T10:30:00+02:00", "hovercraft", (44.9, 9.8), (45.0, 9.9)),
    ]

    seg = parse_segments(raw)

    assert list(seg.activities["mode"]) == ["car", "metro", "unknown"]
    assert seg.activities.iloc[0]["distance_m"] == 1000.0
    assert seg.activities.iloc[0]["elat"] == 45.0


def test_expands_timeline_paths_to_absolute_points(make_path):
    seg = parse_segments(
        [make_path("2022-07-01T08:00:00.000Z", "2022-07-01T10:00:00.000Z", [(44.9, 9.8, 5), (45.0, 9.9, 65)])]
    )

    assert list(seg.points["t"]) == [pd.Timestamp("2022-07-01T08:05:00Z"), pd.Timestamp("2022-07-01T09:05:00Z")]
    assert list(seg.points["lat"]) == [44.9, 45.0]


def test_ignores_memories_and_malformed_segments(make_visit):
    raw = [
        {"startTime": "2022-01-01T00:00:00Z", "endTime": "2022-01-02T00:00:00Z", "timelineMemory": {}},
        {"startTime": "2022-01-01T00:00:00Z", "endTime": "2022-01-02T00:00:00Z", "visit": {"topCandidate": {}}},
        make_visit("2022-01-01T00:00:00Z", "2022-01-01T01:00:00Z", 44.9, 9.8),
    ]

    seg = parse_segments(raw)

    assert len(seg.visits) == 1
    assert seg.activities.empty
    assert seg.points.empty


def test_only_keeps_top_level_visits(make_visit):
    raw = [
        make_visit("2022-01-01T00:00:00Z", "2022-01-01T05:00:00Z", 44.9, 9.8, level="1"),
        make_visit("2022-01-01T01:00:00Z", "2022-01-01T02:00:00Z", 44.9, 9.8, level="0"),
    ]

    assert len(parse_segments(raw).visits) == 1


def test_since_filter_drops_older_segments(make_visit):
    raw = [
        make_visit("2015-01-01T00:00:00Z", "2015-01-01T01:00:00Z", 44.9, 9.8),
        make_visit("2022-01-01T00:00:00Z", "2022-01-01T01:00:00Z", 44.9, 9.8),
    ]

    assert len(parse_segments(raw, since="2021-01-01").visits) == 1


@pytest.mark.parametrize("wrap", [lambda segs: {"semanticSegments": segs}, lambda segs: segs])
def test_reads_wrapped_and_bare_exports(tmp_path, make_visit, wrap):
    file = tmp_path / "Timeline.json"
    file.write_text(json.dumps(wrap([make_visit("2022-01-01T00:00:00Z", "2022-01-01T01:00:00Z", 44.9, 9.8)])))

    assert len(read_timeline(file)) == 1


def test_rejects_unknown_export_shape(tmp_path):
    file = tmp_path / "Timeline.json"
    file.write_text(json.dumps({"rawSignals": []}))

    with pytest.raises(TypeError):
        read_timeline(file)
