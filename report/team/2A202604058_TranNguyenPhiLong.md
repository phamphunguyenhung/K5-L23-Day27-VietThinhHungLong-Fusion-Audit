# Báo cáo cá nhân — TranNguyenPhiLong-2A202604058

- **Họ tên:** Trần Nguyễn Phi Long
- **MSSV:** 2A202604058
- **Vai trò (P4):** Trưởng QC (`qc6.csv`, kiểm mỗi nhận định có một con số)

## Ghi nhận cá nhân

| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P4 — Trưởng QC: rà soát số liệu toàn bộ `ket-qua/thresholds.yaml`, `ket-qua/check_report.md`, thực hiện xác nhận trực quan 19 lượt (`ket-qua/audit_log.csv`), chốt `ket-qua/qc6.csv` (15 tổ hợp seq×cam) và `ket-qua/decision.md` theo đơn vị nhỏ nhất |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `size_cv: 0.04` dựa trên phân bố `size_cv` (n=41 track, median=0.000, p95=0.021, outlier `sequence_01` track 3 = `0.1111`); đồng thời hiệu chỉnh căn cứ `moving_speed_ms: 1.5` vì cụm xe đỗ thực tế đạt tối đa `0.75 m/s` (`sequence_04` track 3) chứ không phải `0.58 m/s` |
| Một cờ tôi đã xem trên CVAT | `sequence_04` / frame 7 / `track 90` / `cam01` (cờ `no_support`): **Đúng** — khung cuboid chiếu lên mặt đường trống giữa hai xe, không có vật thể trên ảnh, không có 2D detection và có `0` điểm LiDAR trên mặt đường (37 điểm bên trong hộp chỉ là điểm mặt đường bị lọc bỏ bởi ngưỡng `z > z_bottom + 0.2 m`), xác nhận ghost box (`LBL`) |
| Một lần tôi đổi ý khi thấy số liệu mới | Khi kiểm `sequence_04` `track 90` bằng raw point cloud thấy `37` điểm trong hộp, ban đầu nghi là cờ báo giả do vật thể nhỏ/xa; nhưng khi đối chiếu bộ lọc nền đường (`0 pts` trên `z_bottom + 0.2 m`) và mở ảnh `cam01` frame 7 thấy mặt đường hoàn toàn trống, tôi đổi kết luận sang xác nhận **ghost cuboid (`LBL`)** và chuyển `sequence_04` `cam01` từ `Hold` sang `Rework` |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | So sánh đồng thời **xe đỗ vs xe chạy** trên cùng camera + **hệ số góc OLS theo vận tốc (`slope`)**: nếu xe đỗ cũng lệch mạnh (`18.71 px`) ngang xe chạy (`20.53 px`) và `slope ≈ 0` (`sequence_01 · cam03`) thì là calibration; nếu xe đỗ khớp (`2.08 px`) còn xe chạy tăng tuyến tính theo tốc độ (`slope = +1.981 px/(m/s)`, `sequence_03 · cam05`) thì là đồng bộ thời gian |

## Exit ticket (3 câu)

1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - **Lỗi đồng bộ thời gian (`Temporal Synchronization`)** giữa cảm biến camera và LiDAR (hoặc pipeline ghép timestamp). Vì xe đỗ có vận tốc `v ≈ 0` nên độ lệch thời gian `Δt` không gây dịch chuyển (`v · Δt ≈ 0`), trong khi xe đang chạy dịch chuyển một đoạn tỷ lệ với vận tốc `v · Δt`, tạo ra sai số hình chiếu tăng tuyến tính theo tốc độ.
   - **Mã nguyên nhân gốc:** `SNS` (lệch đồng hồ/trigger cảm biến) hoặc `PRC` (lỗi ghép timestamp trong pipeline tiền xử lý).

2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để đảm bảo tính **độc lập của tập holdout (`sequence_05`)**, tránh hiện tượng **data leakage / overfitting ngưỡng** theo lỗi của chính tập kiểm tra. Nếu xem trước `sequence_05` rồi mới chỉnh ngưỡng thì độ chính xác (precision/recall) đo được trên holdout sẽ bị thổi phồng giả tạo, không phản ánh khả năng tổng quát hóa của bộ luật khi triển khai trên lô dữ liệu mới.

3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - **Hai nguyên nhân có thể:**
     1. **ID swap (tráo nhãn `track_id`)** giữa hai xe khác nhau ở hai frame liên tiếp (như `track 4` và `track 6` tại `sequence_03` frame 11–12 đạt `84.5 m/s`).
     2. **Lỗi nhảy vị trí / đặt sai tọa độ 3D cuboid** (hoặc outlier cục bộ của một track ở 1 frame khiến tâm hộp nhảy vọt dù không có xe thứ hai tại vị trí đích).
   - **Một lượt mở ảnh để phân biệt:** Mở **1 frame ngay tại thời điểm nhảy** (ví dụ frame `t`, trên camera bao quát được cả vị trí cũ lẫn vị trí mới của track): nếu thấy **hai xe thật** và hai track vừa đổi ID cho nhau (hoặc track đang ôm khít một xe thứ hai có sẵn từ trước) → **ID swap**; nếu cuboid của track nhảy sang vùng không khớp với xe thứ hai nào (trượt khỏi thân xe cũ ra khoảng trống/lệch vị trí) → **lỗi đặt vị trí cuboid 3D**.
