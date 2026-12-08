// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: gas-pump;

/**
 * Xăng Hôm Nay — Scriptable Widget cho iPhone (Màn hình chính & Màn hình khóa)
 *
 * HƯỚNG DẪN CÀI ĐẶT NHANH:
 * 1. Thay YOUR_USERNAME và YOUR_REPO bên dưới bằng tài khoản/repo GitHub của bạn.
 * 2. Chỉnh DEFAULT_REGION (1 = Vùng 1, 2 = Vùng 2) và DEFAULT_FUEL_KEYWORD nếu muốn.
 * 3. (Tuỳ chọn) Khi thêm Widget ra màn hình, bạn có thể nhập Parameter trong Scriptable
 *    theo dạng "V2|RON 95-III" hoặc "V1|E5" để đặt nhiều widget khác nhau.
 */

const DATA_URL = "https://YOUR_USERNAME.github.io/YOUR_REPO/data/latest.json";
const PWA_URL = "https://YOUR_USERNAME.github.io/YOUR_REPO/";

const DEFAULT_REGION = 1; // 1 = Vùng 1 (gần cảng/kho đầu mối), 2 = Vùng 2 (tỉnh xa hơn)
const DEFAULT_FUEL_KEYWORD = "RON 95-III"; // Ví dụ: "RON 95-III", "RON 95-V", "E5", "DO"

const CACHE_FILENAME = "xang-hom-nay-cache.json";

function parseWidgetParams() {
  let region = DEFAULT_REGION;
  let fuelKeyword = DEFAULT_FUEL_KEYWORD;

  const raw = (args.widgetParameter || "").trim();
  if (!raw) {
    return { region, fuelKeyword };
  }

  const parts = raw.split("|").map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const upper = part.toUpperCase();
    if (upper === "V1" || upper === "1" || upper === "VÙNG 1") {
      region = 1;
    } else if (upper === "V2" || upper === "2" || upper === "VÙNG 2") {
      region = 2;
    } else {
      fuelKeyword = part;
    }
  }
  return { region, fuelKeyword };
}

function formatVND(value) {
  const num = Number(value) || 0;
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatDelta(diff) {
  const n = Number(diff) || 0;
  if (n > 0) {
    return {
      text: `▲ +${formatVND(n)}đ`,
      shortText: `+${formatVND(n)}`,
      color: new Color("#ff6b6b"),
      bg: new Color("#ff453a", 0.22),
    };
  }
  if (n < 0) {
    return {
      text: `▼ -${formatVND(Math.abs(n))}đ`,
      shortText: `-${formatVND(Math.abs(n))}`,
      color: new Color("#5eead4"),
      bg: new Color("#30d158", 0.22),
    };
  }
  return {
    text: "• Ổn định",
    shortText: "0đ",
    color: new Color("#cbd5e1"),
    bg: new Color("#ffffff", 0.12),
  };
}

function compactShortDate(effectiveFrom) {
  if (!effectiveFrom) return "";
  const match = String(effectiveFrom).match(/(\d{1,2}\/\d{1,2})\/\d{4}/);
  if (match) return match[1];
  return String(effectiveFrom).slice(0, 12);
}

function compactFuelLabel(shortName) {
  return String(shortName || "Xăng")
    .replace("RON ", "")
    .replace("DO 0,001S-V", "DO-V")
    .replace("DO 0,05S-II", "DO-II");
}

function pickFavoriteFuel(items, keyword) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const kw = String(keyword || "").trim().toLowerCase();
  if (kw) {
    const exactShort = items.find((it) =>
      String(it.short_name || "").toLowerCase().includes(kw)
    );
    if (exactShort) return exactShort;

    const matchName = items.find((it) =>
      String(it.name || "").toLowerCase().includes(kw)
    );
    if (matchName) return matchName;
  }
  return (
    items.find((it) => String(it.short_name || "").includes("95-III")) ||
    items.find((it) => String(it.short_name || "").includes("95")) ||
    items[0]
  );
}

function getPriceAndDiff(item, region) {
  if (!item) return { price: 0, diff: 0 };
  if (region === 2) {
    return { price: item.region2 || item.region1 || 0, diff: item.diff_region2 || 0 };
  }
  return { price: item.region1 || 0, diff: item.diff_region1 || 0 };
}

async function loadFuelData() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.documentsDirectory(), CACHE_FILENAME);

  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 10;
    const data = await req.loadJSON();
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      fm.writeString(cachePath, JSON.stringify(data));
      return { data, isOffline: false };
    }
    throw new Error("Invalid JSON payload");
  } catch (err) {
    if (fm.fileExists(cachePath)) {
      try {
        const cached = JSON.parse(fm.readString(cachePath));
        if (cached && Array.isArray(cached.items)) {
          return { data: cached, isOffline: true };
        }
      } catch (_) {}
    }
    return { data: null, isOffline: true };
  }
}

