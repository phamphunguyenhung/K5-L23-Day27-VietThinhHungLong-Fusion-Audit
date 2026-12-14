# Báo cáo cá nhân — TranNguyenPhiLong-2A202604058

- **Họ tên:** Trần Nguyễn Phi Long
- **MSSV:** 2A202604058
- **Vai trò (P4):** Trưởng QC (`qc6.csv`, kiểm mỗi nhận định có một con số)

## Ghi nhận cá nhân
| Câu | Trả lời của tôi |
| --- | --- |
| Vai của tôi hôm nay | P4 — Trưởng QC: tổng hợp `ket-qua/qc6.csv` (15 tổ hợp seq×cam) và `ket-qua/decision.md` theo đơn vị nhỏ nhất |
| Một ngưỡng tôi đề xuất, con số làm căn cứ | `size_cv: 0.04` dựa trên phân bố `size_cv` (n=41, p95=0.021, outlier `seq 01 track 3` = 0.111) |
| Một cờ tôi đã xem trên CVAT | (Chờ thành viên tự điền sau khi mở ảnh trên CVAT: seq / frame / track / cam, đúng hay sai, vì sao) |
| Một lần tôi đổi ý khi thấy số liệu mới | (Chờ thành viên tự điền) |
| Calibration hay đồng bộ: dấu hiệu tôi tin nhất | Hệ số góc OLS theo vận tốc (`slope`) và độ lệch xe đỗ (`static_med_px`) |

## Exit ticket (3 câu — thành viên tự hoàn thiện)
1. **Xe đỗ khớp ảnh nhưng xe chạy lệch 10 px. Lỗi nhiều khả năng ở đâu, mã nguyên nhân gì?**
   - Lỗi đồng bộ thời gian (`Temporal Synchronization`); mã nguyên nhân: `SNS` (hoặc `PRC`).
2. **Vì sao phải khóa ngưỡng trước khi chạy sequence 05?**
   - Để giữ đúng quy trình holdout: ngưỡng phải được chốt từ tập phát triển `01–04` trước khi nhìn thấy `05`.
3. **Cờ `implied_speed` báo 80 m/s ở một xe con. Hai nguyên nhân có thể, và một lượt mở ảnh để phân biệt.**
   - (a) Tráo ID giữa 2 xe hoặc (b) lỗi gán vị trí box 3D. Mở 1 frame ngay tại thời điểm nhảy để kiểm tra hai xe trên ảnh.
