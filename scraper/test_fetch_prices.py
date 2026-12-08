"""Unit tests for scraper/fetch_prices.py."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import fetch_prices  # noqa: E402

ICT = timezone(timedelta(hours=7))

TABLE_HTML_FIXTURE = """
<html>
<body>
  <div class="notice">Giá bán lẻ xăng dầu Petrolimex áp dụng từ 15:00 ngày 03/12/2026</div>
  <table class="tbl-price">
    <thead>
      <tr><th>Sản phẩm</th><th>Vùng 1</th><th>Vùng 2</th></tr>
    </thead>
    <tbody>
      <tr><td>Xăng E10 RON 95 - Mức 5</td><td>20.880</td><td>21.290</td></tr>
      <tr><td>Xăng E10 RON 95 - Mức 3</td><td>18.580</td><td>18.950</td></tr>
      <tr><td>Xăng E5 RON 92 - Mức 2</td><td>17.840</td><td>18.190</td></tr>
      <tr><td>Dầu DO 0,001S - Mức 5</td><td>26.880</td><td>27.410</td></tr>
    </tbody>
  </table>
</body>
</html>
"""

DIV_HTML_FIXTURE = """
<html>
<body>
  <p>Thông cáo điều chỉnh giá hiệu lực từ 15h00 ngày 10/12/2026</p>
  <div class="price-list">
    <div class="price-row">
      <div class="name">Xăng RON 95-V</div>
      <div class="r1">21.150 đ</div>
      <div class="r2">21.570 đ</div>
    </div>
    <div class="price-row">
      <div class="name">Xăng RON 95-III</div>
      <div class="r1">18.920 đ</div>
      <div class="r2">19.300 đ</div>
    </div>
    <div class="price-row">
      <div class="name">Xăng E5 RON 92-II</div>
      <div class="r1">18.100 đ</div>
      <div class="r2">18.460 đ</div>
    </div>
    <div class="price-row">
      <div class="name">Dầu DO 0,05S-II</div>
      <div class="r1">24.300 đ</div>
      <div class="r2">24.780 đ</div>
    </div>
  </div>
