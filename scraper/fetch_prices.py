"""Fetch Vietnam retail fuel prices (Petrolimex primary + fallbacks) using stdlib only."""

from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import unicodedata
import urllib.error
import urllib.request

ICT = timezone(timedelta(hours=7))

SOURCES = [
    ("Petrolimex", "https://www.petrolimex.com.vn/"),
    ("Petrolimex (via Webgia)", "https://webgia.com/gia-xang-dau/petrolimex/"),
    ("Petrolimex (via Chogia)", "https://chogia.vn/gia-xang-dau-hom-nay/"),
]

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

FUEL_KEYWORDS = (
    "ron 95",
    "ron95",
    "ron 92",
    "ron92",
    "e5",
    "e10",
    "do ",
    "do0",
    "diesel",
    "dầu hỏa",
    "dau hoa",
    "mazut",
)

MAX_HISTORY_ENTRIES = 60


def _clean_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _strip_accents(text: str) -> str:
    replaced = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFD", replaced)
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")


def normalize_fuel_id(name: str) -> str:
    """Create a stable slug ID from a Vietnamese fuel product name."""
    ascii_name = _strip_accents(name).lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_name).strip("-")
    return slug


def is_recognized_fuel(name: str) -> bool:
    """Return True if the label looks like a recognized Vietnamese fuel product."""
    low = _clean_whitespace(name).lower()
    if not low or len(low) > 80:
        return False
    # Exclude headers or descriptive notes
    if any(skip in low for skip in ("sản phẩm", "mặt hàng", "vùng 1", "vùng 2", "ghi chú")):
        return False
    return any(kw in low for kw in FUEL_KEYWORDS)


def derive_short_name_and_category(name: str) -> tuple[str, str]:
    """Produce a compact display label (for widgets) and category ('xang' | 'dau')."""
    low = _clean_whitespace(name).lower()
    ascii_low = _strip_accents(low)

    category = "dau" if (
        "dau" in ascii_low or ascii_low.startswith("do") or "diesel" in ascii_low or "mazut" in ascii_low
    ) else "xang"

    if "ron 95" in ascii_low or "ron95" in ascii_low:
        if "muc 5" in ascii_low or "-v" in ascii_low or "95-v" in ascii_low:
            return "RON 95-V", "xang"
        if "muc 3" in ascii_low or "-iii" in ascii_low or "95-iii" in ascii_low:
            return "RON 95-III", "xang"
        if "muc 4" in ascii_low or "-iv" in ascii_low:
            return "RON 95-IV", "xang"
        return "RON 95", "xang"

    if "e5" in ascii_low and ("92" in ascii_low or "ron" in ascii_low):
        return "E5 RON 92", "xang"
    if "ron 92" in ascii_low or "ron92" in ascii_low:
        return "RON 92", "xang"
    if "0,001" in ascii_low or "0.001" in ascii_low:
        return "DO 0,001S-V", "dau"
    if "0,05" in ascii_low or "0.05" in ascii_low:
        return "DO 0,05S-II", "dau"
    if "dau hoa" in ascii_low or "2-k" in ascii_low:
        return "Dầu hỏa", "dau"
    if "mazut" in ascii_low:
        return "Dầu Mazut", "dau"

    cleaned = re.sub(r"^(xăng|dầu)\s+", "", _clean_whitespace(name), flags=re.IGNORECASE)
    return (cleaned[:18] if cleaned else name[:18]), category


def parse_price(text: str) -> int | None:
    """Parse a Vietnamese retail fuel price string into integer VND (10,000..60,000)."""
    if not text:
        return None
    cleaned = _clean_whitespace(text).lower()
    cleaned = re.sub(r"(vnđ|vnd|đồng/lít|đồng|đ/lít|đ/kg|đ|₫|/lít|/lit)", "", cleaned)
    cleaned = cleaned.strip()
    if not cleaned:
        return None
    # Reject strings containing stray letters (e.g. "RON 95", "Mức 5")
    if re.search(r"[a-zA-ZÀ-ỹ]", cleaned):
        return None
    digits_only = re.sub(r"[.,\s]", "", cleaned)
    if not digits_only.isdigit():
        return None
    value = int(digits_only)
    if 10000 <= value <= 60000:
        return value
    return None


