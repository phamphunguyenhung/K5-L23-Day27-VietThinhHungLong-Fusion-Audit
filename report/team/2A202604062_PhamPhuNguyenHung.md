# Báo cáo cá nhân — PhamPhuNguyenHung-2A202604062

- **Họ tên:** Phạm Phú Nguyễn Hưng
- **MSSV:** 2A202604062
- **Vai trò (P5):** Điều phối (giữ giờ, 5 slide, CVAT bonus)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P5 — Điều phối: dựng pipeline Nhánh C (CUSUM, OLS), Fusion Audit Assistant (Bonus), 5 slide PDF và điều phối GitHub |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `moving_px: 6.0` dựa trên p95 `median_residual_px = 4.89 px` (MAD=0.80 px, n=40) |
| Một cờ tôi đã xem trên CVAT | (Chờ thành viên tự điền sau khi mở ảnh trên CVAT: seq / frame / track / cam, đúng hay sai, vì sao) |
| Một lần tôi đổi ý khi thấy số liệu mới | (Chờ thành viên tự điền) |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | Sự kết hợp giữa CUSUM change point (`seq 01 cam03` frame 8) và OLS regression (`seq 03 cam05` slope `+1.981 px/(m/s)`) |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi lệch đồng bộ thời gian (`Temporal Synchronization`) giữa camera và LiDAR; mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để đảm bảo tính khách quan của kiểm định holdout, không chỉnh sửa ngưỡng sau khi biết dữ liệu kiểm tra.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - Hai nguyên nhân: (a) `ID swap` giữa hai track hoặc (b) box 3D bị kéo lệch/nhảy vị trí. Chỉ cần mở 1 lượt ảnh tại frame chuyển tiếp để đối chiếu track ID trên ảnh.
