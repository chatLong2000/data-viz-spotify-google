import pandas as pd

from bande_son_data.join import assign_context, local_minutes
from bande_son_data.spotify import load_plays
from bande_son_data.timeline import parse_segments


def _setup(make_spotify, make_visit, make_activity, plays):
    seg = parse_segments(
        [
            make_visit("2022-07-01T08:00:00+02:00", "2022-07-01T09:00:00+02:00", 44.9, 9.8),
            make_activity(
                "2022-07-01T09:00:00+02:00", "2022-07-01T09:30:00+02:00", "walking", (44.9, 9.8), (45.0, 9.9)
            ),
        ]
    )
    return load_plays(plays), seg


def test_play_inside_visit_gets_visit_context(make_spotify, make_visit, make_activity):
    # écoute 06:10Z–06:13Z = 08:10–08:13 locale -> dans la visite
    plays, seg = _setup(make_spotify, make_visit, make_activity, [make_spotify("2022-07-01T06:13:00Z", 180_000)])

    ctx = assign_context(plays, seg.visits, seg.activities)

    assert ctx.loc[0, "ctx"] == "visit"
    assert ctx.loc[0, "seg"] == 0
    assert ctx.loc[0, "offset_min"] == 120


def test_play_is_matched_by_its_midpoint_not_its_end(make_spotify, make_visit, make_activity):
    # 06:50Z–07:02Z : fin dans l'activité, milieu (06:56Z) dans la visite
    plays, seg = _setup(make_spotify, make_visit, make_activity, [make_spotify("2022-07-01T07:02:00Z", 720_000)])

    assert assign_context(plays, seg.visits, seg.activities).loc[0, "ctx"] == "visit"


def test_play_during_activity_gets_activity_context(make_spotify, make_visit, make_activity):
    plays, seg = _setup(make_spotify, make_visit, make_activity, [make_spotify("2022-07-01T07:15:00Z", 120_000)])

    ctx = assign_context(plays, seg.visits, seg.activities)

    assert ctx.loc[0, "ctx"] == "activity"
    assert ctx.loc[0, "seg"] == 0


def test_play_outside_any_segment_has_no_context(make_spotify, make_visit, make_activity):
    plays, seg = _setup(make_spotify, make_visit, make_activity, [make_spotify("2023-01-01T07:15:00Z", 120_000)])

    ctx = assign_context(plays, seg.visits, seg.activities)

    assert ctx.loc[0, "ctx"] == "none"
    assert ctx.loc[0, "seg"] == -1
    assert pd.isna(ctx.loc[0, "offset_min"])


def test_activity_has_priority_over_overlapping_visit(make_spotify, make_visit, make_activity):
    seg = parse_segments(
        [
            make_visit("2022-07-01T08:00:00+02:00", "2022-07-01T12:00:00+02:00", 44.9, 9.8),
            make_activity(
                "2022-07-01T09:00:00+02:00", "2022-07-01T09:30:00+02:00", "walking", (44.9, 9.8), (45.0, 9.9)
            ),
        ]
    )
    plays = load_plays([make_spotify("2022-07-01T07:15:00Z", 120_000)])

    assert assign_context(plays, seg.visits, seg.activities).loc[0, "ctx"] == "activity"


def test_assign_context_does_not_mutate_input(make_spotify, make_visit, make_activity):
    plays, seg = _setup(make_spotify, make_visit, make_activity, [make_spotify("2022-07-01T06:13:00Z", 180_000)])
    before = plays.copy()

    assign_context(plays, seg.visits, seg.activities)

    pd.testing.assert_frame_equal(plays, before)


def test_local_minutes_use_segment_offset_then_country_timezone(make_spotify):
    # load_plays trie par début : l'ordre ci-dessous est déjà chronologique
    plays = load_plays(
        [
            make_spotify("2022-01-01T10:00:00Z", 60_000, country="CH"),
            make_spotify("2022-01-02T10:00:00Z", 60_000, country="CH"),
            make_spotify("2022-07-01T10:00:00Z", 60_000, country="VN"),
        ]
    )
    plays = plays.assign(offset_min=[300.0, None, None])

    minutes = local_minutes(plays)

    utc_min = plays["start"].astype("int64") // 60_000_000_000
    assert list(minutes - utc_min) == [300, 60, 420]


def test_local_minutes_are_absolute_unix_minutes(make_spotify):
    # garde-fou contre la résolution implicite (µs) des dates pandas 3
    plays = load_plays([make_spotify("2022-07-01T10:01:00Z", 60_000)]).assign(offset_min=[120.0])

    expected = int(pd.Timestamp("2022-07-01T12:00:00").timestamp() // 60)
    assert local_minutes(plays).iloc[0] == expected


def test_local_minutes_empty_frame():
    assert len(local_minutes(load_plays([]).assign(offset_min=[]))) == 0


def test_without_timeline_every_play_has_no_context(make_spotify):
    plays = load_plays([make_spotify("2022-07-01T07:15:00Z", 120_000)])
    empty = parse_segments([])

    ctx = assign_context(plays, empty.visits, empty.activities)

    assert list(ctx["ctx"]) == ["none"]
    assert list(ctx["seg"]) == [-1]