</body>
</html>
"""


class TestFetchPrices(unittest.TestCase):
    def test_parse_price_edge_cases(self) -> None:
        self.assertEqual(fetch_prices.parse_price("20.880"), 20880)
        self.assertEqual(fetch_prices.parse_price("20,880 đ"), 20880)
        self.assertEqual(fetch_prices.parse_price("18580 VNĐ"), 18580)
        self.assertEqual(fetch_prices.parse_price("26.880 đ/lít"), 26880)
        self.assertIsNone(fetch_prices.parse_price("999"))
        self.assertIsNone(fetch_prices.parse_price("120.000"))
        self.assertIsNone(fetch_prices.parse_price("abc"))
        self.assertIsNone(fetch_prices.parse_price("Xăng RON 95"))
        self.assertIsNone(fetch_prices.parse_price(""))

    def test_extract_effective_from(self) -> None:
        self.assertEqual(
            fetch_prices.extract_effective_from(TABLE_HTML_FIXTURE),
            "15:00 ngày 03/12/2026",
        )
        self.assertEqual(
            fetch_prices.extract_effective_from(DIV_HTML_FIXTURE),
            "15:00 ngày 10/12/2026",
        )

    def test_parse_prices_from_table_html(self) -> None:
        parsed = fetch_prices.parse_prices_from_html(TABLE_HTML_FIXTURE, "Petrolimex")
        self.assertEqual(parsed["source"], "Petrolimex")
        self.assertEqual(parsed["effective_from"], "15:00 ngày 03/12/2026")
        self.assertEqual(len(parsed["items"]), 4)
        self.assertEqual(parsed["items"][0]["id"], "xang-e10-ron-95-muc-5")
        self.assertEqual(parsed["items"][0]["region1"], 20880)
        self.assertEqual(parsed["items"][0]["region2"], 21290)
        self.assertEqual(parsed["items"][1]["short_name"], "RON 95-III")

    def test_parse_prices_from_div_html(self) -> None:
        parsed = fetch_prices.parse_prices_from_html(DIV_HTML_FIXTURE, "Petrolimex")
        self.assertEqual(parsed["effective_from"], "15:00 ngày 10/12/2026")
        self.assertEqual(len(parsed["items"]), 4)
        self.assertEqual(parsed["items"][1]["short_name"], "RON 95-III")
        self.assertEqual(parsed["items"][1]["region1"], 18920)
        self.assertEqual(parsed["items"][1]["region2"], 19300)

    def test_update_history_and_compute_diffs(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            history_path = Path(tmpdir) / "history.json"
            parsed_v1 = fetch_prices.parse_prices_from_html(TABLE_HTML_FIXTURE, "Petrolimex")

            # 1. First run: 1 history entry, diffs == 0
            latest1, hist1 = fetch_prices.update_history_and_compute_diffs(
                parsed_v1,
                history_path,
                now=datetime(2026, 12, 3, 15, 5, tzinfo=ICT),
            )
            history_path.write_text(json.dumps(hist1, ensure_ascii=False), encoding="utf-8")
            self.assertEqual(len(hist1), 1)
            self.assertEqual(latest1["items"][1]["diff_region1"], 0)
            self.assertEqual(latest1["items"][1]["diff_region2"], 0)

            # 2. Repeat run with identical prices: does NOT duplicate history
            latest2, hist2 = fetch_prices.update_history_and_compute_diffs(
                parsed_v1,
                history_path,
                now=datetime(2026, 12, 4, 8, 0, tzinfo=ICT),
            )
            history_path.write_text(json.dumps(hist2, ensure_ascii=False), encoding="utf-8")
            self.assertEqual(len(hist2), 1)
            self.assertEqual(latest2["items"][1]["diff_region1"], 0)

            # 3. Subsequent run with updated prices (up & down): appends 2nd history entry and computes exact diffs
            parsed_v2 = {
                "source": "Petrolimex",
                "effective_from": "15:00 ngày 10/12/2026",
                "items": [
                    {
                        "id": "xang-e10-ron-95-muc-5",
                        "name": "Xăng E10 RON 95 - Mức 5",
                        "short_name": "RON 95-V",
                        "category": "xang",
                        "region1": 21200,  # +320
                        "region2": 21620,  # +330
                    },
                    {
                        "id": "xang-e10-ron-95-muc-3",
                        "name": "Xăng E10 RON 95 - Mức 3",
                        "short_name": "RON 95-III",
                        "category": "xang",
                        "region1": 18280,  # -300
                        "region2": 18640,  # -310
                    },
                    {
                        "id": "xang-e5-ron-92-muc-2",
                        "name": "Xăng E5 RON 92 - Mức 2",
                        "short_name": "E5 RON 92",
                        "category": "xang",
                        "region1": 17840,  # 0
                        "region2": 18190,  # 0
                    },
                    {
                        "id": "dau-do-0-001s-muc-5",
                        "name": "Dầu DO 0,001S - Mức 5",
                        "short_name": "DO 0,001S-V",
                        "category": "dau",
                        "region1": 26500,  # -380
                        "region2": 27000,  # -410
                    },
                ],
            }
            latest3, hist3 = fetch_prices.update_history_and_compute_diffs(
                parsed_v2,
                history_path,
                now=datetime(2026, 12, 10, 15, 5, tzinfo=ICT),
            )
            history_path.write_text(json.dumps(hist3, ensure_ascii=False), encoding="utf-8")
            self.assertEqual(len(hist3), 2)
            self.assertEqual(latest3["items"][0]["diff_region1"], 320)
            self.assertEqual(latest3["items"][0]["diff_region2"], 330)
            self.assertEqual(latest3["items"][1]["diff_region1"], -300)
            self.assertEqual(latest3["items"][1]["diff_region2"], -310)
            self.assertEqual(latest3["items"][2]["diff_region1"], 0)
            self.assertEqual(latest3["items"][3]["diff_region1"], -380)

            # 4. Repeat run after update preserves computed diffs against the previous period
            latest4, hist4 = fetch_prices.update_history_and_compute_diffs(
                parsed_v2,
                history_path,
                now=datetime(2026, 12, 11, 8, 0, tzinfo=ICT),
            )
            self.assertEqual(len(hist4), 2)
            self.assertEqual(latest4["items"][0]["diff_region1"], 320)
            self.assertEqual(latest4["items"][1]["diff_region1"], -300)
            self.assertEqual(latest4["items"][1]["diff_region2"], -310)


if __name__ == "__main__":
    unittest.main()