class HTMLTableExtractor(HTMLParser):
    """Extract rows of cell strings from every HTML <table>."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tables: list[list[list[str]]] = []
        self._table_stack: list[list[list[str]]] = []
        self._in_row = False
        self._current_row: list[str] = []
        self._in_cell = False
        self._cell_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t == "table":
            self._table_stack.append([])
        elif t == "tr" and self._table_stack:
            self._in_row = True
            self._current_row = []
        elif t in ("td", "th") and self._in_row:
            self._in_cell = True
            self._cell_parts = []
        elif t == "br" and self._in_cell:
            self._cell_parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in ("td", "th") and self._in_cell:
            self._in_cell = False
            cell_text = _clean_whitespace("".join(self._cell_parts))
            self._current_row.append(cell_text)
        elif t == "tr" and self._in_row:
            self._in_row = False
            if any(self._current_row) and self._table_stack:
                self._table_stack[-1].append(self._current_row)
        elif t == "table" and self._table_stack:
            completed = self._table_stack.pop()
            if completed:
                self.tables.append(completed)

    def handle_data(self, data: str) -> None:
        if self._in_cell:
            self._cell_parts.append(data)


class DivRowExtractor(HTMLParser):
    """Extract row-like token groups from modern div/li layouts."""

    CONTAINER_TAGS = {"div", "li", "section", "article"}
    SKIP_TAGS = {"script", "style", "noscript", "svg"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._stack: list[tuple[str, list[str]]] = []
        self.candidate_rows: list[list[str]] = []
        self._leaf_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in self.SKIP_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth:
            return
        if t in self.CONTAINER_TAGS:
            # Flush any pending direct text on parent
            pending = _clean_whitespace("".join(self._leaf_parts))
            if pending and self._stack:
                self._stack[-1][1].append(pending)
            self._leaf_parts = []
            self._stack.append((t, []))

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in self.SKIP_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth:
            return
        if t in self.CONTAINER_TAGS and self._stack:
            pending = _clean_whitespace("".join(self._leaf_parts))
            self._leaf_parts = []
            _, tokens = self._stack.pop()
            if pending:
                tokens.append(pending)
            tokens = [tok for tok in tokens if tok]
            if 2 <= len(tokens) <= 8:
                self.candidate_rows.append(tokens)
            elif len(tokens) == 1 and self._stack:
                self._stack[-1][1].append(tokens[0])
            elif tokens and self._stack:
                # Propagate single-item or compact child label up when appropriate
                pass

    def handle_data(self, data: str) -> None:
        if not self._skip_depth:
            self._leaf_parts.append(data)


def extract_effective_from(html_text: str) -> str | None:
    """Extract the Vietnamese effective timestamp/date string from HTML."""
    plain = _clean_whitespace(re.sub(r"<[^>]+>", " ", html_text))

    # Match patterns like "15:00 ngày 03/12/2026" or "15h00 ngày 03/12/2026"
    m = re.search(
        r"(\d{1,2}[:h]\d{2})\s*(?:ngày\s*)?(\d{1,2}/\d{1,2}/\d{4})",
        plain,
        flags=re.IGNORECASE,
    )
    if m:
        time_part = m.group(1).replace("h", ":").replace("H", ":")
        date_part = m.group(2)
        return f"{time_part} ngày {date_part}"

    # Fallback: date right after effective keywords
    m_kw = re.search(
        r"(?:hiệu lực|áp dụng|từ ngày|kỳ điều hành)[^0-9]{0,30}(\d{1,2}/\d{1,2}/\d{4})",
        plain,
        flags=re.IGNORECASE,
    )
    if m_kw:
        return f"15:00 ngày {m_kw.group(1)}"

    return None


def _extract_item_from_cells(cells: list[str]) -> dict | None:
    """Try to turn a row of text cells into a fuel item dict."""
    if len(cells) < 2:
        return None

    fuel_name: str | None = None
    prices: list[int] = []

    for cell in cells:
        price = parse_price(cell)
        if price is not None:
            prices.append(price)
        elif fuel_name is None and is_recognized_fuel(cell):
            fuel_name = _clean_whitespace(cell)

    if not fuel_name or not prices:
        return None

    region1 = prices[0]
    region2 = prices[1] if len(prices) >= 2 else prices[0]
    short_name, category = derive_short_name_and_category(fuel_name)

    return {
        "id": normalize_fuel_id(fuel_name),
        "name": fuel_name,
        "short_name": short_name,
        "category": category,
        "region1": region1,
        "region2": region2,
    }


def _deduplicate_items(items: list[dict]) -> list[dict]:
    seen: set[str] = set()
    unique: list[dict] = []
    for item in items:
        item_id = item["id"]
        if item_id and item_id not in seen:
            seen.add(item_id)
            unique.append(item)
    return unique


def parse_prices_from_html(html_text: str, source_name: str = "Petrolimex") -> dict:
    """Parse fuel prices from HTML using table extraction first, then div extraction."""
    # 1. Try <table> extraction
    table_parser = HTMLTableExtractor()
    table_parser.feed(html_text)
    table_parser.close()

    best_items: list[dict] = []
    for table in table_parser.tables:
        table_text = " ".join(" ".join(row) for row in table)
        items = []
        for row in table:
            parsed_row = _extract_item_from_cells(row)
            if parsed_row:
                items.append(parsed_row)
        items = _deduplicate_items(items)
        # Prefer tables explicitly mentioning Vùng 1 / Vùng 2 or having most fuel items
        score = len(items) + (2 if ("Vùng 1" in table_text or "Vùng 2" in table_text) else 0)
        best_score = len(best_items)
        if len(items) >= 3 and score > best_score:
            best_items = items

    # 2. Fallback to <div> row extraction if no qualifying table found
    if len(best_items) < 3:
        div_parser = DivRowExtractor()
        div_parser.feed(html_text)
        div_parser.close()

        div_items: list[dict] = []
        for row in div_parser.candidate_rows:
            parsed_row = _extract_item_from_cells(row)
            if parsed_row:
                div_items.append(parsed_row)
        div_items = _deduplicate_items(div_items)
        if len(div_items) > len(best_items):
            best_items = div_items

    if len(best_items) < 3:
        raise ValueError(
            f"Only parsed {len(best_items)} fuel items from {source_name}; expected at least 3."
        )

    effective_from = extract_effective_from(html_text)
    return {
        "source": source_name,
        "effective_from": effective_from,
        "items": best_items,
    }


def _match_previous_item(item: dict, prev_items: list[dict]) -> dict | None:
    for prev in prev_items:
        if prev.get("id") == item["id"]:
            return prev
    # Fuzzy match by short_name if official product label slightly changed
    for prev in prev_items:
        if prev.get("short_name") and prev.get("short_name") == item.get("short_name"):
            return prev
    return None


def _prices_signature(items: list[dict]) -> list[tuple[str, int, int]]:
    return [(it["id"], int(it["region1"]), int(it["region2"])) for it in items]


def update_history_and_compute_diffs(
    parsed: dict,
    history_path: Path,
    now: datetime | None = None,
) -> tuple[dict, list[dict]]:
    """Compute price diffs vs previous period and update history without duplicating unchanged snapshots."""
    current_time = now or datetime.now(ICT)
    updated_at = current_time.isoformat(timespec="seconds")

    history: list[dict] = []
    if history_path.exists():
        raw = json.loads(history_path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            history = raw

    new_items = parsed["items"]
    effective_from = parsed.get("effective_from") or (
        history[-1].get("effective_from") if history else None
    ) or current_time.strftime("15:00 ngày %d/%m/%Y")

    is_same_as_latest = False
    if history:
        latest_hist = history[-1]
        if _prices_signature(latest_hist.get("items", [])) == _prices_signature(new_items):
            is_same_as_latest = True

    if is_same_as_latest:
        # Compare against the period BEFORE the current one so diffs remain visible
        prev_snapshot = history[-2] if len(history) >= 2 else None
    else:
        prev_snapshot = history[-1] if history else None

    prev_items = prev_snapshot.get("items", []) if prev_snapshot else []

    enriched_items: list[dict] = []
    for item in new_items:
        prev = _match_previous_item(item, prev_items)
        diff_r1 = (item["region1"] - prev["region1"]) if prev else 0
        diff_r2 = (item["region2"] - prev["region2"]) if prev else 0
        enriched_items.append(
            {
                "id": item["id"],
                "name": item["name"],
                "short_name": item["short_name"],
                "category": item["category"],
                "region1": item["region1"],
                "region2": item["region2"],
                "diff_region1": diff_r1,
                "diff_region2": diff_r2,
            }
        )

    latest_payload = {
        "updated_at": updated_at,
        "effective_from": effective_from,
        "source": parsed["source"],
        "currency": "VND",
        "unit": "đ/lít",
        "items": enriched_items,
    }

    snapshot_entry = {
        "effective_from": effective_from,
        "recorded_at": updated_at,
        "source": parsed["source"],
        "items": [
            {
                "id": it["id"],
                "name": it["name"],
                "short_name": it["short_name"],
                "category": it["category"],
                "region1": it["region1"],
                "region2": it["region2"],
            }
            for it in enriched_items
        ],
    }

    if is_same_as_latest:
        # Update metadata on latest entry only if effective_from was missing before
        if not history[-1].get("effective_from") and effective_from:
            history[-1]["effective_from"] = effective_from
    else:
        history.append(snapshot_entry)
        if len(history) > MAX_HISTORY_ENTRIES:
            history = history[-MAX_HISTORY_ENTRIES:]

    return latest_payload, history


def fetch_html(url: str, timeout: int = 15) -> str:
    """Download HTML content with a standard desktop User-Agent."""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw_bytes = resp.read()
        charset = resp.headers.get_content_charset() or "utf-8"
        return raw_bytes.decode(charset, errors="replace")


def fetch_from_sources() -> dict:
    """Try Petrolimex primary source first, then configured fallbacks."""
    errors: list[str] = []
    for source_name, url in SOURCES:
        try:
            html_text = fetch_html(url)
            return parse_prices_from_html(html_text, source_name=source_name)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{source_name} ({url}): {exc}")
    raise RuntimeError("All fuel price sources failed:\n" + "\n".join(errors))


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Fetch Vietnam retail fuel prices to JSON.")
    parser.add_argument(
        "--output-dir",
        default="docs/data",
        help="Directory to write latest.json and history.json (default: docs/data)",
    )
    parser.add_argument(
        "--html-file",
        help="Optional local HTML file to parse instead of fetching from the web",
    )
    parser.add_argument(
        "--source-name",
        default="Petrolimex",
        help="Source label when using --html-file (default: Petrolimex)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print parsed JSON to stdout without writing files",
    )
    args = parser.parse_args(argv)

    if args.html_file:
        html_text = Path(args.html_file).read_text(encoding="utf-8")
        parsed = parse_prices_from_html(html_text, source_name=args.source_name)
    else:
        parsed = fetch_from_sources()

    output_dir = Path(args.output_dir)
    latest_path = output_dir / "latest.json"
    history_path = output_dir / "history.json"

    latest_payload, history = update_history_and_compute_diffs(parsed, history_path)

    if args.dry_run:
        print(json.dumps(latest_payload, ensure_ascii=False, indent=2))
        return 0

    output_dir.mkdir(parents=True, exist_ok=True)
    latest_path.write_text(
        json.dumps(latest_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    history_path.write_text(
        json.dumps(history, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Updated {len(latest_payload['items'])} items from {latest_payload['source']} "
        f"(effective: {latest_payload['effective_from']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
