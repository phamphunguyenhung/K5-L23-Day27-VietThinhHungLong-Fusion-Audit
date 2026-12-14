# Xưởng tính năng CVAT · Nhóm VietThinhHungLong

Chỉ ghi số tổng hợp. Không dán ảnh, ảnh chụp màn hình hay nhãn gốc.

## Nhật ký chỗ đau khi dùng CVAT

| # | Đang làm gì | Tốn bao nhiêu (click / giây / frame phải lướt) | Mong CVAT làm gì | Bản trả phí có chưa? |
| --- | --- | --- | --- | --- |
| 1 | Tìm đúng frame & camera của 8 cờ từ 4 file `flags_01..04.csv` | ~8–12 click + gõ số frame/camera thủ công mỗi cờ | Có hàng đợi cờ ưu tiên sắp sẵn `(seq, frame, cam, track)` | Không |
| 2 | Phân biệt lỗi calibration vs lệch đồng bộ bằng mắt trên CVAT | Phải lật qua lại giữa xe đỗ và xe chạy nhiều frame (~30–60s/cam) | Hiện ngay biểu đồ CUSUM, chênh lệch xe đỗ/xe chạy và hồi quy theo vận tốc | Không |
| 3 | Kiểm soát quỹ 30 lượt (≤3/track, ≤10/seq) khi 5 người cùng kiểm | Dễ mở trùng `(seq, frame, track, cam)` hoặc quên điền `reason/finding` | Cảnh báo realtime lượt trùng, đếm quỹ theo track/seq và xuất đúng schema `audit_log.csv` | Không |

## Thẻ 1 · Smart Audit Queue

| Mục | Nội dung |
| --- | --- |
| Nguồn | Chỗ đau số 1 trong nhật ký |
| Lỗi thật hoặc chỗ đau hôm nay | 8 cờ trải trên `seq 01, 03, 04` (`cam03` frame 8–19, `cam05` frame 0–9, `track 2/3/4/5/6/90`); cần điều phối tối đa 24 lượt cho seq 01–04 để chừa 6 lượt cho holdout |
| Họ lỗi | thao tác CVAT |
| Người gán nhãn đang khổ ở đâu | Phải tự lọc 4 file CSV, chọn frame đại diện cho các đoạn dài 8–20 frame và tránh mở trùng khi 5 người kiểm |
| Hành vi mong muốn trong CVAT | Khi nạp `flags_01..04.csv`, công cụ tự xếp hạng cờ theo độ nghiêm trọng, chọn frame đại diện và xuất danh sách kiểm tối ưu trong quỹ |
| CVAT hiện có | Từ v2.84.0 đã chiếu cuboid lên ảnh ngữ cảnh (`cam01/cam03/cam05`) |
| Còn thiếu | Chưa có panel hàng đợi cờ theo luật fusion & ngân sách kiểm ảnh |
| Tier | ⭐⭐ |

## Thẻ 2 · Calibration & Sync Inspector (CUSUM + Regression)

| Mục | Nội dung |
| --- | --- |
| Nguồn | Lỗi `seq 01 · cam03 · frame 8–19` (`1.10 deg`, `19.25 px`) và `seq 03 · cam05 · frame 0–9` (`moving-static 9.7 px`) |
| Họ lỗi | calibration / đồng bộ |
| Người gán nhãn đang khổ ở đâu | Nhìn cuboid lệch trên 1 frame đơn lẻ không phân biệt được camera bị lệch góc (calibration) hay lệch timestamp (sync) |
| Hành vi mong muốn trong CVAT | Khi chọn camera, hệ thống tự chạy CUSUM tìm điểm gãy, so sánh trung vị xe đỗ/xe chạy và hồi quy residual theo vận tốc |
| CVAT hiện có | Hiển thị wireframe cuboid trên ảnh để kiểm bằng mắt |
| Còn thiếu | Chưa có thống kê residual theo vận tốc và phát hiện change-point tự động |
| Tier | ⭐⭐⭐ |

## Thẻ 3 · Audit Budget Guard

