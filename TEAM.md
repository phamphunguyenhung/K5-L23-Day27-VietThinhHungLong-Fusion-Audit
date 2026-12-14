# Team · Day 27

## Thông tin nhóm

- Tên nhóm (mã nhóm): `VietThinhHungLong`
- Lớp / Level: `K5-L2`
- Nhánh thực hiện: `C`
- Repo nhóm: `K5-L23-Day27-VietThinhHungLong-Fusion-Audit` (https://github.com/phamphunguyenhung/K5-L23-Day27-VietThinhHungLong-Fusion-Audit)

## Thành viên

Điền đầy đủ thành viên (4–5 người). Dùng cột `Bí danh` (`P1` … `P5`) khi ghi cột `reviewer` trong `ket-qua/audit_log.csv`.

| STT | Họ tên | MSSV | Email | Bí danh | Vai trò |
| --: | ------ | ---- | ----- | ------- | ------- |
|   1 | Trần Thành Hùng | 2A202603247 | | P1 | Trưởng guideline (chốt ngưỡng `thresholds.yaml`, ghi lý do từ phân bố) |
|   2 | Bùi Văn Thịnh | 2A202604040 | | P2 | Người chạy lệnh (`labkit`, `fusion_checks_l2.py`, giữ tên tệp) |
|   3 | Nguyễn Xuân Việt | 2A202604045 | | P3 | Trưởng nhật ký (`audit_log.csv`, giữ quỹ 30 lượt) |
|   4 | Trần Nguyễn Phi Long | 2A202604058 | | P4 | Trưởng QC (`qc6.csv`, kiểm mỗi nhận định có một con số) |
|   5 | Phạm Phú Nguyễn Hưng | 2A202604062 | | P5 | Điều phối (giữ giờ, 5 slide, CVAT bonus) |

Chia sequence 01–04 cho các máy: một sequence chỉ nằm trên một máy CVAT; ai mở ảnh của sequence nào thì sang máy đó. Trưởng nhật ký là người duy nhất ghi `audit_log.csv` để quỹ 30 lượt không bị đếm trùng.

## Ghi nhận T1 · Ba nhân chứng (frame 0, sequence 01)

- Xe đỗ track: `track 1` (`0.58 m/s`, residual `cam01: 1.0 px`, `cam05: 1.4 px`), `track 2` (`0.57 m/s`, `cam01: 0.9 px`, `cam03: 1.1 px`)
- Xe chạy track: `track 7` (`13.05 m/s`, `cam01: 0.8 px`, `cam03: 3.0 px`, `cam05: 2.3 px`), `track 10` (`13.36 m/s`, `cam01: 1.6 px`, `cam03: 1.1 px`, `cam05: 1.0 px`)
- Nhân chứng đang bất đồng (nếu có): Tại frame 0 cả 3 nhân chứng đồng thuận (`0.3–3.4 px`); từ frame 8 trở đi `cam03` lệch calibration (`1.10 deg`) trên cả xe đỗ lẫn xe chạy, và `track 3` phình kích thước từ frame 10 (`+25%`).

## Cá nhân

Mỗi thành viên tạo một báo cáo riêng trong `report/team/` theo dạng:

```text
report/team/MSSV_HoTen.md
```

Ví dụ: `report/team/2A20260001_NguyenVanAn.md`.
