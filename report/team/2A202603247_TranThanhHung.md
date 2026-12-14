# Báo cáo cá nhân — TranThanhHung-2A202603247

- **Họ tên:** Trần Thành Hùng
- **MSSV:** 2A202603247
- **Vai trò (P1):** Trưởng guideline (chốt ngưỡng `thresholds.yaml`, ghi lý do từ phân bố)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P1 — Trưởng guideline: phân tích 41 track trong `track_health_01..04.csv`, chốt ngưỡng trong `ket-qua/thresholds.yaml` và trình bày căn cứ phân bố cho từng ngưỡng |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `moving_speed_ms: 1.5`: tốc độ trung vị của xe đỗ cao nhất là `0.75 m/s` (seq04 track 3), xe chạy thấp nhất là `6.77 m/s` (seq01 track 9), n=41. `1.5` nằm trong khoảng trống 0.75–6.77 m/s, tức là tách cụm, không lấy trung bình hai loại xe |
| Một cờ tôi đã xem trên CVAT | _(Tự điền sau khi xem ảnh: seq / frame / track / cam, Confirm hay Reject, con số bạn thấy)_ |
| Một lần tôi đổi ý khi thấy số liệu mới | _(Tự điền: lúc đầu bạn nghĩ gì, con số nào làm bạn đổi ý)_ |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | So xe đỗ với xe chạy trên cùng camera. `sequence_01/cam03`: từ frame 8 cả xe đỗ (trung vị 17.8 px) lẫn xe chạy (20.5 px) cùng lệch, trước frame 8 chỉ 1.3 / 2.9 px → calibration. `sequence_03/cam05` frame 0–9: xe đỗ khớp (1.9 px) còn xe chạy lệch 11.3 px → đồng bộ thời gian |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi lệch đồng bộ thời gian (Temporal Synchronization) giữa camera và LiDAR; mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để giữ tính khách quan của tập holdout, tránh rò rỉ dữ liệu (data leakage) và overfitting ngưỡng theo lỗi của `sequence_05`.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - Hai nguyên nhân: (a) ID swap giữa 2 xe ở 2 frame liên tiếp, hoặc (b) sai vị trí cuboid / nhảy tâm đột ngột. Mở 1 ảnh tại cặp frame chuyển tiếp để kiểm tra track ID có nhảy sang xe khác không.
