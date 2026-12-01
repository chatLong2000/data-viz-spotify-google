"""Test d'intégration : du dossier data/ synthétique aux JSON du front."""

import json

from build_data import build

HOME = (44.98012, 9.87013)


def _write(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")


def _dataset(tmp_path, make_spotify, make_visit, make_activity, make_path):
    home_visits = [
        make_visit(f"2022-07-{d:02d}T00:00:00+02:00", f"2022-07-{d:02d}T07:00:00+02:00", *HOME, "Inferred Home")
        for d in range(1, 8)
    ]
    timeline = [
        *home_visits,
        make_activity("2022-07-01T07:00:00+02:00", "2022-07-01T07:30:00+02:00", "cycling", HOME, (45.05, 9.95)),
        make_path("2022-07-01T05:00:00Z", "2022-07-01T06:00:00Z", [(45.02, 9.91, 15)]),
        make_visit("2022-07-01T07:30:00+02:00", "2022-07-01T12:00:00+02:00", 45.05, 9.95),
    ]
    spotify = [
        make_spotify("2022-06-30T22:30:00Z", 200_000, artist="Nuit"),
        make_spotify("2022-07-01T05:10:00Z", 240_000, artist="Vélo", track="Roue"),
        make_spotify("2022-07-01T07:00:00Z", 30_000, artist="Bureau", skipped=True),
        make_spotify("2022-08-01T12:00:00Z", 100_000, artist="Ailleurs", country="VN"),
    ]
    _write(tmp_path / "data/google/Timeline.json", timeline)
    _write(tmp_path / "data/Spotify Extended Streaming History/Streaming_History_Audio_2022.json", spotify)
    return tmp_path / "data", tmp_path / "out"


def test_build_writes_all_files_with_expected_shape(tmp_path, make_spotify, make_visit, make_activity, make_path):
    data_dir, out_dir = _dataset(tmp_path, make_spotify, make_visit, make_activity, make_path)

    summary = build(data_dir, out_dir, since="2021-01-01", min_sensitive_visits=5)

    meta = json.loads((out_dir / "meta.json").read_text())
    plays = json.loads((out_dir / "plays.json").read_text())
    places = json.loads((out_dir / "places.json").read_text())
    trips = json.loads((out_dir / "trips.json").read_text())
    assert summary["plays"] == 4
    assert len(plays["t"]) == 4
    assert meta["modes"][trips[0]["mode"]] == "bike"
    assert "Vélo" in meta["artists"]
    assert any(p["kind"] == "home" for p in places)
    assert meta["matchRate"] > 0


def test_build_without_any_visit_does_not_crash(tmp_path, make_spotify, make_activity):
    data = tmp_path / "data"
    (data / "google").mkdir(parents=True)
    (data / "Spotify Extended Streaming History").mkdir()
    (data / "google/Timeline.json").write_text("[]")
    (data / "Spotify Extended Streaming History/Streaming_History_Audio_2022.json").write_text(
        json.dumps([make_spotify("2022-07-01T05:10:00Z", 240_000)])
    )

    summary = build(data, tmp_path / "out", since="2021-01-01")

    assert summary["places"] == 0
    assert json.loads((tmp_path / "out/meta.json").read_text())["journeys"] == []


def test_build_output_never_contains_raw_sensitive_values(tmp_path, make_spotify, make_visit, make_activity, make_path):
    data_dir, out_dir = _dataset(tmp_path, make_spotify, make_visit, make_activity, make_path)

    build(data_dir, out_dir, since="2021-01-01", min_sensitive_visits=5)

    dump = "".join(f.read_text() for f in out_dir.glob("*.json"))
    assert "10.0.0.1" not in dump
    assert "ChIJ" not in dump
    assert "44.9801" not in dump
    assert "9.8701" not in dump
