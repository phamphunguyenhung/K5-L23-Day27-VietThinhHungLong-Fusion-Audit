# Báo cáo cá nhân — NguyenXuanViet-2A202604045

- **Họ tên:** Nguyễn Xuân Việt
- **MSSV:** 2A202604045
- **Vai trò (P3):** Trưởng nhật ký (`audit_log.csv`, giữ quỹ 30 lượt)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P3 — Trưởng nhật ký: quản lý `ket-qua/audit_log.csv`, giữ quỹ ≤ 30 lượt (≤ 3/track, ≤ 10/seq) bằng Smart Audit Queue |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `no_support_frames: 3` vì track thật có ≥ 10 điểm LiDAR/frame, còn ghost `track 90` có `0 điểm` trong 8 frame liên tiếp |
| Một cờ tôi đã xem trên CVAT | (Chờ thành viên tự điền sau khi mở ảnh trên CVAT: seq / frame / track / cam, đúng hay sai, vì sao) |
| Một lần tôi đổi ý khi thấy số liệu mới | (Chờ thành viên tự điền) |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | Kiểm tra đồng thời 1 xe đỗ và 1 xe chạy trên cùng camera/frame |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi đồng bộ thời gian camera–LiDAR (`Temporal Sync`); mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Tránh chỉnh ngưỡng theo tập kiểm định holdout làm sai lệch kết quả đánh giá tổng quát.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - ID swap giữa 2 track hoặc cuboid bị đặt nhảy vị trí. Mở 1 lượt ảnh tại frame nhảy tốc độ để xem ID có chuyển sang xe khác hay không.

