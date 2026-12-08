# Xăng Hôm Nay (iPhone Widget & PWA)

Ứng dụng xem nhanh giá xăng dầu Việt Nam (theo bảng giá bán lẻ **Petrolimex** Vùng 1 & Vùng 2) hoạt động giống app **Thời tiết** trên iPhone, **0 đồng chi phí vận hành** nhờ GitHub Actions + GitHub Pages + Scriptable.

## Cấu trúc dự án

- `scraper/fetch_prices.py` — Script Python thuần thư viện chuẩn lấy giá bán lẻ Petrolimex (kèm nguồn dự phòng), tính chênh lệch tăng/giảm và xuất ra JSON.
- `scraper/test_fetch_prices.py` — Bộ unit test cho scraper.
- `.github/workflows/update-prices.yml` — GitHub Actions tự động chạy hằng ngày & chạy dày vào chiều thứ Năm (khung 15:00 giờ VN).
- `docs/` — Giao diện Web App (PWA) phong cách iOS Weather (kèm máy tính đổ xăng nhanh & biểu đồ lịch sử) và dữ liệu `docs/data/latest.json`, `docs/data/history.json`.
- `ios/xang-hom-nay-widget.js` — Script cho app **Scriptable** trên iPhone để đưa Widget giá xăng ra Màn hình chính & Màn hình khóa.

---

## 1. Chạy thử ngay trên máy Windows

Mở PowerShell tại thư mục dự án và chạy:

```powershell
python -m http.server 8000 -d docs
```

Sau đó mở trình duyệt vào `http://localhost:8000` để xem giao diện ứng dụng.

Để chạy bộ test scraper:

```powershell
python -m unittest discover -s scraper -v
```

---

## 2. Đưa lên GitHub (Miễn phí & Tự động cập nhật)

1. Tạo một repository **Public** mới trên GitHub (ví dụ tên `xang-hom-nay`).
2. Push toàn bộ thư mục này lên nhánh `main`:

```powershell
git init
git add .
git commit -m "init: xang hom nay app and widget"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

3. Vào tab **Actions** trên GitHub repo -> nếu GitHub hỏi bật workflow thì bấm **I understand my workflows, go ahead and enable them**. Bạn có thể bấm **Update Fuel Prices -> Run workflow** để chạy thử ngay lập tức.

---

## 3. Bật GitHub Pages để tạo link app & dữ liệu JSON

1. Trên GitHub repo, vào **Settings -> Pages**.
2. Ở mục **Build and deployment -> Source**, chọn **Deploy from a branch**.
3. Chọn Branch **`main`**, thư mục **`/docs`**, rồi bấm **Save**.
4. Chờ ~1 phút, GitHub sẽ cấp link trang web dạng:
   `https://YOUR_USERNAME.github.io/YOUR_REPO/`
   (File dữ liệu JSON sẽ nằm ở `https://YOUR_USERNAME.github.io/YOUR_REPO/data/latest.json`).

---

## 4. Cài Widget ra Màn hình chính & Màn hình khóa iPhone

1. Trên iPhone, tải app miễn phí **Scriptable** từ App Store.
2. Mở Scriptable -> bấm dấu **`+`** góc trên bên phải để tạo script mới, đặt tên là `Xăng Hôm Nay`.
3. Copy toàn bộ nội dung file `ios/xang-hom-nay-widget.js` dán vào script đó.
4. Sửa 2 dòng đầu trong script thành đường dẫn GitHub Pages của bạn:
   ```js
   const DATA_URL = "https://YOUR_USERNAME.github.io/YOUR_REPO/data/latest.json";
   const PWA_URL = "https://YOUR_USERNAME.github.io/YOUR_REPO/";
   ```
   *(Tuỳ chọn: sửa `DEFAULT_REGION = 2` nếu bạn ở Vùng 2, hoặc `DEFAULT_FUEL_KEYWORD = "E5"` / `"DO"` nếu hay đổ loại khác).*
5. Bấm nút **Play (▶)** ở góc dưới phải để xem trước Widget.
6. **Đưa ra Màn hình chính (Home Screen):**
   - Nhấn giữ vùng trống trên Màn hình chính iPhone -> bấm **`+` (Sửa -> Thêm tiện ích)** -> tìm **Scriptable**.
   - Chọn cỡ **Nhỏ (2×2)** hoặc **Trung bình (4×2)** -> chạm vào Widget vừa thêm -> ở mục **Script** chọn `Xăng Hôm Nay`.
   - *(Mẹo nâng cao)*: Ở ô **Parameter**, có thể nhập `V2|RON 95-III` hoặc `V1|E5` để tạo nhiều Widget hiển thị từng loại xăng khác nhau.
7. **Đưa ra Màn hình khóa (Lock Screen):**
   - Nhấn giữ Màn hình khóa -> **Tuỳ chỉnh** -> chạm vào khung tiện ích dưới đồng hồ (hoặc dòng trên ngày tháng) -> chọn **Scriptable** -> chọn Script `Xăng Hôm Nay`.

---

## 5. Cài App toàn màn hình lên iPhone (PWA)

1. Mở **Safari** trên iPhone và truy cập link GitHub Pages: `https://YOUR_USERNAME.github.io/YOUR_REPO/`.
2. Bấm biểu tượng **Chia sẻ (Share)** ở thanh dưới cùng -> chọn **Thêm vào MH chính (Add to Home Screen)**.
3. Từ nay mỗi lần bạn **chạm vào Widget**, iPhone sẽ mở thẳng ứng dụng này toàn màn hình để xem đầy đủ bảng giá, tính nhanh đổ bao nhiêu tiền được mấy lít và xem biểu đồ xu hướng.
