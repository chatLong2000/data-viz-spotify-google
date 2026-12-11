import math

import numpy as np
import pytest

from bande_son_data.geo import haversine_m, interpolate_great_circle, parse_geo, parse_offset_minutes, snap


def test_parse_geo_returns_lat_lng_floats():
    assert parse_geo("geo:44.966091,9.861174") == (44.966091, 9.861174)


def test_parse_geo_rejects_malformed_strings():
    with pytest.raises(ValueError):
        parse_geo("44.9,9.8")
    with pytest.raises(ValueError):
        parse_geo("geo:abc")


def test_parse_offset_minutes_handles_utc_and_signed_offsets():
    assert parse_offset_minutes("2022-01-01T10:00:00.000Z") == 0
    assert parse_offset_minutes("2022-07-01T10:00:00.000+02:00") == 120
    assert parse_offset_minutes("2025-07-01T10:00:00.000-04:00") == -240
    assert parse_offset_minutes("2022-07-01T10:00:00+05:30") == 330


def test_haversine_is_zero_for_same_point_and_matches_known_distance():
    assert haversine_m(44.9, 9.8, 44.9, 9.8) == pytest.approx(0)
    # 1 degré de latitude ≈ 111.2 km
    assert haversine_m(44.0, 9.8, 45.0, 9.8) == pytest.approx(111_195, rel=1e-3)


def test_haversine_is_vectorised():
    lats = np.array([44.0, 45.0])
    result = haversine_m(lats, np.array([9.8, 9.8]), 44.0, 9.8)
    assert result.shape == (2,)
    assert result[0] == pytest.approx(0)


def test_snap_returns_cell_centre():
    lat, lng = snap(44.9661, 9.8612, 0.01, 0.01)
    assert lat == pytest.approx(44.965)
    assert lng == pytest.approx(9.865)


def test_snap_is_stable_for_points_in_same_cell():
    assert snap(44.9612, 9.8611, 0.01, 0.01) == snap(44.9688, 9.8699, 0.01, 0.01)


def test_great_circle_interpolation_keeps_endpoints():
    points = interpolate_great_circle((44.2, 9.1), (10.8, 106.7), 8)
    assert len(points) == 8
    assert points[0] == pytest.approx((44.2, 9.1))
    assert points[-1] == pytest.approx((10.8, 106.7))
    assert all(not math.isnan(lat) for lat, _ in points)


def test_great_circle_between_identical_points_repeats_the_point():
    assert interpolate_great_circle((44.2, 9.1), (44.2, 9.1), 3) == [(44.2, 9.1)] * 3
