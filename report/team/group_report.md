# Báo cáo tổng hợp nhóm · Day 27 (`VietThinhHungLong`)

- **Nhánh thực hiện:** C (CUSUM, hồi quy theo vận tốc, bảng xe đỗ/xe chạy, 2 luật bổ sung + CVAT Bonus)
- **Repo nhóm:** `https://github.com/phamphunguyenhung/K5-L23-Day27-VietThinhHungLong-Fusion-Audit`

## 1. Tóm tắt số liệu `sequence_01..04` (n = 41 tracks)
- `speed_ms`: tách 2 cụm rõ rệt — xe đỗ `≤ 0.58 m/s`, xe chạy `6.77 – 13.36 m/s`.
- `median_residual_px`: median `2.55 px`, MAD `0.80 px`, p95 `4.89 px`, max `8.50 px`.
- `size_cv`: p95 `0.021`, outlier `0.111` (`sequence_01`, track 3).
- `max_yaw_jump_deg`: p95 `0.0°`, outlier `180.0°` (`sequence_03`, track 2).
- `flags_01..04.csv`: tổng **8 cờ** (`seq 01`: 2, `seq 02`: 0 sạch, `seq 03`: 4, `seq 04`: 2).

## 2. Kết quả Nhánh C (Calibration vs Synchronization)
- **Calibration step (`sequence_01 · cam03` từ frame 8):** CUSUM phát hiện change point tại **frame 8** (`2.36 -> 19.25 px`, `maxS=187.0`). Sau frame 8, cả xe đỗ (`18.71 px`) lẫn xe chạy (`20.53 px`) đều lệch tương đương (`OLS intercept = 20.70 px`, `slope = -0.100`, `R² = 0.012`). Mã gốc: `SNS`.
- **Temporal Synchronization (`sequence_03 · cam05` frame 0–9):** Xe đỗ giữ nguyên baseline (`2.08 px`, `n=100`), xe chạy lệch `9.59 px` (`n=61`, chênh `+7.51 px` toàn seq và `+9.7 px` đoạn 0–9). Hồi quy `OLS slope = +1.981 px/(m/s)`, `R² = 0.244` (`n=161`). Mã gốc: `SNS`.

## 3. CVAT Bonus & Trạng thái hiện tại
- Đã triển khai `ket-qua/tinh-nang/fusion_audit_assistant.py` (3 lệnh CLI) gồm Smart Audit Queue (`local/audit_queue.html`), Calibration & Sync Inspector (CUSUM + OLS) và Audit Budget Guard.
- **Việc còn chờ:** Thành viên xác nhận tối đa 30 lượt trên CVAT để điền `ket-qua/audit_log.csv` + precision/recall thực tế, sau đó tag `lock-d27` và chạy holdout `sequence_05` khi coach phát dữ liệu.
