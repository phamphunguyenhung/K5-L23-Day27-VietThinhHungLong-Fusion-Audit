# Bảng đúng/sai của bộ kiểm tra · Day 27 (Nhóm VietThinhHungLong — Nhánh C)

## 1. Bảng Precision theo luật (đã xác nhận 8/8 cờ qua 19 lượt mở ảnh trong `audit_log.csv`)

| Luật | Sequence | Cờ báo | Đã xem | Đúng | Sai | Precision (đúng/đã xem) | Ghi chú |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| calib_step | sequence_01 | 1 | 1 | 1 | 0 | 1/1 (100%) | cam03 frame 8–19 (1.10 deg; xác nhận frame 8 xe đỗ T2=15.8 px, xe chạy T7=23.6 px cùng lệch) |
| moving_only | sequence_03 | 1 | 1 | 1 | 0 | 1/1 (100%) | cam05 frame 0–9 (moving-static 9.7 px; xác nhận frame 4 xe đỗ T6=2.7 px vs xe chạy T7=11.1 px) |
| size_plausible | sequence_04 | 1 | 1 | 1 | 0 | 1/1 (100%) | track 5 frame 0–19 (l=9.50 m tràn khỏi thân xe con trên cam01 frame 5) |
| size_drift | sequence_01 | 1 | 1 | 1 | 0 | 1/1 (100%) | track 3 frame 10–19 (l tăng 4.35 -> 5.44 m, +25% trên cam05 frame 2 & 15) |
| yaw_flip | sequence_03 | 1 | 1 | 1 | 0 | 1/1 (100%) | track 2 frame 6–9 (đảo hướng -180° -> 0° trên cam01 frame 5 & 7) |
| implied_speed | sequence_03 | 2 | 2 | 2 | 0 | 2/2 (100%) | track 4 & track 6 frame 11–12 (84.5 m/s; xác nhận tráo ID trên cam03 frame 11 & 12) |
| no_support | sequence_04 | 1 | 1 | 1 | 0 | 1/1 (100%) | track 90 frame 4–11 (0 pts trên mặt đường; ảnh cam01 frame 7 là mặt đường trống, ghost box) |
| support_drop | sequence_01..04 | 0 | 0 | 0 | 0 | 0/0 (không cờ) | Luật bổ sung (giảm <30% baseline LiDAR) |
| ground_float | sequence_01..04 | 0 | 0 | 0 | 0 | 0/0 (không cờ) | Luật bổ sung (lệch cao độ mặt đất >0.30 m) |
| **Tổng cộng** | **sequence_01..04** | **8** | **8** | **8** | **0** | **8/8 (100%)** | **19/30 lượt mở ảnh** (seq01: 6, seq02: 3, seq03: 6, seq04: 4; dư 11 lượt cho holdout) |

**Sequence sạch (`sequence_02`) và điều chỉnh ngưỡng:**
- `sequence_02` cho **0 cờ** trên cả 8 luật với bộ ngưỡng trong `ket-qua/thresholds.yaml` (residual trung vị toàn sequence 2.5 px, max 4.6 px; `size_cv` max 0.000; `max_yaw_jump_deg` max 0.0°; `max_step_speed` 13.6 m/s) và đã kiểm mẫu trực quan cả 3 camera (`cam01` 3.7 px, `cam03` 0.9 px, `cam05` 5.5 px) không phát hiện lỗi bỏ sót.
- Khi đối chiếu `sequence_02` sạch cùng phân bố 41 track của `sequence_01..04`, nhóm giữ `calib_deg: 0.5`, đặt `moving_speed_ms: 1.5` (nằm giữa khoảng trống xe đỗ `≤ 0.75 m/s` và xe chạy `≥ 6.77 m/s`), `size_cv: 0.04` (gấp ~2x p95=0.021 để không báo giả trên jitter nhỏ), `yaw_jump_deg: 90` và `v_max_car_ms: 35` (trên max thực tế 14.1 m/s).

---

## 2. Nhánh C · Phân biệt Calibration vs Synchronization (CUSUM + Regression + Xe đỗ/Xe chạy)