function createWeatherBackground() {
  const gradient = new LinearGradient();
  gradient.locations = [0, 0.55, 1];
  gradient.colors = [
    new Color("#16325c"),
    new Color("#0f2242"),
    new Color("#091428"),
  ];
  return gradient;
}

function buildErrorWidget(message) {
  const w = new ListWidget();
  w.backgroundGradient = createWeatherBackground();
  w.setPadding(14, 14, 14, 14);
  const title = w.addText("Xăng Hôm Nay");
  title.font = Font.boldSystemFont(14);
  title.textColor = Color.white();
  w.addSpacer(6);
  const msg = w.addText(message);
  msg.font = Font.systemFont(12);
  msg.textColor = new Color("#cbd5e1");
  return w;
}

function buildAccessoryInline(hero, region) {
  const w = new ListWidget();
  const { price } = getPriceAndDiff(hero, region);
  const label = compactFuelLabel(hero.short_name);
  const text = w.addText(`⛽ ${label}: ${formatVND(price)}đ`);
  text.font = Font.semiboldSystemFont(13);
  return w;
}

function buildAccessoryRectangular(hero, region, effectiveFrom, isOffline) {
  const w = new ListWidget();
  const { price, diff } = getPriceAndDiff(hero, region);
  const delta = formatDelta(diff);
  const shortDate = compactShortDate(effectiveFrom);

  const header = w.addText(
    `${hero.short_name} · V${region}${isOffline ? " (Offline)" : ""}`
  );
  header.font = Font.semiboldSystemFont(11);
  header.textOpacity = 0.85;
  header.lineLimit = 1;

  const priceTxt = w.addText(`${formatVND(price)} đ/lít`);
  priceTxt.font = Font.boldSystemFont(18);
  priceTxt.minimumScaleFactor = 0.7;
  priceTxt.lineLimit = 1;

  const sub = w.addText(
    `${delta.text}${shortDate ? ` · ${shortDate}` : ""}`
  );
  sub.font = Font.mediumSystemFont(11);
  sub.textOpacity = 0.8;
  sub.lineLimit = 1;

  return w;
}

function addDeltaBadge(parentStack, diff, fontSize = 11) {
  const delta = formatDelta(diff);
  const badge = parentStack.addStack();
  badge.backgroundColor = delta.bg;
  badge.cornerRadius = 6;
  badge.setPadding(3, 7, 3, 7);
  const txt = badge.addText(delta.text);
  txt.font = Font.semiboldSystemFont(fontSize);
  txt.textColor = delta.color;
  txt.lineLimit = 1;
}

function buildSmallWidget(hero, region, effectiveFrom, isOffline) {
  const w = new ListWidget();
  w.backgroundGradient = createWeatherBackground();
  w.setPadding(14, 14, 12, 14);
  w.url = PWA_URL;

  // Top row: Region & Fuel icon
  const top = w.addStack();
  top.centerAlignContent();
  const regionTxt = top.addText(`Vùng ${region}`);
  regionTxt.font = Font.semiboldSystemFont(11);
  regionTxt.textColor = new Color("#93c5fd");

  top.addSpacer();

  if (isOffline) {
    const offTxt = top.addText("Offline");
    offTxt.font = Font.semiboldSystemFont(10);
    offTxt.textColor = new Color("#fbbf24");
  } else {
    const sym = SFSymbol.named("fuelpump.fill");
    const img = top.addImage(sym.image);
    img.imageSize = new Size(13, 13);
    img.tintColor = new Color("#93c5fd");
  }

  w.addSpacer(4);

  const fuelName = w.addText(hero.short_name || hero.name);
  fuelName.font = Font.semiboldSystemFont(14);
  fuelName.textColor = Color.white();
  fuelName.lineLimit = 1;

  w.addSpacer(2);

  const { price, diff } = getPriceAndDiff(hero, region);
  const priceTxt = w.addText(formatVND(price));
  priceTxt.font = Font.boldRoundedSystemFont(28);
  priceTxt.textColor = Color.white();
  priceTxt.minimumScaleFactor = 0.7;
  priceTxt.lineLimit = 1;

  const unitTxt = w.addText("đ / lít");
  unitTxt.font = Font.mediumSystemFont(11);
  unitTxt.textColor = new Color("#94a3b8");

  w.addSpacer();

  const bottom = w.addStack();
  bottom.centerAlignContent();
  addDeltaBadge(bottom, diff, 10);
  bottom.addSpacer();

  const shortDate = compactShortDate(effectiveFrom);
  if (shortDate) {
    const dateTxt = bottom.addText(shortDate);
    dateTxt.font = Font.mediumSystemFont(10);
    dateTxt.textColor = new Color("#94a3b8");
  }

  return w;
}

