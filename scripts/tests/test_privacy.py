import numpy as np

from nocturne_data.geo import haversine_m
from nocturne_data.privacy import Center, in_cells, near_any, sensitive_cells, sensitive_centers
from nocturne_data.timeline import parse_segments


def _visits(make_visit, specs):
    raw = [
        make_visit(f"2022-01-{i + 1:02d}T00:00:00Z", f"2022-01-{i + 1:02d}T01:00:00Z", lat, lng, semantic)
        for i, (lat, lng, semantic) in enumerate(specs)
    ]
    return parse_segments(raw).visits


def test_detects_home_and_work_clusters_above_threshold(make_visit):
    specs = [(46.9801, 6.8701, "Inferred Home")] * 6 + [(47.06, 6.74, "Inferred Work")] * 5 + [(46.5, 6.5, "Home")]
    centers = sensitive_centers(_visits(make_visit, specs), min_visits=5)

    kinds = sorted(c.kind for c in centers)
    assert kinds == ["home", "work"]
    home = next(c for c in centers if c.kind == "home")
    assert abs(home.lat - 46.9801) < 1e-6


def test_even_rare_home_or_work_visits_are_sensitive_by_default(make_visit):
    centers = sensitive_centers(_visits(make_visit, [(46.5, 6.5, "Home")]))
    assert [c.kind for c in centers] == ["home"]


def test_sensitive_cells_cover_the_3x3_block_around_each_centre():
    cells = sensitive_cells([Center(47.0049, 7.0051, "home")], step=0.01, ring=1)
    assert len(cells) == 9
    assert (4700, 700) in cells and (4699, 699) in cells and (4701, 701) in cells


def test_in_cells_masks_points_inside_the_block_only():
    cells = sensitive_cells([Center(47.005, 7.005, "home")], step=0.01, ring=1)
    lats = np.array([47.005, 46.991, 47.025, 47.0])
    lngs = np.array([7.005, 6.999, 7.005, 7.03])
    assert list(in_cells(lats, lngs, cells, 0.01)) == [True, True, False, False]


def test_block_boundary_does_not_reveal_the_centre():
    """Deux domiciles différents dans la même cellule produisent exactement le même masque."""
    probe_lat, probe_lng = np.meshgrid(np.linspace(46.95, 47.06, 60), np.linspace(6.95, 7.06, 60))
    a = in_cells(probe_lat.ravel(), probe_lng.ravel(), sensitive_cells([Center(47.001, 7.001, "home")], 0.01, 1), 0.01)
    b = in_cells(probe_lat.ravel(), probe_lng.ravel(), sensitive_cells([Center(47.009, 7.008, "home")], 0.01, 1), 0.01)
    assert (a == b).all()


def test_kept_points_are_at_least_one_cell_away_from_the_centre():
    centre = Center(47.0051, 7.0049, "home")
    cells = sensitive_cells([centre], 0.01, 1)
    lat, lng = np.meshgrid(np.linspace(46.97, 47.04, 80), np.linspace(6.97, 7.04, 80))
    kept = ~in_cells(lat.ravel(), lng.ravel(), cells, 0.01)
    assert haversine_m(lat.ravel()[kept], lng.ravel()[kept], centre.lat, centre.lng).min() > 700


def test_ignores_non_sensitive_semantics(make_visit):
    specs = [(46.98, 6.87, "Unknown")] * 10
    assert sensitive_centers(_visits(make_visit, specs), min_visits=5) == []


def test_near_any_flags_points_within_radius():
    centers = [Center(46.98, 6.87, "home")]
    lats = np.array([46.98, 46.983, 47.1])
    lngs = np.array([6.87, 6.87, 6.87])

    assert list(near_any(lats, lngs, centers, 500)) == [True, True, False]


def test_near_any_without_centers_is_all_false():
    assert list(near_any(np.array([1.0]), np.array([1.0]), [], 500)) == [False]


def test_in_cells_without_sensitive_place_masks_nothing():
    assert list(in_cells(np.array([47.0, 46.5]), np.array([7.0, 6.5]), set())) == [False, False]