| Sequence | Camera | Xe đỗ (px, n) | Xe chạy (px, n) | Chênh lệch (chạy - đỗ) | CUSUM change point | OLS theo vận tốc (`slope`, `intercept`, `R²`, `n`) | Kết luận cơ chế |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| sequence_01 | cam01 | 2.41 (120) | 2.01 (69) | -0.40 px | Không (maxS=0.5) | `-0.005`, `2.82 px`, `R²=0.000`, `n=189` | Bình thường |
| **sequence_01** | **cam03** | **15.84 (80)** | **13.28 (69)** | **-2.57 px** | **Frame 8** (`2.36 -> 19.25 px`, maxS=187.0) | Sau CP: `-0.100`, **`20.70 px`**, `R²=0.012`, `n=85` | **Calibration step** (cả xe đỗ 18.71 px & xe chạy 20.53 px cùng lệch sau frame 8, slope ~0) |
| sequence_01 | cam05 | 2.44 (100) | 2.15 (60) | -0.29 px | Không (maxS=0.2) | `0.003`, `2.71 px`, `R²=0.000`, `n=160` | Bình thường |
| sequence_02 | cam01 | 1.70 (100) | 2.31 (70) | +0.61 px | Không (maxS=0.0) | `0.061`, `2.10 px`, `R²=0.032`, `n=170` | Bình thường (sạch) |
| sequence_02 | cam03 | 1.60 (60) | 3.06 (71) | +1.46 px | Không (maxS=0.0) | `0.111`, `2.06 px`, `R²=0.063`, `n=131` | Bình thường (sạch) |
| sequence_02 | cam05 | 2.07 (80) | 2.50 (60) | +0.43 px | Không (maxS=0.7) | `0.032`, `2.50 px`, `R²=0.010`, `n=140` | Bình thường (sạch) |
| sequence_03 | cam01 | 2.19 (120) | 1.71 (69) | -0.48 px | Không (maxS=0.0) | `-0.041`, `2.81 px`, `R²=0.009`, `n=189` | Bình thường |
| sequence_03 | cam03 | 2.05 (80) | 2.23 (69) | +0.17 px | Không (maxS=0.0) | `0.042`, `2.16 px`, `R²=0.019`, `n=149` | Bình thường |
| **sequence_03** | **cam05** | **2.08 (100)** | **9.59 (61)** | **+7.51 px** | Không (maxS=1.3; lệch ở frame 0–9) | **`+1.981`**, `1.28 px`, **`R²=0.244`**, `n=161` | **Temporal Sync** (xe đỗ khớp 2.08 px, xe chạy lệch tuyến tính theo vận tốc) |
| sequence_04 | cam01 | 2.58 (120) | 2.09 (76) | -0.50 px | Không (maxS=0.5) | `-0.084`, `4.10 px`, `R²=0.017`, `n=196` | Bình thường |
| sequence_04 | cam03 | 1.79 (60) | 2.92 (76) | +1.12 px | Không (maxS=0.0) | `0.089`, `2.34 px`, `R²=0.037`, `n=136` | Bình thường |
| sequence_04 | cam05 | 3.08 (80) | 2.31 (63) | -0.78 px | Không (maxS=0.8) | `-0.115`, `4.03 px`, `R²=0.071`, `n=143` | Bình thường |

**Giải thích phân biệt Calibration vs Synchronization:**
- **Calibration (`sequence_01 · cam03` từ frame 8):** Khi ma trận ngoại chuẩn camera–LiDAR bị lệch góc, **mọi vật thể bất kể vận tốc** đều chiếu lệch cùng hướng/biên độ (`static = 18.71 px`, `moving = 20.53 px` sau frame 8; `intercept = 20.70 px`, `slope ≈ 0`).
- **Synchronization (`sequence_03 · cam05` frame 0–9):** Khi camera và LiDAR lệch timestamp $\Delta t$, xe đỗ không dịch chuyển nên residual giữ nguyên ở baseline (`2.08 px`), trong khi xe chạy dịch chuyển $v \cdot \Delta t$ khiến residual tăng tuyến tính theo vận tốc (`slope = +1.981 px/(m/s)`, `moving - static = +7.51 px` toàn sequence và `+9.7 px` trong đoạn frame 0–9).

**Recall (Nhánh C):**
- Trên tập các mẫu/cờ đã kiểm độc lập bằng mắt qua **19 lượt mở ảnh** trong `ket-qua/audit_log.csv` (gồm cả 8 cờ báo và 6 lượt kiểm mẫu camera sạch ở `seq01..04`), tổng số lỗi thật phát hiện được là **8 lỗi**, và bộ kiểm tra bắt được **8/8 lỗi** (`recall trên tập đã kiểm = 8/8 = 100%`, `0` lỗi bỏ sót trong 6 lượt kiểm mẫu camera sạch).
- *Giới hạn mẫu số:* Con số `8/8` chỉ có giá trị trong phạm vi 19 lượt `(seq, frame, track, cam)` đã mở ảnh, không suy rộng thành recall tuyệt đối cho toàn bộ các frame chưa mở.
