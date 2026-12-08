(() => {
  const STORAGE_REGION = "xang_region";
  const STORAGE_FUEL = "xang_pinned_fuel";

  const MONEY_CHIPS = [
    { label: "50k", value: 50000 },
    { label: "70k", value: 70000 },
    { label: "100k", value: 100000 },
    { label: "200k", value: 200000 },
    { label: "500k", value: 500000 }
  ];

  const LITER_CHIPS = [
    { label: "3,5L", value: 3.5 },
    { label: "4,5L", value: 4.5 },
    { label: "5,5L", value: 5.5 },
    { label: "45L", value: 45 }
  ];

  const state = {
    region: Number(localStorage.getItem(STORAGE_REGION)) === 2 ? 2 : 1,
    pinnedFuelId: localStorage.getItem(STORAGE_FUEL) || "",
    calcMode: "money",
    latest: null,
    history: []
  };

  const els = {
    sourceMeta: document.getElementById("source-meta"),
    refreshBtn: document.getElementById("refresh-btn"),
    infoBtn: document.getElementById("info-btn"),
    infoModal: document.getElementById("info-modal"),
    closeModalBtn: document.getElementById("close-modal-btn"),
    tabR1: document.getElementById("tab-r1"),
    tabR2: document.getElementById("tab-r2"),
    heroRegionLabel: document.getElementById("hero-region-label"),
    heroDelta: document.getElementById("hero-delta"),
    heroFuelName: document.getElementById("hero-fuel-name"),
    heroFuelFull: document.getElementById("hero-fuel-full"),
    heroPrice: document.getElementById("hero-price"),
    heroEffective: document.getElementById("hero-effective"),
    countdownText: document.getElementById("countdown-text"),
    boardRegionTag: document.getElementById("board-region-tag"),
    fuelList: document.getElementById("fuel-list"),
    calcFuelLabel: document.getElementById("calc-fuel-label"),
    calcModeMoney: document.getElementById("calc-mode-money"),
    calcModeLiters: document.getElementById("calc-mode-liters"),
    calcChips: document.getElementById("calc-chips"),
    calcInput: document.getElementById("calc-input"),
    calcInputSuffix: document.getElementById("calc-input-suffix"),
    calcResultLabel: document.getElementById("calc-result-label"),
    calcResultValue: document.getElementById("calc-result-value"),
    chartSubtitle: document.getElementById("chart-subtitle"),
    chartContainer: document.getElementById("chart-container"),
    updatedFooter: document.getElementById("updated-footer")
  };

  function formatVND(num) {
    return Math.round(Number(num) || 0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function formatLiters(num) {
    return (Number(num) || 0).toFixed(2).replace(".", ",");
  }

  function getPriceAndDiff(item, region) {
    if (!item) return { price: 0, diff: 0 };
    if (region === 2) {
      return {
        price: Number(item.region2 ?? item.region1 ?? 0),
        diff: Number(item.diff_region2 ?? 0)
      };
    }
    return {
      price: Number(item.region1 ?? 0),
      diff: Number(item.diff_region1 ?? 0)
    };
  }

  function formatDeltaInfo(diff) {
    if (diff > 0) {
      return { text: `▲ +${formatVND(diff)}đ`, cls: "up" };
    }
    if (diff < 0) {
      return { text: `▼ -${formatVND(Math.abs(diff))}đ`, cls: "down" };
    }
    return { text: "• Ổn định", cls: "flat" };
  }

  function getPinnedItem() {
    const items = state.latest?.items || [];
    if (!items.length) return null;

    if (state.pinnedFuelId) {
      const found = items.find((it) => it.id === state.pinnedFuelId);
      if (found) return found;
    }

    const defaultItem =
      items.find((it) => (it.short_name || "").includes("95-III")) ||
      items.find((it) => (it.short_name || "").includes("95")) ||
      items[0];
    state.pinnedFuelId = defaultItem.id;
    return defaultItem;
  }

  function formatCountdownToThursday1500ICT() {
    // Convert current instant to ICT (UTC+7) wall-clock fields
    const nowUtcMs = Date.now();
    const ictOffsetMs = 7 * 60 * 60 * 1000;
    const ictNow = new Date(nowUtcMs + ictOffsetMs);

    const day = ictNow.getUTCDay(); // 0=Sun .. 4=Thu
    const hour = ictNow.getUTCHours();
    const minute = ictNow.getUTCMinutes();

    let daysAhead = (4 - day + 7) % 7;
    if (daysAhead === 0 && (hour > 15 || (hour === 15 && minute >= 0))) {
      daysAhead = 7;
    }

    const targetUtcMs =
      Date.UTC(
        ictNow.getUTCFullYear(),
        ictNow.getUTCMonth(),
        ictNow.getUTCDate() + daysAhead,
        15,
        0,
        0
      ) - ictOffsetMs;

    const diffSec = Math.max(0, Math.floor((targetUtcMs - nowUtcMs) / 1000));
    const d = Math.floor(diffSec / 86400);
    const h = Math.floor((diffSec % 86400) / 3600);
    const m = Math.floor((diffSec % 3600) / 60);

    if (d > 0) return `${d} ngày ${h} giờ`;
    if (h > 0) return `${h} giờ ${m} phút`;
    return `${m} phút (Thứ 5 15:00)`;
  }

  function formatUpdatedTime(isoStr) {
    if (!isoStr) return "--";
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return isoStr;
    return dt.toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  }

  function renderRegionTabs() {
    els.tabR1.classList.toggle("active", state.region === 1);
    els.tabR2.classList.toggle("active", state.region === 2);
    els.tabR1.setAttribute("aria-selected", String(state.region === 1));
    els.tabR2.setAttribute("aria-selected", String(state.region === 2));
    els.boardRegionTag.textContent = `Vùng ${state.region}`;
  }

  function renderHero() {
    const pinned = getPinnedItem();
    if (!pinned || !state.latest) return;

    const { price, diff } = getPriceAndDiff(pinned, state.region);
    const delta = formatDeltaInfo(diff);

    els.sourceMeta.textContent = `${state.latest.source || "Petrolimex"} · Cập nhật tự động`;
    els.heroRegionLabel.textContent = `Vùng ${state.region} · Đang ghim`;
    els.heroFuelName.textContent = pinned.short_name || pinned.name;
    els.heroFuelFull.textContent = pinned.name;
    els.heroPrice.textContent = formatVND(price);

    els.heroDelta.textContent = delta.text;
    els.heroDelta.className = `delta-pill ${delta.cls}`;

    els.heroEffective.textContent = state.latest.effective_from || "--";
    els.countdownText.textContent = formatCountdownToThursday1500ICT();
    els.updatedFooter.textContent = `Cập nhật lần cuối: ${formatUpdatedTime(
      state.latest.updated_at
    )}`;
  }

  function renderFuelList() {
    const items = state.latest?.items || [];
    if (!items.length) {
      els.fuelList.innerHTML = `<div class="loading-row">Chưa có dữ liệu bảng giá.</div>`;
      return;
    }

    const pinned = getPinnedItem();
    els.fuelList.innerHTML = "";

    items.forEach((item) => {
      const { price, diff } = getPriceAndDiff(item, state.region);
      const delta = formatDeltaInfo(diff);
      const isPinned = pinned && pinned.id === item.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `fuel-row${isPinned ? " pinned" : ""}`;
      btn.innerHTML = `
        <div class="fuel-row-left">
          <div class="fuel-row-title-wrap">
            <span class="fuel-row-short">${escapeHtml(item.short_name || item.name)}</span>
            <span class="cat-badge ${item.category === "dau" ? "dau" : ""}">
              ${item.category === "dau" ? "Dầu" : "Xăng"}
            </span>
            ${isPinned ? '<span class="pin-tag">★ Ghim</span>' : ""}
          </div>
          <span class="fuel-row-full">${escapeHtml(item.name)}</span>
        </div>
        <div class="fuel-row-right">
          <span class="fuel-row-price">${formatVND(price)} đ</span>
          <span class="fuel-row-delta ${delta.cls}">${delta.text}</span>
        </div>
      `;

      btn.addEventListener("click", () => {
        state.pinnedFuelId = item.id;
        localStorage.setItem(STORAGE_FUEL, item.id);
        renderAll();
      });

      els.fuelList.appendChild(btn);
    });
  }

  function renderCalculatorChips() {
    const chips = state.calcMode === "money" ? MONEY_CHIPS : LITER_CHIPS;
    const currentVal = Number(els.calcInput.value);

    els.calcChips.innerHTML = "";
    chips.forEach((chip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip-btn${currentVal === chip.value ? " active" : ""}`;
      btn.textContent = chip.label;
      btn.addEventListener("click", () => {
        els.calcInput.value = String(chip.value);
        renderCalculatorResult();
        renderCalculatorChips();
      });
      els.calcChips.appendChild(btn);
    });
  }

  function renderCalculatorResult() {
    const pinned = getPinnedItem();
    const { price } = getPriceAndDiff(pinned, state.region);

    els.calcFuelLabel.textContent = pinned
      ? `Theo giá ${pinned.short_name || pinned.name} · Vùng ${state.region}`
      : `Vùng ${state.region}`;

    const val = Number(els.calcInput.value);
    if (!price || !Number.isFinite(val) || val < 0) {
      els.calcResultValue.textContent = "--";
      return;
    }

    if (state.calcMode === "money") {
      els.calcInputSuffix.textContent = "VNĐ";
      els.calcResultLabel.textContent = "Lượng xăng nhận được";
      const liters = val / price;
      els.calcResultValue.textContent = `${formatLiters(liters)} lít`;
    } else {
      els.calcInputSuffix.textContent = "lít";
      els.calcResultLabel.textContent = "Tổng tiền cần trả";
      const total = val * price;
      els.calcResultValue.textContent = `${formatVND(total)} đ`;
    }
  }

  function extractSeriesForFuel(pinned) {
    if (!pinned || !Array.isArray(state.history)) return [];
    const points = [];
    state.history.forEach((snap) => {
      const match =
        (snap.items || []).find((it) => it.id === pinned.id) ||
        (snap.items || []).find((it) => it.short_name === pinned.short_name);
      if (match) {
        const p = state.region === 2 ? match.region2 || match.region1 : match.region1;
        const dateMatch = String(snap.effective_from || "").match(
          /(\d{1,2}\/\d{1,2})\/\d{4}/
        );
        points.push({
          label: dateMatch ? dateMatch[1] : String(snap.effective_from || "").slice(0, 10),
          price: Number(p)
        });
      }
    });
    return points;
  }

  function renderChart() {
    const pinned = getPinnedItem();
    if (!pinned) return;

    els.chartSubtitle.textContent = `${pinned.short_name || pinned.name} · Vùng ${state.region}`;
    const points = extractSeriesForFuel(pinned);

    if (points.length <= 1) {
      const latestPoint = points[0];
      const priceText = latestPoint
        ? `${formatVND(latestPoint.price)} đ/lít (${latestPoint.label})`
        : "Đang chờ dữ liệu";
      els.chartContainer.innerHTML = `
        <div class="chart-empty">
          <strong>Mốc khởi tạo: ${escapeHtml(priceText)}</strong>
          <p>Biểu đồ xu hướng sẽ tự động vẽ thêm điểm mới sau kỳ điều chỉnh giá thứ Năm tiếp theo.</p>
        </div>
      `;
      return;
    }

    const width = 360;
    const height = 110;
    const padX = 16;
    const padY = 16;

    const prices = points.map((p) => p.price);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const span = maxP - minP || 100;

    const coords = points.map((p, idx) => {
      const x =
        padX +
        (idx * (width - padX * 2)) / Math.max(1, points.length - 1);
      const y =
        height -
        padY -
        ((p.price - minP) / span) * (height - padY * 2);
      return { x, y, ...p };
    });

    const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaPoints = `${coords[0].x.toFixed(1)},${height - 6} ${polyPoints} ${coords[
      coords.length - 1
    ].x.toFixed(1)},${height - 6}`;

    const dotsHtml = coords
      .map(
        (c, i) =>
          `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${
            i === coords.length - 1 ? 4.5 : 3
          }" fill="${i === coords.length - 1 ? "#ffffff" : "#60a5fa"}" stroke="#1d4ed8" stroke-width="1.5" />`
      )
      .join("");

    const first = points[0];
    const last = points[points.length - 1];

    els.chartContainer.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Biểu đồ giá xăng">
        <defs>
          <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.38" />
            <stop offset="100%" stop-color="#60a5fa" stop-opacity="0.0" />
          </linearGradient>
        </defs>
        <polygon points="${areaPoints}" fill="url(#chartFill)" />
        <polyline fill="none" stroke="#93c5fd" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />
        ${dotsHtml}
      </svg>
      <div class="chart-labels">
        <span>${escapeHtml(first.label)} (${formatVND(first.price)}đ)</span>
        <span>Thấp: ${formatVND(minP)}đ · Cao: ${formatVND(maxP)}đ</span>
        <span>${escapeHtml(last.label)} (${formatVND(last.price)}đ)</span>
      </div>
    `;
  }

  function renderAll() {
    renderRegionTabs();
    renderHero();
    renderFuelList();
    renderCalculatorChips();
    renderCalculatorResult();
    renderChart();
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function loadData(forceFresh = false) {
    els.refreshBtn.classList.add("spinning");
    const bust = forceFresh ? `?t=${Date.now()}` : "";
    try {
      const [latestRes, historyRes] = await Promise.all([
        fetch(`./data/latest.json${bust}`),
        fetch(`./data/history.json${bust}`)
      ]);
      if (!latestRes.ok) throw new Error(`HTTP ${latestRes.status}`);
      state.latest = await latestRes.json();
      if (historyRes.ok) {
        const hist = await historyRes.json();
        if (Array.isArray(hist)) state.history = hist;
      }
      renderAll();
    } catch (err) {
      els.sourceMeta.textContent = "Không tải được dữ liệu mới";
      if (!state.latest) {
        els.fuelList.innerHTML = `<div class="loading-row">Lỗi tải dữ liệu. Kéo xuống hoặc bấm làm mới.</div>`;
      }
    } finally {
      els.refreshBtn.classList.remove("spinning");
    }
  }

  function setRegion(region) {
    state.region = region;
    localStorage.setItem(STORAGE_REGION, String(region));
    renderAll();
  }

  function setCalcMode(mode) {
    state.calcMode = mode;
    els.calcModeMoney.classList.toggle("active", mode === "money");
    els.calcModeLiters.classList.toggle("active", mode === "liters");
    els.calcInput.value = mode === "money" ? "50000" : "4.5";
    renderCalculatorChips();
    renderCalculatorResult();
  }

  // Event bindings
  els.tabR1.addEventListener("click", () => setRegion(1));
  els.tabR2.addEventListener("click", () => setRegion(2));
  els.refreshBtn.addEventListener("click", () => loadData(true));

  els.calcModeMoney.addEventListener("click", () => setCalcMode("money"));
  els.calcModeLiters.addEventListener("click", () => setCalcMode("liters"));
  els.calcInput.addEventListener("input", () => {
    renderCalculatorResult();
    renderCalculatorChips();
  });

  els.infoBtn.addEventListener("click", () => {
    els.infoModal.classList.remove("hidden");
  });
  els.closeModalBtn.addEventListener("click", () => {
    els.infoModal.classList.add("hidden");
  });
  els.infoModal.addEventListener("click", (e) => {
    if (e.target === els.infoModal) {
      els.infoModal.classList.add("hidden");
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  loadData(false);
  setInterval(() => {
    if (state.latest) {
      els.countdownText.textContent = formatCountdownToThursday1500ICT();
    }
  }, 60000);
})();
