# Báo cáo cá nhân — BuiVanThinh-2A202604040

- **Họ tên:** Bùi Văn Thịnh
- **MSSV:** 2A202604040
- **Vai trò (P2):** Người chạy lệnh (`labkit`, `fusion_checks_l2.py`, giữ tên tệp)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P2 — Người chạy lệnh: chạy `labkit --health`, `fusion_checks_l2.py` (8 luật), và các checkpoint kiểm tra |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `v_max_car_ms: 35` dựa trên tốc độ bước lớn nhất ở seq sạch/bình thường là `14.1 m/s`, còn ID swap ở seq 03 là `84.5 m/s` |
| Một cờ tôi đã xem trên CVAT | Chưa mở xác nhận cờ trong `audit_log.csv` (mới kiểm T1 làm quen `sequence_01`, frame 0, `track 1` / `track 7` đều khớp `0.8–1.0 px`). Cờ ưu tiên kiểm trên CVAT: `sequence_01`, frame 8–19, `cam03` (`calib_step` = `1.10 deg`) và `sequence_03`, frame 11–12, `track 4 & 6` (`implied_speed` = `84.5 m/s`) |
| Một lần tôi đổi ý khi thấy số liệu mới | Ở `sequence_01`, frame 0 cả 3 nhân chứng đều khớp (`0.3–3.4 px`) nên ban đầu tưởng sequence sạch; nhưng khi chạy `fusion_checks_l2.py` và CUSUM thấy `cam03` nhảy lệch từ frame 8 (`2.36 -> 19.25 px`, `1.10 deg`, xe đỗ `18.71 px` & xe chạy `20.53 px`), nên đổi sang kết luận `calib_step` (`SNS`) từ frame 8 |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | CUSUM change point kết hợp chênh lệch trung vị `moving - static` (px) |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi lệch đồng bộ thời gian (Temporal Synchronization); mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để đảm bảo đánh giá holdout công bằng, không điều chỉnh ngưỡng theo dữ liệu kiểm tra.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - (a) Tráo nhãn ID (`ID swap`) giữa hai xe hoặc (b) lỗi dịch tâm cuboid. Mở 1 frame chuyển tiếp trên CVAT xem hai xe có đổi ID cho nhau không.
