"""Tests for offline Vietnam region lookup table in docs/regions.js."""

from __future__ import annotations

import json
import math
from pathlib import Path
import re
import unittest

REGIONS_JS_PATH = Path(__file__).resolve().parent.parent / "docs" / "regions.js"


def load_locations_from_js() -> list[dict]:
    content = REGIONS_JS_PATH.read_text(encoding="utf-8")
    match = re.search(
        r"const\s+VIETNAM_LOCATIONS\s*=\s*(\[\s*\{.*?\}\s*\]);",
        content,
        flags=re.DOTALL,
    )
    if not match:
        raise AssertionError("Could not extract VIETNAM_LOCATIONS JSON array from docs/regions.js")
    return json.loads(match.group(1))


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def resolve_location(locations: list[dict], lat: float, lon: float) -> dict:
    if lat < 7.5 or lat > 23.8 or lon < 101.8 or lon > 115.5:
        return {
            "outOfRange": True,
            "name": "Ngoài Việt Nam",
            "region": 1,
            "isIsland": False,
        }

    nearest_island = None
    nearest_island_dist = float("inf")
    nearest_mainland = None
    nearest_mainland_dist = float("inf")

    for loc in locations:
        dist = haversine_km(lat, lon, loc["lat"], loc["lon"])
        if loc["isIsland"]:
            if dist < nearest_island_dist:
                nearest_island_dist = dist
                nearest_island = loc
        elif dist < nearest_mainland_dist:
            nearest_mainland_dist = dist
            nearest_mainland = loc

    if nearest_island is not None and nearest_island_dist <= 28.0:
        return {
            "name": nearest_island["name"],
            "region": 2,
            "isIsland": True,
            "outOfRange": False,
        }

    assert nearest_mainland is not None
    return {
        "name": nearest_mainland["name"],
        "region": nearest_mainland["region"],
        "isIsland": False,
        "outOfRange": False,
    }


class TestVietnamRegions(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.locations = load_locations_from_js()

    def test_locations_structure_and_bounds(self) -> None:
        self.assertGreaterEqual(len(self.locations), 68)
        for loc in self.locations:
            self.assertIn("name", loc)
            self.assertIn(loc["region"], (1, 2))
            self.assertIsInstance(loc["isIsland"], bool)
            self.assertGreaterEqual(loc["lat"], 7.5)
            self.assertLessEqual(loc["lat"], 23.8)
            self.assertGreaterEqual(loc["lon"], 101.8)
            self.assertLessEqual(loc["lon"], 115.5)
            if loc["isIsland"]:
                self.assertEqual(loc["region"], 2)

    def test_real_world_coordinates(self) -> None:
        cases = [
            ((21.0285, 105.8542), 1, "Hà Nội"),
            ((10.7769, 106.7009), 1, "TP. Hồ Chí Minh"),
            ((20.8449, 106.6881), 1, "Hải Phòng"),
            ((16.0544, 108.2022), 1, "Đà Nẵng"),
            ((21.3227, 105.4020), 2, "Phú Thọ"),
            ((20.4388, 106.1621), 2, "Nam Định"),
            ((22.3364, 103.8438), 2, "Lào Cai"),
            ((10.2899, 103.9840), 2, "Phú Quốc"),
            ((8.6833, 106.6000), 2, "Côn Đảo"),
            ((20.7270, 107.0480), 2, "Cát Bà"),
        ]
        for (lat, lon), expected_region, expected_name in cases:
            with self.subTest(expected_name=expected_name):
                res = resolve_location(self.locations, lat, lon)
                self.assertFalse(res["outOfRange"])
                self.assertEqual(res["region"], expected_region)
                self.assertEqual(res["name"], expected_name)

    def test_out_of_vietnam_bounds(self) -> None:
        res = resolve_location(self.locations, 35.6762, 139.6503)  # Tokyo
        self.assertTrue(res["outOfRange"])
        self.assertEqual(res["region"], 1)


if __name__ == "__main__":
    unittest.main()
