# Báo cáo cá nhân — PhamPhuNguyenHung-2A202604062

- **Họ tên:** Phạm Phú Nguyễn Hưng
- **MSSV:** 2A202604062
- **Vai trò (P5):** Điều phối (giữ giờ, 5 slide, Nhánh C & CVAT Bonus)

## Ghi nhận cá nhân

| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P5 — Điều phối: dựng pipeline Nhánh C (CUSUM, OLS, bảng xe đỗ/chạy), xây dựng `ket-qua/tinh-nang/fusion_audit_assistant.py` + Web Workspace `https://day27-fusion-audit.pages.dev` (Cloudflare Pages + D1), hoàn thiện 5 slide `ket-qua/present.pdf`, chạy kiểm định holdout `sequence_05` sau tag `lock-d27` và điều phối GitHub nhóm |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `moving_px: 6.0` dựa trên phân bố `median_residual_px` (n=40 tracks, median=`2.55 px`, MAD=`0.80 px`, p95=`4.89 px`) — chọn `6.0 px` (> p95 + 1 px) để tách sai số đồng bộ xe chạy khỏi nhiễu tĩnh; kết hợp `moving_speed_ms: 1.5` nằm giữa cụm xe đỗ (`≤ 0.75 m/s`) và cụm xe chạy (`≥ 6.77 m/s`) |
| Một cờ tôi đã xem / đối chiếu | Đối chiếu `sequence_03` / `cam05` / frame `0–9` (cờ `moving_only`) và `sequence_01` / `cam03` / frame `8–19` (cờ `calib_step`) bằng bộ phân tích Nhánh C (`fusion_audit_assistant.py`) + nhật ký xác nhận của nhóm (`ket-qua/audit_log.csv`): tại `seq 03 cam05`, xe đỗ `track 6` khớp (`2.7 px`) còn xe chạy `track 7` lệch `11.1 px` (`OLS slope = +1.981 px/(m/s)`, `R² = 0.244`) → **Temporal Sync (`SNS`)**; còn `seq 01 cam03` nhảy CUSUM tại frame 8 (`2.36 -> 19.25 px`, `maxS = 187.0`) với cả xe đỗ (`18.71 px`) và xe chạy (`20.53 px`) cùng lệch → **Calibration step (`SNS`)** |
| Một lần tôi đổi ý khi thấy số liệu mới | Ban đầu khi chạy CUSUM trên `sequence_03 · cam05`, thấy `maxS = 1.3` (không vượt ngưỡng kích hoạt change-point) nên tưởng `cam05` không bị lỗi liên tục. Nhưng khi đối chiếu bảng **xe đỗ (`2.08 px`) vs xe chạy (`9.59 px`)** và biểu đồ theo từng frame, phát hiện lỗi đồng bộ xảy ra ngay từ **đầu sequence (frame 0–9)** khiến giá trị nền `baseline_med` bị kéo lên, từ đó kết hợp cả 3 bằng chứng (`moving-static`, `CUSUM`, `OLS`) thay vì chỉ nhìn riêng chỉ số CUSUM |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | Kết hợp **CUSUM change point + so sánh trung vị xe đỗ/xe chạy + hệ số góc OLS theo vận tốc (`slope`)**: Calibration làm mọi vật thể bất kể vận tốc đều lệch (`intercept` cao, `slope ≈ 0`, ví dụ `seq 01 cam03`: `intercept=20.70 px`, `slope=-0.100`; `seq 05 cam01`: `intercept=14.76 px`, `slope=-0.268`); ngược lại, lỗi đồng bộ chỉ kéo lệch xe chạy tỷ lệ thuận với vận tốc (`slope > 0`, xe đỗ vẫn khớp ~2 px) |

## Exit ticket (3 câu)

1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - **Lỗi lệch đồng bộ thời gian (`Temporal Synchronization`)** giữa camera và LiDAR. Xe đỗ có vận tốc `v ≈ 0` nên chênh lệch thời gian `Δt` không làm lệch vị trí (`v · Δt ≈ 0`), còn xe chạy dịch chuyển quãng đường tỷ lệ thuận với tốc độ (`v · Δt`), tạo ra độ lệch trên ảnh.
   - **Mã nguyên nhân:** `SNS` (lệch timestamp/trigger cảm biến) hoặc `PRC` (lỗi ghép timestamp trong pipeline tiền xử lý).

2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để giữ tính khách quan của tập kiểm định holdout (`sequence_05`), tránh **data leakage** và **overfitting** ngưỡng theo lỗi riêng của `sequence_05`. Chỉ khi chốt và gắn tag `lock-d27` trước khi mở `sequence_05` thì kết quả đánh giá mới phản ánh đúng năng lực tổng quát hóa của bộ luật.

3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - **Hai nguyên nhân có thể:** (1) **ID swap** — hai xe bị tráo `track_id` cho nhau giữa hai frame liên tiếp (như `track 3` và `track 8` trong `sequence_05` frame 14–15 đạt `95` và `91 m/s`); (2) **Lỗi đặt vị trí cuboid 3D** — box bị kéo nhảy sang vị trí sai dù không có xe thứ hai.
   - **Một lượt mở ảnh để phân biệt:** Mở **1 frame ngay tại bước nhảy** (`frame t`) trên camera bao quát cả hai vị trí: nếu thấy hai chiếc xe thật và track vừa nhảy sang ôm đúng chiếc xe kia → **ID swap**; nếu cuboid nhảy vào khoảng trống hoặc lệch khỏi xe duy nhất → **lỗi đặt vị trí cuboid 3D**.
