# Báo cáo cá nhân — BuiVanThinh-2A202604040

- **Họ tên:** Bùi Văn Thịnh
- **MSSV:** 2A202604040
- **Vai trò (P2):** Người chạy lệnh (`labkit`, `fusion_checks_l2.py`, giữ tên tệp)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P2 — Người chạy lệnh: chạy `labkit --health`, `fusion_checks_l2.py` (8 luật), và các checkpoint kiểm tra |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `v_max_car_ms: 35` dựa trên tốc độ bước lớn nhất ở seq sạch/bình thường là `14.1 m/s`, còn ID swap ở seq 03 là `84.5 m/s` |
| Một cờ tôi đã xem trên CVAT | (Chờ thành viên tự điền sau khi mở ảnh trên CVAT: seq / frame / track / cam, đúng hay sai, vì sao) |
| Một lần tôi đổi ý khi thấy số liệu mới | (Chờ thành viên tự điền) |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | CUSUM change point kết hợp chênh lệch trung vị `moving - static` (px) |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi lệch đồng bộ thời gian (Temporal Synchronization); mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để đảm bảo đánh giá holdout công bằng, không điều chỉnh ngưỡng theo dữ liệu kiểm tra.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - (a) Tráo nhãn ID (`ID swap`) giữa hai xe hoặc (b) lỗi dịch tâm cuboid. Mở 1 frame chuyển tiếp trên CVAT xem hai xe có đổi ID cho nhau không.