| Mục | Nội dung |
| --- | --- |
| Nguồn | Chỗ đau số 3 trong nhật ký |
| Lỗi thật hoặc chỗ đau hôm nay | Quỹ cứng 30 lượt toàn nhóm, ≤3 lượt/track, ≤10 lượt/seq; sai schema hoặc thiếu `reason/finding` sẽ rớt checkpoint `flags` |
| Họ lỗi | thao tác CVAT |
| Người gán nhãn đang khổ ở đâu | Ghi tay vào CSV dễ vượt giới hạn track/seq, trùng lượt hoặc thiếu cột bắt buộc |
| Hành vi mong muốn trong CVAT | Khi ghi nhật ký, bộ kiểm soát tự đếm realtime theo track/seq, chặn lượt trùng và báo lỗi ngay nếu thiếu `reason/finding` |
| CVAT hiện có | Không giới hạn hoặc đếm số lượt mở ảnh QC theo track/ngân sách |
| Còn thiếu | Chưa có budget guard tích hợp xuất `audit_log.csv` |
| Tier | ⭐ |

---

## Tính năng đã làm thật: Fusion Audit Assistant (gộp Thẻ 1 + Thẻ 2 + Thẻ 3)

**Chạy lại (3 dòng lệnh, từ gốc repo, không cần GPU/cloud):**

```bash
python ket-qua/tinh-nang/fusion_audit_assistant.py analyze --data data --thresholds ket-qua/thresholds.yaml --out-json local/branch_c_metrics.json
python ket-qua/tinh-nang/fusion_audit_assistant.py queue --flags-dir ket-qua --out local/audit_queue.html
python ket-qua/tinh-nang/fusion_audit_assistant.py guard --log ket-qua/audit_log.csv
```

**Đầu ra:**
- `local/branch_c_metrics.json` & stdout: bảng CUSUM change point, chênh lệch xe đỗ/xe chạy và hệ số hồi quy OLS theo từng `(seq, cam)`.
- `local/audit_queue.html`: giao diện hàng đợi tối giản (mở bằng trình duyệt local) có bộ đếm quỹ realtime, ô Confirm/Reject/Uncertain, ô nhập `finding` và nút xuất dòng CSV cho `ket-qua/audit_log.csv`.
- `guard`: kiểm tra trực tiếp `ket-qua/audit_log.csv` (tổng lượt ≤ 30, ≤ 3/track, ≤ 10/seq, 0 lượt trùng, 0 dòng thiếu trường).

**Số đo trước / sau (Protocol đo khi nhóm thực hiện trên CVAT):**

| Sequence | Trước (cách cũ: mở tay từ CSV) | Sau (có Fusion Audit Assistant) | Ghi chú |
| --- | --- | --- | --- |
| 01 | Chưa đo (cần bấm giờ mở tay 2 cờ) | Chờ đo sau phiên CVAT | Mẫu số: 2 cờ (`calib_step`, `size_drift`), dự kiến 3–4 lượt |
| 02 | Chưa đo (rà tay kiểm sequence sạch) | 0 cờ + CUSUM maxS ≤ 0.7 (0s lọc cờ) | Mẫu số: 10 track, 170–140 obs/cam |
| 03 | Chưa đo (cần bấm giờ mở tay 4 cờ) | Chờ đo sau phiên CVAT | Mẫu số: 4 cờ (`moving_only`, `yaw_flip`, 2×`implied_speed`), dự kiến 6–8 lượt |
| 04 | Chưa đo (cần bấm giờ mở tay 2 cờ) | Chờ đo sau phiên CVAT | Mẫu số: 2 cờ (`size_plausible`, `no_support`), dự kiến 3–4 lượt |

**Giới hạn đã biết:**
- Công cụ chỉ xếp hạng và gợi ý frame đại diện từ số liệu 2D/3D, **không tự động xem ảnh** và không thay thế xác nhận bằng mắt trên CVAT.
- CUSUM nhạy với tham số `drift_k=1.0`, `threshold_h=5.0`; lỗi sync chỉ xảy ra ở đầu sequence (`seq 03 cam05` frame 0–9) làm `baseline_med` ban đầu bị kéo lên nên cần kết hợp thêm bảng xe đỗ/xe chạy và OLS regression.

**Dùng AI?** Có: dùng AI hỗ trợ viết mã nguồn `ket-qua/tinh-nang/fusion_audit_assistant.py` và phân tích số liệu CSV/JSON; **không** gửi hình ảnh hay dữ liệu cảm biến lên AI.

**Tốn lượt mở ảnh?** Không (0 lượt cho khâu sinh hàng đợi và phân tích số liệu; các lượt mở ảnh thực tế sẽ được thành viên ghi vào `ket-qua/audit_log.csv`).