function buildMediumWidget(data, hero, region, isOffline) {
  const w = new ListWidget();
  w.backgroundGradient = createWeatherBackground();
  w.setPadding(14, 16, 14, 16);
  w.url = PWA_URL;

  const root = w.addStack();
  root.layoutHorizontally();
  root.centerAlignContent();

  // Left hero column
  const left = root.addStack();
  left.layoutVertically();
  left.size = new Size(142, 0);

  const topLeft = left.addStack();
  topLeft.centerAlignContent();
  const sym = SFSymbol.named("fuelpump.fill");
  const icon = topLeft.addImage(sym.image);
  icon.imageSize = new Size(12, 12);
  icon.tintColor = new Color("#60a5fa");
  topLeft.addSpacer(5);

  const regLabel = topLeft.addText(`Vùng ${region}`);
  regLabel.font = Font.semiboldSystemFont(11);
  regLabel.textColor = new Color("#93c5fd");

  if (isOffline) {
    topLeft.addSpacer(6);
    const off = topLeft.addText("• Offline");
    off.font = Font.semiboldSystemFont(10);
    off.textColor = new Color("#fbbf24");
  }

  left.addSpacer(4);

  const heroTitle = left.addText(hero.short_name || hero.name);
  heroTitle.font = Font.semiboldSystemFont(14);
  heroTitle.textColor = Color.white();
  heroTitle.lineLimit = 1;

  const { price, diff } = getPriceAndDiff(hero, region);
  const heroPrice = left.addText(formatVND(price));
  heroPrice.font = Font.boldRoundedSystemFont(30);
  heroPrice.textColor = Color.white();
  heroPrice.minimumScaleFactor = 0.7;
  heroPrice.lineLimit = 1;

  const unit = left.addText("đồng / lít");
  unit.font = Font.systemFont(10);
  unit.textColor = new Color("#94a3b8");

  left.addSpacer(6);
  addDeltaBadge(left, diff, 10);

  left.addSpacer(4);
  const eff = left.addText(
    data.effective_from ? `Áp dụng: ${compactShortDate(data.effective_from)}` : ""
  );
  eff.font = Font.systemFont(10);
  eff.textColor = new Color("#64748b");
  eff.lineLimit = 1;

  root.addSpacer(12);

  // Subtle vertical divider
  const divider = root.addStack();
  divider.size = new Size(1, 114);
  divider.backgroundColor = new Color("#ffffff", 0.12);

  root.addSpacer(12);

  // Right compact fuel list (top 4 items)
  const right = root.addStack();
  right.layoutVertically();

  const topItems = data.items.slice(0, 4);
  topItems.forEach((item, idx) => {
    const row = right.addStack();
    row.centerAlignContent();

    const isHero = item.id === hero.id;
    const nameTxt = row.addText(item.short_name || item.name);
    nameTxt.font = isHero ? Font.boldSystemFont(12) : Font.mediumSystemFont(12);
    nameTxt.textColor = isHero ? new Color("#93c5fd") : new Color("#e2e8f0");
    nameTxt.lineLimit = 1;

    row.addSpacer();

    const itemVals = getPriceAndDiff(item, region);
    const delta = formatDelta(itemVals.diff);

    if (itemVals.diff !== 0) {
      const dTxt = row.addText(delta.shortText);
      dTxt.font = Font.mediumSystemFont(10);
      dTxt.textColor = delta.color;
      row.addSpacer(6);
    }

    const pTxt = row.addText(`${formatVND(itemVals.price)}đ`);
    pTxt.font = Font.semiboldSystemFont(12);
    pTxt.textColor = Color.white();
    pTxt.lineLimit = 1;

    if (idx < topItems.length - 1) {
      right.addSpacer(8);
    }
  });

  return w;
}

async function run() {
  const { region, fuelKeyword } = parseWidgetParams();
  const { data, isOffline } = await loadFuelData();

  let widget;
  if (!data || !data.items || data.items.length === 0) {
    widget = buildErrorWidget(
      "Chưa tải được giá xăng.\nKiểm tra DATA_URL hoặc mạng."
    );
  } else {
    const hero = pickFavoriteFuel(data.items, fuelKeyword);
    const family = config.widgetFamily || "medium";

    if (family === "accessoryInline") {
      widget = buildAccessoryInline(hero, region);
    } else if (family === "accessoryRectangular") {
      widget = buildAccessoryRectangular(
        hero,
        region,
        data.effective_from,
        isOffline
      );
    } else if (family === "small") {
      widget = buildSmallWidget(hero, region, data.effective_from, isOffline);
    } else {
      widget = buildMediumWidget(data, hero, region, isOffline);
    }
  }

  // Refresh every ~60 minutes (iOS manages exact wakeups)
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await run();
