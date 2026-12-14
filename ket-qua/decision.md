# Quyết định QC 6 · Day 27 (Nhóm VietThinhHungLong)

> Nguyên tắc: Quyết định theo **đơn vị nhỏ nhất có bằng chứng** (camera từ frame F, một track, đoạn frame, hoặc cả sequence). Các hạng mục chưa có xác nhận mắt trên CVAT hoặc chưa mở holdout đều giữ **Hold** kèm điều kiện mở lại rõ ràng.

## 1. Bảng quyết định theo đơn vị nhỏ nhất

| Sequence | Đơn vị áp dụng | Quyết định | Mã gốc | Bằng chứng số liệu | Điều kiện mở lại (Re-open / Release) |
| --- | --- | --- | --- | --- | --- |
| `sequence_01` | `cam03` từ **frame 8–19** | **Rework** | `SNS` | `calib_step` = 1.10 deg; CUSUM CP tại frame 8 (`2.36 -> 19.25 px`); cả xe đỗ (`18.71 px`) và xe chạy (`20.53 px`) cùng lệch, `OLS intercept=20.70 px` | Hiệu chuẩn lại extrinsic `cam03` từ frame 8 để median residual ≤ 5 px (`< 0.5 deg`) |
| `sequence_01` | `track 3` **frame 10–19** | **Rework** | `LBL` | `size_drift` +25% so với 3 frame đầu (`size_cv = 0.111`) | Sửa lại kích thước cuboid 3D `track 3` khớp với frame 0–9 và điểm LiDAR |
| `sequence_01` | `cam01`, `cam05` | **Hold** | — | Residual bình thường (`2.01–2.44 px`), chưa xác nhận mẫu trên CVAT | Mở kiểm mẫu 1 lượt trên CVAT để xác nhận trước khi Release |
| `sequence_02` | Toàn sequence (`cam01, cam03, cam05`) | **Hold** | — | 0 cờ trên cả 8 luật; `CUSUM maxS ≤ 0.7`, `static 1.60–2.07 px`, `moving 2.31–3.06 px` | Mở kiểm 1–2 lượt mẫu ngẫu nhiên trên CVAT xác nhận không bỏ sót lỗi trước khi Release |
| `sequence_03` | `cam05` **frame 0–9** | **Rework** | `SNS` | `moving_only` = `9.7 px`; toàn seq `moving-static = +7.51 px` (`9.59 vs 2.08 px`); `OLS slope = +1.981 px/(m/s)` (`R²=0.244`) | Đồng bộ lại timestamp `cam05` đoạn frame 0–9 để `moving - static < 6.0 px` |
| `sequence_03` | `track 2` **frame 6–9** | **Rework** | `LBL` | `yaw_flip`: nhảy góc `180.0 deg` tại frame 6 | Lật lại hướng heading (`yaw`) `track 2` frame 6–9 trên CVAT |
| `sequence_03` | `track 4 & track 6` **frame 11–12** | **Rework** | `LBL` | `implied_speed = 84.5 m/s` (ID swap giữa 2 track) | Tách và nối đúng `track_id` cho `track 4` và `track 6` từ frame 11–12 |
| `sequence_04` | `track 5` **frame 0–19** | **Rework** | `LBL` | `size_plausible`: `l=9.50 m, w=1.77 m, h=1.50 m`, `median_residual = 8.5 px` | Sửa kích thước `track 5` về kích thước xe con thực tế (`3.0–6.0 m`) khớp LiDAR |
| `sequence_04` | `track 90` **frame 4–11** | **Rework** | `LBL` | `no_support`: `0 điểm LiDAR` trong 8 frame liên tiếp (ghost cuboid) | Xác minh trên ảnh CVAT và xóa box ma `track 90` frame 4–11 |
| `sequence_05` | Toàn sequence (Holdout) | **Hold** | `chua_kiem` | Chưa có dữ liệu holdout (`sequence_05`) | Chờ coach phát `sequence_05`, chạy `fusion_checks_l2.py` 1 lần sau `lock-d27` và cập nhật quyết định |
