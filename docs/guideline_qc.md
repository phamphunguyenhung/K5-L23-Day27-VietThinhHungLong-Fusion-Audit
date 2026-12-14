# Guideline Kiểm Định Camera–LiDAR · Day 27 (Nhóm VietThinhHungLong)

> **Mục tiêu:** Cả nhóm 5 người kiểm nhanh, chính xác 7 họ lỗi trên `sequence_01..04` trong ngân sách **≤ 24 lượt** (để dành **6 lượt** cho `sequence_05` holdout; tổng quỹ cứng **30 lượt**, tối đa **3 lượt/track**, **10 lượt/sequence**).

---

## 1. Phân công & Nguyên tắc giữ quỹ

| Bí danh | Thành viên | Vai trò | Nhiệm vụ chính |
| :---: | --- | --- | --- |
| **P1** | Trần Thành Hùng | Trưởng guideline | Đối chiếu ngưỡng `ket-qua/thresholds.yaml` với kết quả xem ảnh |
| **P2** | Bùi Văn Thịnh | Người chạy lệnh | Chạy `labkit`, `fusion_checks_l2.py`, kiểm tra `flags_holdout.csv` |
| **P3** | Nguyễn Xuân Việt | Trưởng nhật ký | **Người duy nhất ghi `ket-qua/audit_log.csv`**, giữ quỹ ≤ 30 lượt |
| **P4** | Trần Nguyễn Phi Long | Trưởng QC | Cập nhật `ket-qua/qc6.csv`, `ket-qua/decision.md` sau khi có kết quả CVAT |
| **P5** | Phạm Phú Nguyễn Hưng | Điều phối | Chốt `present.pdf`, điều phối thuyết trình 6' + CVAT Bonus |

**Quy tắc vàng:**
1. **Không tự điền `checked=yes`, `correct=yes` hay `finding`** nếu chưa mở ảnh xác nhận thật trên CVAT.
2. Mỗi lượt mở ảnh ghi **1 dòng** vào `ket-qua/audit_log.csv` với đủ `seq,frame,track_id,cam,reviewer,reason,finding`.
3. Chạy `python ket-qua/tinh-nang/fusion_audit_assistant.py guard --log ket-qua/audit_log.csv` sau mỗi lần cập nhật để chặn trùng lượt và vượt quỹ.

---

## 2. Hướng dẫn nhận diện 7 loại lỗi trên CVAT

Mở file hàng đợi ưu tiên `local/audit_queue.html` trên trình duyệt (đã xếp sẵn **12 lượt ưu tiên**) và kiểm trên CVAT theo bảng sau:

| # | Họ lỗi (`rule`) | Vị trí cần mở | Dấu hiệu nhận diện bằng mắt trên CVAT | Mã gốc (`qc6.csv`) | Quyết định đề xuất |
| :-: | --- | --- | --- | :---: | --- |
| 1 | **Calibration step** (`calib_step`) | `sequence_01` · `cam03` · **frame 8–19** | Từ frame 8 trở đi, **cả xe đỗ lẫn xe chạy** đều bị lệch wireframe cuboid sang một bên (`~19 px / 1.10°`). Frame 0–7 khớp bình thường. | `SNS` | **Rework** `cam03` từ frame 8 |
| 2 | **Size drift** (`size_drift`) | `sequence_01` · `track 3` · **frame 10–19** | So với frame 0–9, cuboid `track 3` từ frame 10 phình dài bất thường (`+25%`, `size_cv=0.111`), thừa ra ngoài cụm điểm LiDAR & ảnh 2D. | `LBL` | **Rework** `track 3` frame 10–19 |
| 3 | **Temporal sync** (`moving_only`) | `sequence_03` · `cam05` · **frame 0–9** | **Xe đỗ khớp sát** (`~2 px`), trong khi **xe chạy lệch rõ** theo chiều xe chạy (`+9.7 px`). Khác hẳn Calibration ở chỗ xe đỗ không lệch. | `SNS` (hoặc `PRC`) | **Rework** sync `cam05` frame 0–9 |
| 4 | **Yaw flip** (`yaw_flip`) | `sequence_03` · `track 2` · **frame 6–9** | Hướng đầu xe (trục X / mũi tên cuboid) bị **quay ngược 180°** so với frame 5 và frame 10. | `LBL` | **Rework** `track 2` frame 6–9 |
| 5 | **ID swap** (`implied_speed`) | `sequence_03` · `track 4` & `track 6` · **frame 11–12** | Tại frame 11→12, `track 4` và `track 6` **đổi ID cho nhau** (tính ra tốc độ nhảy `84.5 m/s`). | `LBL` | **Rework** `track 4` & `6` từ frame 11 |
| 6 | **Oversized cuboid** (`size_plausible`) | `sequence_04` · `track 5` · **frame 0–19** | Box xe con dài tới `l=9.50 m` (gấp đôi xe con bình thường, `median_residual=8.5 px`), trùm ra ngoài thân xe trên ảnh. | `LBL` | **Rework** `track 5` frame 0–19 |
| 7 | **Ghost cuboid** (`no_support`) | `sequence_04` · `track 90` · **frame 4–11** | Trong cuboid **không có điểm LiDAR** (`0 pts`) và trên ảnh camera tại vị trí chiếu **không có xe**. | `LBL` (hoặc `MDL`) | **Rework** xóa `track 90` frame 4–11 |

*(Kiểm tra đối chứng `sequence_02`: 0 cờ trên cả 8 luật; mở 1–2 lượt ngẫu nhiên xác nhận sạch trước khi chuyển từ `Hold` sang `Release`.)*

---

## 3. Quy trình 4 bước thực hiện nhanh

1. **Mở hàng đợi:** Mở `local/audit_queue.html` (chạy lại nếu cần: `python ket-qua/tinh-nang/fusion_audit_assistant.py queue`).
2. **Xác nhận trên CVAT:** Với từng dòng trong hàng đợi, mở đúng `(seq, frame, cam, track)` trên CVAT (`http://localhost:8080`). Chọn `Confirm` / `Reject` / `Uncertain` và ghi rõ con số nhìn thấy vào ô `Finding` (ví dụ: `cam03 frame 8 lệch phải ~19px cả xe đỗ track 2 và xe chạy track 7`).
3. **Cập nhật hồ sơ T3:**
   - Dán các dòng đã xuất vào `ket-qua/audit_log.csv` (P3 giữ).
   - Điền `checked=yes` và `correct=yes/no` cho các cờ đã xem trong `ket-qua/flags_01..04.csv`.
   - Cập nhật bảng Precision/Recall trong `ket-qua/check_report.md` và `flags_confirmed` / `flags_false` trong `ket-qua/qc6.csv`.
   - Tự hoàn thiện phần ghi nhận cá nhân + Exit ticket trong `report/team/<MSSV>_<HoTen>.md`.
4. **Kiểm tra & Khóa `lock-d27` (trước khi mở `sequence_05`):**
   ```powershell
   python ket-qua/tinh-nang/fusion_audit_assistant.py guard --log ket-qua/audit_log.csv
   python -m labkit --checkpoint flags
   git add ket-qua/ report/team/
   git commit -m "chore: complete CVAT verification and lock thresholds"
   git tag lock-d27
   git push origin HEAD
   git push origin lock-d27
   ```

---

## 4. Quy trình Holdout (`sequence_05` — chỉ chạy sau khi có tag `lock-d27`)

```powershell
python scripts/fusion_checks_l2.py --seq data/sequence_05 --thresholds ket-qua/thresholds.yaml --out ket-qua/flags_holdout.csv
python -m labkit --checkpoint holdout
# Dùng tối đa 6 lượt còn lại trong quỹ 30 để xác nhận cờ holdout -> cập nhật qc6.csv & decision.md
python -m labkit --checkpoint submit
```
