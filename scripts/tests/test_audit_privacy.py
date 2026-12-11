import json

from audit_privacy import audit, check_places, check_text, check_trips
from bande_son_data.privacy import Center

HOME = Center(45.0049, 10.0049, "home")


def test_trip_vertex_inside_masked_cells_is_reported():
    trips = [{"path": [10.005, 45.006, 10.2, 45.2]}]
    problems = check_trips(trips, [HOME])
    assert any("cellule masquée" in p for p in problems)
    assert any("lieu sensible" in p for p in problems)


def test_trips_far_from_sensitive_places_pass():
    assert check_trips([{"path": [10.2, 45.2, 10.3, 45.3]}], [HOME]) == []


def test_places_must_be_on_the_blur_grid_and_outside_masked_cells():
    assert check_places([{"kind": "home", "lat": 45.005, "lng": 10.005}], [HOME]) == []
    assert check_places([{"kind": "home", "lat": 45.0049, "lng": 10.0049}], [HOME])
    assert check_places([{"kind": "place", "lat": 45.011, "lng": 10.0045}], [HOME])


def test_ip_detection_uses_boundaries():
    assert check_text('{"v":"1.2.3.4"}', {"1.2.3.4"})
    assert check_text("version 11.2.3.45", {"1.2.3.4"}) == []
    assert check_text("ChIJabc", set())


def test_audit_scans_every_file_and_flags_suspicious_keys(tmp_path):
    (tmp_path / "plays.json").write_text(json.dumps({"ip_addr": ["x"]}))
    (tmp_path / "bundle.js.map").write_text("10.0.0.9")

    problems = audit(tmp_path, [HOME], {"10.0.0.9"})

    assert any("clés suspectes" in p for p in problems)
    assert any("adresse(s) IP" in p for p in problems)
