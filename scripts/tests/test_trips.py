import numpy as np
import pytest

from nocturne_data.join import assign_context
from nocturne_data.privacy import Center
from nocturne_data.spotify import load_plays
from nocturne_data.timeline import parse_segments
from nocturne_data.trips import build_trips


def _scenario(make_spotify, make_activity, make_path, mode="walking", plays=(), extra=()):
    seg = parse_segments(
        [
            make_activity("2022-07-01T08:00:00+02:00", "2022-07-01T08:30:00+02:00", mode, (47.00, 7.00), (47.10, 7.10)),
            make_path("2022-07-01T06:00:00Z", "2022-07-01T08:00:00Z", [(47.05, 7.05, 15), (48.0, 8.0, 90)]),
            *extra,
        ]
    )
    played = assign_context(load_plays(list(plays)), seg.visits, seg.activities)
    return seg, played


def test_builds_path_from_endpoints_and_gps_points_inside_interval(make_spotify, make_activity, make_path):
    seg, played = _scenario(make_spotify, make_activity, make_path)

    trips, play_trip = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), [])

    assert len(trips) == 1
    trip = trips[0]
    assert trip["mode"] == "walk"
    # départ, point GPS à +15 min, arrivée (le point à +90 min est hors intervalle)
    assert trip["path"] == [7.0, 47.0, 7.05, 47.05, 7.1, 47.1]
    assert trip["ts"] == [0, 900, 1800]
    assert trip["t0"] == int(np.datetime64("2022-07-01T08:00", "m").astype(int))
    assert trip["a"] == [-1, -1, -1]
    assert len(play_trip) == 0


def test_inserts_track_boundaries_and_colours_vertices_by_artist(make_spotify, make_activity, make_path):
    # écoute 06:05Z–06:10Z = 5 à 10 min après le départ
    plays = [make_spotify("2022-07-01T06:10:00Z", 300_000, artist="X")]
    seg, played = _scenario(make_spotify, make_activity, make_path, plays=plays)

    trips, play_trip = build_trips(seg.activities, seg.points, played, np.array([7]), [])

    trip = trips[0]
    assert trip["ts"] == [0, 300, 600, 900, 1800]
    assert trip["a"] == [-1, 7, 7, -1, -1]
    lng, lat = trip["path"][2:4]
    assert lat == pytest.approx(47.0 + 0.05 * 300 / 900, abs=1e-4)
    assert lng == pytest.approx(7.0 + 0.05 * 300 / 900, abs=1e-4)
    assert list(play_trip) == [0]


def test_vertices_near_sensitive_places_are_removed(make_spotify, make_activity, make_path):
    seg, played = _scenario(make_spotify, make_activity, make_path)

    trips, _ = build_trips(
        seg.activities, seg.points, played, np.array([], dtype=int), [Center(47.0049, 7.0049, "home")]
    )

    # le départ (dans le bloc de cellules du domicile) disparaît
    assert trips[0]["path"][:2] == [7.05, 47.05]
    assert len(trips[0]["ts"]) == 2


def test_masking_applies_to_exported_rounded_coordinates(make_spotify, make_activity, make_path):
    # bloc du domicile : lat [46.99, 47.02) ; 46.98996 est dehors mais s'exporte 46.99 (dedans) -> doit disparaître
    edge = make_activity(
        "2022-07-02T08:00:00+02:00", "2022-07-02T08:30:00+02:00", "walking", (46.98996, 7.005), (46.9, 7.005)
    )
    seg = parse_segments([edge, make_path("2022-07-02T06:00:00Z", "2022-07-02T07:00:00Z", [(46.95, 7.005, 15)])])
    played = assign_context(load_plays([]), seg.visits, seg.activities)

    trips, _ = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), [Center(47.005, 7.005, "home")])

    lats = trips[0]["path"][1::2]
    assert 46.99 not in lats


def test_vertex_times_are_relative_to_the_exported_minute(make_spotify, make_activity, make_path):
    # départ à 08:00:30 : t0 est la minute 08:00, donc le premier sommet est à +30 s (pas 0)
    act = make_activity("2022-07-03T08:00:30+02:00", "2022-07-03T08:10:30+02:00", "walking", (47.3, 7.3), (47.4, 7.4))
    seg = parse_segments([act])
    played = assign_context(load_plays([]), seg.visits, seg.activities)

    trips, _ = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), [])

    assert trips[0]["t0"] == int(np.datetime64("2022-07-03T08:00", "m").astype(int))
    assert trips[0]["ts"] == [30, 630]


def test_trip_fully_inside_sensitive_zone_is_dropped(make_spotify, make_activity, make_path):
    seg, played = _scenario(make_spotify, make_activity, make_path)
    centers = [Center(47.0, 7.0, "home"), Center(47.05, 7.05, "home"), Center(47.1, 7.1, "work")]

    trips, _ = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), centers)

    assert trips == []


def test_flights_follow_a_great_circle(make_spotify, make_activity, make_path):
    seg, played = _scenario(make_spotify, make_activity, make_path, mode="flying")

    trips, _ = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), [], flight_points=10)

    assert trips[0]["mode"] == "plane"
    assert len(trips[0]["ts"]) == 10


def test_implausibly_long_activities_are_skipped(make_spotify, make_activity, make_path):
    long = make_activity("2022-07-02T08:00:00+02:00", "2022-07-03T09:00:00+02:00", "walking", (47.0, 7.0), (47.1, 7.1))
    seg, played = _scenario(make_spotify, make_activity, make_path, extra=[long])

    trips, _ = build_trips(seg.activities, seg.points, played, np.array([], dtype=int), [], max_hours=12)

    assert len(trips) == 1
