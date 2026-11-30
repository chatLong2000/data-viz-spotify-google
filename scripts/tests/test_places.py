import pytest

from nocturne_data.places import build_places
from nocturne_data.privacy import Center
from nocturne_data.timeline import parse_segments

HOME = Center(46.9801, 6.8701, "home")


def _visits(make_visit, specs):
    raw = [make_visit(start, end, lat, lng) for start, end, lat, lng in specs]
    return parse_segments(raw).visits


def test_groups_nearby_visits_into_one_grid_cell(make_visit):
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T10:00:00Z", 47.10001, 6.90001),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 47.10050, 6.90050),
        ],
    )

    places, visit_place = build_places(visits, [])

    assert len(places) == 1
    assert places.loc[0, "hours"] == pytest.approx(3)
    assert places.loc[0, "visits"] == 2
    assert list(visit_place) == [0, 0]


def test_sensitive_visits_are_merged_and_blurred(make_visit):
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T10:00:00Z", 46.9801, 6.8701),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 46.9820, 6.8730),
            ("2022-01-03T08:00:00Z", "2022-01-03T09:00:00Z", 47.5, 7.5),
        ],
    )

    places, visit_place = build_places(visits, [HOME], blur_step=0.01)

    home = places[places["kind"] == "home"].iloc[0]
    assert home["visits"] == 2
    assert home["label"] == "Domicile"
    # floutée sur la grille de 0.01°, jamais la coordonnée exacte
    assert (home["lat"], home["lng"]) == (46.985, 6.875)
    assert visit_place[0] == visit_place[1] != visit_place[2]


def test_places_are_ranked_by_hours_and_ids_follow_rank(make_visit):
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T09:00:00Z", 47.5, 7.5),
            ("2022-01-02T08:00:00Z", "2022-01-02T12:00:00Z", 46.5, 6.5),
        ],
    )

    places, visit_place = build_places(visits, [])

    assert list(places["id"]) == [0, 1]
    assert places.loc[0, "hours"] == pytest.approx(4)
    assert list(visit_place) == [1, 0]


def test_numbered_labels_when_several_homes(make_visit):
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T12:00:00Z", 46.98, 6.87),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 46.99, 6.92),
        ],
    )
    centers = [Center(46.98, 6.87, "home"), Center(46.99, 6.92, "home")]

    places, _ = build_places(visits, centers)

    assert sorted(places["label"]) == ["Domicile", "Domicile 2"]


def test_sensitive_centres_sharing_a_blur_cell_become_one_place(make_visit):
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T12:00:00Z", 46.991, 6.931),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 46.998, 6.938),
        ],
    )
    centers = [Center(46.991, 6.931, "work"), Center(46.998, 6.938, "work")]

    places, visit_place = build_places(visits, centers)

    assert len(places) == 1
    assert list(visit_place) == [0, 0]


def test_any_visit_in_the_sensitive_block_is_merged_into_the_blurred_place(make_visit):
    # ~1,3 km du domicile, mais dans le bloc 3x3 de cellules : fusionné (pas de lieu « voisin » trahissant le domicile)
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T10:00:00Z", 46.9801, 6.8701),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 46.9715, 6.8615),
        ],
    )

    places, visit_place = build_places(visits, [HOME])

    assert len(places) == 1
    assert places.loc[0, "kind"] == "home"
    assert list(visit_place) == [0, 0]


def test_place_whose_exported_grid_point_falls_in_the_block_is_merged(make_visit):
    # bloc du domicile en longitude : [6.86, 6.89). 6.8901 est dehors en brut,
    # mais la grille de 0.003° l'accroche à 6.8895 — dedans : il doit être fusionné, pas publié.
    visits = _visits(
        make_visit,
        [
            ("2022-01-01T08:00:00Z", "2022-01-01T10:00:00Z", 46.9801, 6.8701),
            ("2022-01-02T08:00:00Z", "2022-01-02T09:00:00Z", 46.9801, 6.8901),
        ],
    )

    places, visit_place = build_places(visits, [HOME])

    assert list(places["kind"]) == ["home"]
    assert list(visit_place) == [0, 0]


def test_empty_visits(make_visit):
    places, visit_place = build_places(_visits(make_visit, []), [])
    assert places.empty
    assert len(visit_place) == 0
