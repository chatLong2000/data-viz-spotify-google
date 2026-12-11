from bande_son_data.timeline import parse_segments
from bande_son_data.travel import find_journeys, nearest_city

ORIGIN = (44.99, 9.90)


def test_nearest_city_names_known_destinations_and_falls_back():
    assert nearest_city(48.86, 2.34) == "Paris"
    assert nearest_city(21.03, 105.85) == "Hanoï"
    assert nearest_city(-60.0, -40.0) is None


def test_find_journeys_groups_far_days_and_lists_cities(make_visit):
    visits = parse_segments(
        [
            make_visit("2022-03-01T10:00:00+01:00", "2022-03-01T12:00:00+01:00", 44.99, 9.90),
            make_visit("2022-03-02T10:00:00+01:00", "2022-03-02T12:00:00+01:00", 48.86, 2.34),
            make_visit("2022-03-04T10:00:00+01:00", "2022-03-04T12:00:00+01:00", 48.85, 2.35),
            make_visit("2022-07-10T10:00:00+07:00", "2022-07-10T12:00:00+07:00", 21.03, 105.85),
            make_visit("2022-07-11T10:00:00+04:00", "2022-07-11T12:00:00+04:00", 25.0, 60.0),
            make_visit("2022-07-12T10:00:00+07:00", "2022-07-12T12:00:00+07:00", 13.75, 100.50),
        ]
    ).visits

    found = find_journeys(visits, ORIGIN, min_km=150, max_gap_days=3)

    assert [j["from"] for j in found] == ["2022-03-02", "2022-07-10"]
    assert found[0]["to"] == "2022-03-04"
    assert found[0]["days"] == 3
    assert found[0]["places"] == ["Paris"]
    assert found[1]["places"] == ["Hanoï", "Bangkok"]
    assert found[1]["km"] > 8500
    # emprise arrondie vers l'extérieur au dixième de degré (jamais un point précis)
    assert found[0]["bbox"] == [2.3, 48.8, 2.4, 48.9]
    west, south, east, north = found[1]["bbox"]
    assert west < 100.6 and east > 105.8 and south < 13.8 and north > 21.0


def test_find_journeys_without_far_visits(make_visit):
    visits = parse_segments(
        [
            make_visit("2022-03-01T10:00:00+01:00", "2022-03-01T12:00:00+01:00", 44.99, 9.90),
        ]
    ).visits

    assert find_journeys(visits, ORIGIN) == []


def test_no_visit_at_all_gives_no_journey():
    assert find_journeys(parse_segments([]).visits, ORIGIN) == []
