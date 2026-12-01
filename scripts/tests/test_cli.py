"""Points d'entrée en ligne de commande : génération puis audit."""

import audit_privacy
import build_data

from .test_build_data import _dataset


def _built(tmp_path, make_spotify, make_visit, make_activity, make_path):
    data_dir, out_dir = _dataset(tmp_path, make_spotify, make_visit, make_activity, make_path)
    args = ["--data", str(data_dir), "--out", str(out_dir), "--since", "2021-01-01"]
    return data_dir, out_dir, build_data.main(args)


def test_build_main_writes_the_four_files(tmp_path, make_spotify, make_visit, make_activity, make_path):
    _, out_dir, code = _built(tmp_path, make_spotify, make_visit, make_activity, make_path)

    assert code == 0
    assert sorted(f.name for f in out_dir.glob("*.json")) == ["meta.json", "places.json", "plays.json", "trips.json"]


def test_build_main_fails_cleanly_without_exports(tmp_path):
    assert build_data.main(["--data", str(tmp_path), "--out", str(tmp_path / "out")]) == 1


def test_audit_main_passes_on_generated_files(tmp_path, make_spotify, make_visit, make_activity, make_path):
    data_dir, out_dir, _ = _built(tmp_path, make_spotify, make_visit, make_activity, make_path)
    args = ["--data", str(data_dir), "--since", "2021-01-01", "--target", str(out_dir)]

    assert audit_privacy.main([*args, "--target", str(tmp_path / "absent")]) == 0


def test_audit_main_fails_when_an_ip_leaks(tmp_path, make_spotify, make_visit, make_activity, make_path):
    data_dir, out_dir, _ = _built(tmp_path, make_spotify, make_visit, make_activity, make_path)
    (out_dir / "debug.txt").write_text("10.0.0.1", encoding="utf-8")

    assert audit_privacy.main(["--data", str(data_dir), "--target", str(out_dir)]) == 1
