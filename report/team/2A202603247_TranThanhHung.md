# Báo cáo cá nhân — TranThanhHung-2A202603247

- **Họ tên:** Trần Thành Hùng
- **MSSV:** 2A202603247
- **Vai trò (P1):** Trưởng guideline (chốt ngưỡng `thresholds.yaml`, ghi lý do từ phân bố)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P1 — Trưởng guideline: phân tích `track_health_01..04.csv` (41 tracks) và chốt 6 ngưỡng trong `ket-qua/thresholds.yaml` |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `moving_speed_ms: 1.5` dựa trên phân bố `speed_ms` tách 2 cụm (xe đỗ `≤ 0.58 m/s`, xe chạy `≥ 6.77 m/s`, n=41) |
| Một cờ tôi đã xem trên CVAT | (Chờ thành viên tự điền sau khi mở ảnh trên CVAT: seq / frame / track / cam, đúng hay sai, vì sao) |
| Một lần tôi đổi ý khi thấy số liệu mới | (Chờ thành viên tự điền) |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | So sánh xe đỗ vs xe chạy kết hợp CUSUM và hệ số góc OLS theo vận tốc |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi lệch đồng bộ thời gian (Temporal Synchronization) giữa camera và LiDAR; mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để giữ tính khách quan của tập holdout, tránh rò rỉ dữ liệu (data leakage) và overfitting ngưỡng theo lỗi của `sequence_05`.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - Hai nguyên nhân: (a) ID swap giữa 2 xe ở 2 frame liên tiếp, hoặc (b) sai vị trí cuboid / nhảy tâm đột ngột. Mở 1 ảnh tại cặp frame chuyển tiếp để kiểm tra track ID có nhảy sang xe khác không.
