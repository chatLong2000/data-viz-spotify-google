"""Fabriques de données synthétiques (aucune donnée réelle dans les tests)."""

import pytest


def spotify_record(ts, ms, artist="A", track="T", skipped=False, country="CH", **extra):
    record = {
        "ts": ts,
        "ms_played": ms,
        "master_metadata_track_name": track,
        "master_metadata_album_artist_name": artist,
        "spotify_track_uri": f"spotify:track:{artist}-{track}",
        "skipped": skipped,
        "conn_country": country,
        "ip_addr": "10.0.0.1",
        "platform": "ios",
    }
    return {**record, **extra}


def visit(start, end, lat, lng, semantic="Unknown", level="0"):
    return {
        "startTime": start,
        "endTime": end,
        "visit": {
            "hierarchyLevel": level,
            "probability": "0.9",
            "topCandidate": {
                "semanticType": semantic,
                "placeID": "ChIJsecret",
                "placeLocation": f"geo:{lat},{lng}",
                "probability": "0.8",
            },
        },
    }


def activity(start, end, mode, a, b, distance="1000.0"):
    return {
        "startTime": start,
        "endTime": end,
        "activity": {
            "start": f"geo:{a[0]},{a[1]}",
            "end": f"geo:{b[0]},{b[1]}",
            "distanceMeters": distance,
            "topCandidate": {"type": mode, "probability": "0.9"},
        },
    }


def path(start, end, points):
    """points: liste de (lat, lng, minutes depuis start)."""
    return {
        "startTime": start,
        "endTime": end,
        "timelinePath": [
            {"point": f"geo:{lat},{lng}", "durationMinutesOffsetFromStartTime": str(minutes)}
            for lat, lng, minutes in points
        ],
    }


@pytest.fixture
def make_spotify():
    return spotify_record


@pytest.fixture
def make_visit():
    return visit


@pytest.fixture
def make_activity():
    return activity


@pytest.fixture
def make_path():
    return path
