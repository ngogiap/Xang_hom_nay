# Xăng Hôm Nay (iPhone Widget & PWA)

Ứng dụng xem nhanh giá xăng dầu Việt Nam (theo bảng giá bán lẻ **Petrolimex** Vùng 1 & Vùng 2) hoạt động giống app **Thời tiết** trên iPhone, **0 đồng chi phí vận hành** nhờ GitHub Actions + GitHub Pages + Scriptable.

## Cấu trúc dự án

- `scraper/fetch_prices.py` — Script Python thuần thư viện chuẩn lấy giá bán lẻ Petrolimex (kèm nguồn dự phòng), tính chênh lệch tăng/giảm và xuất ra JSON.
- `scraper/test_fetch_prices.py` & `scraper/test_regions.py` — Bộ unit test cho scraper và bảng phân vùng 63 tỉnh + hải đảo.
- `.github/workflows/update-prices.yml` — GitHub Actions tự động chạy hằng ngày & chạy dày vào chiều thứ Năm (khung 15:00 giờ VN).
- `docs/` — Giao diện Web App (PWA) phong cách iOS Weather (tự động nhận Vùng 1/Vùng 2 theo GPS offline trên máy, máy tính đổ xăng nhanh & biểu đồ lịch sử) và dữ liệu `docs/data/latest.json`, `docs/data/history.json`.
- `ios/xang-hom-nay-widget.js` — Script cho app **Scriptable** trên iPhone (đã điền sẵn link `ngogiap/Xang_hom_nay` và hỗ trợ tự nhận vùng qua vị trí iOS).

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
4. File đã điền sẵn đường dẫn repo **`ngogiap/Xang_hom_nay`** của bạn (nếu đổi repo khác thì sửa 2 dòng `DATA_URL` và `PWA_URL` ở đầu file).
   - **Tự động theo vùng đi tới (`AUTO_DETECT_LOCATION = true`):** Widget tự dùng GPS mức thành phố (`~3km`, không theo dõi liên tục, không gửi tọa độ ra ngoài) để tự đổi giữa Vùng 1 và Vùng 2 khi bạn di chuyển qua các tỉnh/hải đảo.
   - *(Tuỳ chọn: sửa `DEFAULT_FUEL_KEYWORD = "RON 95-V"` hoặc `"E5"` / `"DO"` nếu hay đổ loại khác, hoặc tắt `AUTO_DETECT_LOCATION = false` nếu chỉ muốn cố định 1 vùng).*
5. Bấm nút **Play (▶)** ở góc dưới phải để xem trước Widget (lần đầu iOS hỏi quyền Vị trí cho Scriptable → chọn **Cho phép khi dùng ứng dụng / Luôn cho phép** để Widget tự nhận vùng).
6. **Đưa ra Màn hình chính (Home Screen):**
   - Nhấn giữ vùng trống trên Màn hình chính iPhone -> bấm **`+` (Sửa -> Thêm tiện ích)** -> tìm **Scriptable**.
   - Chọn cỡ **Nhỏ (2×2)** hoặc **Trung bình (4×2)** -> chạm vào Widget vừa thêm -> ở mục **Script** chọn `Xăng Hôm Nay`.
   - *(Mẹo nâng cao)*: Ở ô **Parameter**, có thể nhập `RON 95-V` (giữ tự động GPS), hoặc `V2|RON 95-III` / `V1|E5` để khóa cố định vùng cho từng Widget riêng.
7. **Đưa ra Màn hình khóa (Lock Screen):**
   - Nhấn giữ Màn hình khóa -> **Tuỳ chỉnh** -> chạm vào khung tiện ích dưới đồng hồ (hoặc dòng trên ngày tháng) -> chọn **Scriptable** -> chọn Script `Xăng Hôm Nay`.

---

## 5. Cài App toàn màn hình lên iPhone (PWA)

1. Mở **Safari** trên iPhone và truy cập link GitHub Pages: `https://ngogiap.github.io/Xang_hom_nay/`.
2. Bấm biểu tượng **Chia sẻ (Share)** ở thanh dưới cùng -> chọn **Thêm vào MH chính (Add to Home Screen)**.
3. Trong app, chạm nút **`📍 Tự động`** để app tự nhận diện tỉnh/vùng ngay trên máy (100% offline từ bảng tọa độ `docs/regions.js`, không gửi vị trí đi đâu) — hoặc chuyển tay `Vùng 1` / `Vùng 2` bất cứ lúc nào.
