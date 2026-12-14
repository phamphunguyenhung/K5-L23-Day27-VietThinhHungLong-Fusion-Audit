# @status: ACTIVE_SSOT
# @ttl: permanent
# @owner: P5
# @created: 2026-12-14
# @expires: never
"""Generate V2 Research Presentation (ket-qua/present.html) with pure inline vector SVGs from SSOT data."""
import base64
import csv
import json
import sys
from pathlib import Path

import numpy as np
import qrcode
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from fusion_checks_l2 import DEFAULTS, load_context  # noqa: E402
from day27_geometry import cuboid_corners, project_points, velo_to_cam  # noqa: E402

BG = "#F7F6F2"
NAVY = "#14242D"
TEAL = "#126D75"
SLATE = "#596B73"
RED = "#C74D43"
AMBER = "#D99A32"
GREEN = "#37866B"


def b64_img(path: Path) -> str:
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{data}"


def make_qr_b64(url: str) -> str:
    import io
    qr = qrcode.QRCode(box_size=5, border=1)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color=NAVY, back_color="#FFFFFF")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"


def svg_projection_panel(ctx1, frame_idx: int, box_color: str, title: str, badge_text: str) -> str:
    """Render tight-cropped vector projection of seq_01 cam03 centered on T2, T4, T6, T8 (x: 960..1300, y: 410..600)."""
    vx0, vy0, vw, vh = 960, 410, 335, 185
    EDGES = [(0,1),(2,3),(4,5),(6,7),(0,2),(2,6),(6,4),(4,0),(1,3),(3,7),(7,5),(5,1)]
    K = ctx1["calib"]["intrinsic"]["cam03"]
    ext = velo_to_cam(ctx1["calib"]["cam_to_velo_by_frame"]["cam03"][frame_idx])
    dets = ctx1["dets"][frame_idx].get("cam03") or []
    objs = [fr["objects"] for fr in ctx1["labels"] if fr["frame"] == frame_idx][0]

    elems = []
    # Subtle pixel grid
    for gx in range(1000, 1300, 100):
        elems.append(f'<line x1="{gx}" y1="{vy0}" x2="{gx}" y2="{vy0+vh}" stroke="#E2E8F0" stroke-width="0.6"/>')
    for gy in range(440, 600, 50):
        elems.append(f'<line x1="{vx0}" y1="{gy}" x2="{vx0+vw}" y2="{gy}" stroke="#E2E8F0" stroke-width="0.6"/>')

    # 2D detections (ground truth image vehicle boxes)
    for x0, y0, x1, y1 in dets:
        if x1 < vx0 or x0 > vx0 + vw:
            continue
        elems.append(
            f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{x1-x0:.1f}" height="{y1-y0:.1f}" '
            f'fill="{GREEN}" fill-opacity="0.10" stroke="{GREEN}" stroke-width="1.8" stroke-dasharray="4 3"/>'
        )

    # 3D projected cuboids
    for obj in objs:
        pix, front = project_points(cuboid_corners(obj), K, ext)
        if not front.all():
            continue
        if pix[:, 0].max() < vx0 or pix[:, 0].min() > vx0 + vw:
            continue
        for a, b in EDGES:
            elems.append(
                f'<line x1="{pix[a,0]:.1f}" y1="{pix[a,1]:.1f}" x2="{pix[b,0]:.1f}" y2="{pix[b,1]:.1f}" '
                f'stroke="{box_color}" stroke-width="1.6"/>'
            )
        tx = max(vx0 + 4, float(pix[:, 0].min()))
        ty = max(vy0 + 14, float(pix[:, 1].min()) - 4)
        elems.append(
            f'<text x="{tx:.1f}" y="{ty:.1f}" fill="{box_color}" font-size="11" font-weight="800" font-family="Segoe UI, sans-serif">T{obj["track_id"]}</text>'
        )

    if frame_idx == 8:
        elems.append(f'<line x1="1040" y1="435" x2="1068" y2="462" stroke="{RED}" stroke-width="1.6" marker-end="url(#arrRed)"/>')
        elems.append(f'<text x="968" y="430" fill="{RED}" font-size="11.5" font-weight="800" font-family="Segoe UI, sans-serif">Lệch đồng loạt 15.8–23.6 px</text>')
    else:
        elems.append(f'<text x="968" y="430" fill="{GREEN}" font-size="11.5" font-weight="800" font-family="Segoe UI, sans-serif">Khớp 2D detection (1.7 px)</text>')

    return f"""
    <div style="display:flex;flex-direction:column;gap:8px;height:100%;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:20px;font-weight:800;color:{NAVY};">{title}</span>
        <span style="padding:4px 12px;border-radius:4px;background:{box_color};color:#fff;font-size:14px;font-weight:700;">{badge_text}</span>
      </div>
      <svg viewBox="{vx0} {vy0} {vw} {vh}" style="width:100%;height:100%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:8px;">
        <defs>
          <marker id="arrRed" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="{RED}" />
          </marker>
        </defs>
        {''.join(elems)}
      </svg>
    </div>"""


def svg_histogram(values, bins, threshold, thresh_label, title, xlabel, normal_left=True) -> str:
    W, H = 580, 560
    PL, PR, PT, PB = 58, 22, 48, 54
    pw, ph = W - PL - PR, H - PT - PB
    counts, edges = np.histogram(values, bins=bins)
    max_c = max(1, int(counts.max()))
    vmin, vmax = float(edges[0]), float(edges[-1])

    def sx(v):
        return PL + ((v - vmin) / max(1e-6, vmax - vmin)) * pw

    def sy(c):
        return PT + ph - (c / max_c) * ph

    tx = sx(threshold)
    bars = []
    # Shaded normal vs abnormal background
    if normal_left:
        bars.append(f'<rect x="{PL}" y="{PT}" width="{max(0, tx-PL):.1f}" height="{ph}" fill="{GREEN}" fill-opacity="0.08"/>')
        bars.append(f'<rect x="{tx:.1f}" y="{PT}" width="{max(0, PL+pw-tx):.1f}" height="{ph}" fill="{RED}" fill-opacity="0.08"/>')
    for i, c in enumerate(counts):
        x0, x1 = sx(edges[i]), sx(edges[i + 1])
        is_abn = (edges[i] + edges[i + 1]) / 2 > threshold
        col = RED if is_abn else TEAL
        bh = (c / max_c) * ph
        bars.append(f'<rect x="{x0+1:.1f}" y="{sy(c):.1f}" width="{max(2, x1-x0-2):.1f}" height="{bh:.1f}" fill="{col}" rx="2"/>')

    ticks_x = np.linspace(vmin, vmax, 5)
    axes_svg = [
        f'<line x1="{PL}" y1="{PT+ph}" x2="{PL+pw}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>',
        f'<line x1="{PL}" y1="{PT}" x2="{PL}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>',
        f'<line x1="{tx:.1f}" y1="{PT}" x2="{tx:.1f}" y2="{PT+ph}" stroke="{AMBER}" stroke-width="3" stroke-dasharray="6 4"/>',
        f'<rect x="{min(PL+pw-195, tx+6):.1f}" y="{PT+6}" width="188" height="26" rx="4" fill="{AMBER}"/>',
        f'<text x="{min(PL+pw-195, tx+6)+94:.1f}" y="{PT+24}" text-anchor="middle" fill="#fff" font-size="14" font-weight="800" font-family="Segoe UI, sans-serif">{thresh_label}</text>',
        f'<text x="{PL}" y="26" fill="{NAVY}" font-size="18" font-weight="800" font-family="Segoe UI, sans-serif">{title}</text>',
        f'<text x="{PL+pw/2:.1f}" y="{H-10}" text-anchor="middle" fill="{SLATE}" font-size="15" font-weight="600" font-family="Segoe UI, sans-serif">{xlabel}</text>',
        f'<text x="18" y="{PT+ph/2:.1f}" text-anchor="middle" transform="rotate(-90 18 {PT+ph/2:.1f})" fill="{SLATE}" font-size="14" font-weight="600" font-family="Segoe UI, sans-serif">Số track</text>',
    ]
    for tv in ticks_x:
        axes_svg.append(f'<text x="{sx(tv):.1f}" y="{PT+ph+20}" text-anchor="middle" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{tv:.1f}</text>')
    for cy in (0, max_c // 2, max_c):
        axes_svg.append(f'<text x="{PL-8}" y="{sy(cy)+5:.1f}" text-anchor="end" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{cy}</text>')

    return f'<svg viewBox="0 0 {W} {H}" style="width:100%;height:100%;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;">{"".join(bars)}{"".join(axes_svg)}</svg>'


def svg_calib_cusum(ctx1) -> str:
    W, H = 820, 420
    PL, PR, PT, PB = 64, 24, 38, 52
    pw, ph = W - PL - PR, H - PT - PB
    by_f = {}
    for r in ctx1["residuals"]:
        if r["cam"] == "cam03":
            by_f.setdefault(r["frame"], []).append(r["px"])
    fs = sorted(by_f.keys())
    meds = [float(np.median(by_f[f])) for f in fs]
    max_y = 24.0

    def sx(f):
        return PL + (f / 19.0) * pw

    def sy(y):
        return PT + ph - (y / max_y) * ph

    cp_x = sx(8)
    pts = " ".join(f"{sx(f):.1f},{sy(m):.1f}" for f, m in zip(fs, meds))
    circles = "".join(
        f'<circle cx="{sx(f):.1f}" cy="{sy(m):.1f}" r="{6 if f == 8 else 4.5}" fill="{RED if f >= 8 else TEAL}"/>'
        for f, m in zip(fs, meds)
    )
    ticks = "".join(
        f'<text x="{sx(f):.1f}" y="{PT+ph+22}" text-anchor="middle" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{f}</text>'
        for f in (0, 4, 8, 12, 16, 19)
    )
    yticks = "".join(
        f'<text x="{PL-10}" y="{sy(y)+5:.1f}" text-anchor="end" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{y}</text>'
        for y in (0, 5, 10, 15, 20)
    )
    return f"""<svg viewBox="0 0 {W} {H}" style="width:100%;height:100%;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;">
      <rect x="{PL}" y="{PT}" width="{cp_x-PL:.1f}" height="{ph}" fill="{GREEN}" fill-opacity="0.07"/>
      <rect x="{cp_x:.1f}" y="{PT}" width="{PL+pw-cp_x:.1f}" height="{ph}" fill="{RED}" fill-opacity="0.07"/>
      <line x1="{PL}" y1="{PT+ph}" x2="{PL+pw}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>
      <line x1="{PL}" y1="{PT}" x2="{PL}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>
      <line x1="{cp_x:.1f}" y1="{PT}" x2="{cp_x:.1f}" y2="{PT+ph}" stroke="{RED}" stroke-width="2.8" stroke-dasharray="6 4"/>
      <polyline fill="none" stroke="{NAVY}" stroke-width="2.5" points="{pts}"/>
      {circles}
      <text x="{PL+12}" y="{PT+26}" fill="{GREEN}" font-size="16" font-weight="800" font-family="Segoe UI, sans-serif">Trước f8: 2.36 px</text>
      <text x="{cp_x+12:.1f}" y="{PT+26}" fill="{RED}" font-size="16" font-weight="800" font-family="Segoe UI, sans-serif">CUSUM CP @ Frame 8 → 19.25 px (maxS=187.0)</text>
      <text x="{cp_x+14:.1f}" y="{sy(14):.1f}" fill="{NAVY}" font-size="15" font-weight="700" font-family="Segoe UI, sans-serif">Xe đỗ: 18.71 px | Xe chạy: 20.53 px (cùng lệch!)</text>
      <text x="{PL+pw/2:.1f}" y="{H-10}" text-anchor="middle" fill="{SLATE}" font-size="15" font-weight="600" font-family="Segoe UI, sans-serif">Frame (sequence_01 · cam03)</text>
      <text x="18" y="{PT+ph/2:.1f}" text-anchor="middle" transform="rotate(-90 18 {PT+ph/2:.1f})" fill="{SLATE}" font-size="15" font-weight="600" font-family="Segoe UI, sans-serif">Median residual (px)</text>
      {ticks}{yticks}
    </svg>"""


def svg_sync_ols(ctx3) -> str:
    W, H = 820, 420
    PL, PR, PT, PB = 64, 24, 38, 52
    pw, ph = W - PL - PR, H - PT - PB
    xs, ys = [], []
    for r in ctx3["residuals"]:
        if r["cam"] == "cam05":
            xs.append(ctx3["speeds"][r["track_id"]])
            ys.append(r["px"])
    x_arr, y_arr = np.array(xs), np.array(ys)
    slope, intercept = np.polyfit(x_arr, y_arr, 1)
    max_x, max_y = 14.5, 45.0  # zoom domain cleanly; note outliers >45px if any

    def sx(x):
        return PL + (x / max_x) * pw

    def sy(y):
        return PT + ph - (min(y, max_y) / max_y) * ph

    dots = "".join(
        f'<circle cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="4.5" fill="{TEAL if x < 1.5 else AMBER}" fill-opacity="0.72"/>'
        for x, y in zip(x_arr, y_arr)
    )
    x0, x1 = 0.0, 13.5
    y0, y1 = slope * x0 + intercept, slope * x1 + intercept
    ticks = "".join(
        f'<text x="{sx(x):.1f}" y="{PT+ph+22}" text-anchor="middle" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{x}</text>'
        for x in (0, 3, 6, 9, 12)
    )
    yticks = "".join(
        f'<text x="{PL-10}" y="{sy(y)+5:.1f}" text-anchor="end" fill="{SLATE}" font-size="14" font-family="Segoe UI, sans-serif">{y}</text>'
        for y in (0, 10, 20, 30, 40)
    )
    return f"""<svg viewBox="0 0 {W} {H}" style="width:100%;height:100%;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;">
      <line x1="{PL}" y1="{PT+ph}" x2="{PL+pw}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>
      <line x1="{PL}" y1="{PT}" x2="{PL}" y2="{PT+ph}" stroke="{SLATE}" stroke-width="1.5"/>
      {dots}
      <line x1="{sx(x0):.1f}" y1="{sy(y0):.1f}" x2="{sx(x1):.1f}" y2="{sy(y1):.1f}" stroke="{RED}" stroke-width="3"/>
      <text x="{sx(0.4):.1f}" y="{sy(14):.1f}" fill="{TEAL}" font-size="16" font-weight="800" font-family="Segoe UI, sans-serif">Xe đỗ (n=100): 2.08 px</text>
      <text x="{sx(6.2):.1f}" y="{PT+26}" fill="{AMBER}" font-size="16" font-weight="800" font-family="Segoe UI, sans-serif">OLS: slope = +1.981 px/(m/s) · R² = 0.244 (n=161)</text>
      <text x="{sx(7.5):.1f}" y="{sy(33):.1f}" fill="{RED}" font-size="15" font-weight="700" font-family="Segoe UI, sans-serif">Xe chạy (n=61): 9.59 px (f0–9: +9.7 px)</text>
      <text x="{PL+pw/2:.1f}" y="{H-10}" text-anchor="middle" fill="{SLATE}" font-size="15" font-weight="600" font-family="Segoe UI, sans-serif">Vận tốc track (m/s) — sequence_03 · cam05</text>
      <text x="18" y="{PT+ph/2:.1f}" text-anchor="middle" transform="rotate(-90 18 {PT+ph/2:.1f})" fill="{SLATE}" font-size="15" font-weight="600" font-family="Segoe UI, sans-serif">Residual (px)</text>
      {ticks}{yticks}
    </svg>"""


def main():
    th = {**DEFAULTS, **(yaml.safe_load((ROOT / "ket-qua/thresholds.yaml").read_text(encoding="utf-8")) or {})}
    ctx1 = load_context(ROOT / "data/sequence_01", th)
    ctx3 = load_context(ROOT / "data/sequence_03", th)

    health = []
    for s in ("01", "02", "03", "04"):
        with open(ROOT / f"ket-qua/track_health_{s}.csv", encoding="utf-8-sig") as f:
            health.extend(list(csv.DictReader(f)))
    speeds = [float(r["speed_ms"]) for r in health]
    res_meds = [float(r["median_residual_px"]) for r in health if r["median_residual_px"]]
    audit = list(csv.DictReader(open(ROOT / "ket-qua/audit_log.csv", encoding="utf-8-sig")))
    audit_used = len(audit)

    s1_left = svg_projection_panel(ctx1, 5, TEAL, "Frame 5 · Trước bất thường", "Bình thường · 1.7 px")
    s1_right = svg_projection_panel(ctx1, 8, RED, "Frame 8 · Tại điểm gãy", "Lệch đồng loạt · 15.8–23.6 px")
    s2_hist1 = svg_histogram(speeds, 14, 1.5, "moving_speed_ms = 1.5", "Phân bố vận tốc (n=41 tracks)", "Vận tốc (m/s)")
    s2_hist2 = svg_histogram(res_meds, 12, 6.0, "moving_px = 6.0 (p95=4.89)", "Phân bố residual trung vị (n=40)", "Residual (px)")
    s3_calib = svg_calib_cusum(ctx1)
    s3_sync = svg_sync_ols(ctx3)

    ws_b64 = b64_img(ROOT / "local/slides_assets/fig5_workspace_hq.png")
    qr_web = make_qr_b64("https://day27-fusion-audit.pages.dev/")
    qr_repo = make_qr_b64("https://github.com/phamphunguyenhung/K5-L23-Day27-VietThinhHungLong-Fusion-Audit")

    html_doc = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>Fusion Audit Research Presentation V2 — VietThinhHungLong</title>
<style>
  @page {{ size: 1920px 1080px; margin: 0; }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; padding: 0;
    background: {BG}; color: {NAVY};
    font-family: "Be Vietnam Pro", "Segoe UI", "Inter", sans-serif;
  }}
  .slide {{
    width: 1920px; height: 1080px;
    padding: 48px 56px 36px;
    background: {BG};
    display: flex; flex-direction: column; justify-content: space-between;
    page-break-after: always; overflow: hidden;
  }}
  .kicker {{ font-size: 16px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: {TEAL}; margin-bottom: 6px; }}
  h1 {{ font-size: 50px; line-height: 1.12; font-weight: 800; margin: 0 0 6px; color: {NAVY}; }}
  .sub {{ font-size: 24px; color: {SLATE}; margin: 0; font-weight: 500; }}
  .foot {{
    display: flex; justify-content: space-between; align-items: center;
    font-size: 16px; color: {SLATE};
    border-top: 1px solid #CBD5E1; padding-top: 10px;
  }}
  .grid-12 {{ display: grid; grid-template-columns: repeat(12, 1fr); gap: 24px; flex: 1; margin: 20px 0 14px; min-height: 0; }}
  .editorial-block {{ padding: 14px 20px; background: #FFFFFF; border-radius: 6px; }}
  .b-red {{ border-left: 6px solid {RED}; }}
  .b-amber {{ border-left: 6px solid {AMBER}; }}
  .b-teal {{ border-left: 6px solid {TEAL}; }}
  .b-green {{ border-left: 6px solid {GREEN}; }}
  .tag {{ display: inline-block; padding: 3px 10px; border-radius: 4px; font-size: 14px; font-weight: 800; }}
  .qc-matrix {{ width: 100%; border-collapse: collapse; font-size: 18px; }}
  .qc-matrix th, .qc-matrix td {{ border: 1.5px solid #CBD5E1; padding: 14px 12px; text-align: center; }}
  .qc-matrix th {{ background: {NAVY}; color: #FFFFFF; font-weight: 700; }}
  .st-rel {{ background: #E3F2EC; color: #1E5A45; font-weight: 800; }}
  .st-rew {{ background: #FBEAEA; color: #962E26; font-weight: 800; }}
  .st-hld {{ background: #FDF3DF; color: #946312; font-weight: 800; }}
</style>
</head>
<body>

<!-- SLIDE 01 -->
<section class="slide" id="slide-1">
  <div>
    <div class="kicker">01 / 05 · ĐẶT VẤN ĐỀ — FUSION AUDIT</div>
    <h1>Khi các cảm biến không còn đồng thuận.</h1>
    <p class="sub">Cùng một chiếc xe trên mặt đường, nhưng hình ảnh camera và tọa độ LiDAR lại lệch nhau.</p>
  </div>

  <div class="grid-12" style="grid-template-rows: 1fr auto;">
    <div style="grid-column:span 6;min-height:0;">{s1_left}</div>
    <div style="grid-column:span 6;min-height:0;">{s1_right}</div>

    <div style="grid-column:span 12;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;">
      <div class="editorial-block b-red">
        <div style="font-size:20px;font-weight:800;color:{RED};">1. Lỗi hiệu chuẩn (Calibration · SNS)</div>
        <div style="font-size:18px;color:{NAVY};margin-top:4px;">Góc gắn camera lệch khiến <strong>mọi xe</strong> — đỗ hay chạy — đều trượt cùng hướng.</div>
      </div>
      <div class="editorial-block b-amber">
        <div style="font-size:20px;font-weight:800;color:{AMBER};">2. Lỗi đồng bộ (Temporal Sync · SNS)</div>
        <div style="font-size:18px;color:{NAVY};margin-top:4px;">Lệch timestamp giữa 2 cảm biến làm <strong>xe chạy trượt mạnh</strong> theo vận tốc.</div>
      </div>
      <div class="editorial-block b-teal">
        <div style="font-size:20px;font-weight:800;color:{TEAL};">3. Lỗi gán nhãn (Geometry / ID · LBL)</div>
        <div style="font-size:18px;color:{NAVY};margin-top:4px;">Sai kích thước, đảo đầu 180°, tráo ID hay box ma — <strong>sửa nhầm sẽ làm hỏng nhãn thật</strong>.</div>
      </div>
    </div>
  </div>

  <div class="foot">
    <span>Day 27 · Camera–LiDAR Fusion Audit · Nhóm <strong>VietThinhHungLong</strong> (K5-L2 · Nhánh C)</span>
    <span>Hùng (P1) · Thịnh (P2) · Việt (P3) · Long (P4) · Hưng (P5)</span>
  </div>
</section>

<!-- SLIDE 02 -->
<section class="slide" id="slide-2">
  <div>
    <div class="kicker">02 / 05 · PHƯƠNG PHÁP — XÂY DỰNG NGƯỠNG TỪ PHÂN BỐ</div>
    <h1>Không đặt ngưỡng bằng cảm tính trong ngân sách 30 lượt.</h1>
    <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin-top:14px;">
      <div style="background:#fff;border-bottom:4px solid {TEAL};padding:10px 14px;font-size:17px;font-weight:700;">1. Dữ liệu<br><span style="color:{SLATE};font-size:15px;font-weight:500;">4 seq · 41 tracks</span></div>
      <div style="background:#fff;border-bottom:4px solid {TEAL};padding:10px 14px;font-size:17px;font-weight:700;">2. Track Health<br><span style="color:{SLATE};font-size:15px;font-weight:500;">5 phép đo hình học</span></div>
      <div style="background:#fff;border-bottom:4px solid {TEAL};padding:10px 14px;font-size:17px;font-weight:700;">3. Phân bố<br><span style="color:{SLATE};font-size:15px;font-weight:500;">MAD, IQR, p95</span></div>
      <div style="background:#fff;border-bottom:4px solid {AMBER};padding:10px 14px;font-size:17px;font-weight:700;">4. 6 Ngưỡng<br><span style="color:{SLATE};font-size:15px;font-weight:500;">calib_deg = 0.5°</span></div>
      <div style="background:#fff;border-bottom:4px solid {RED};padding:10px 14px;font-size:17px;font-weight:700;">5. Phát hiện<br><span style="color:{SLATE};font-size:15px;font-weight:500;">8 cờ · 7 họ lỗi</span></div>
      <div style="background:#fff;border-bottom:4px solid {GREEN};padding:10px 14px;font-size:17px;font-weight:700;">6. Kiểm chứng<br><span style="color:{SLATE};font-size:15px;font-weight:500;">{audit_used}/30 lượt mở ảnh</span></div>
    </div>
  </div>

  <div class="grid-12">
    <div style="grid-column:span 4;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
      <div style="background:#fff;padding:18px 22px;border-left:6px solid {TEAL};border-radius:6px;">
        <div style="font-size:60px;font-weight:800;line-height:1;color:{TEAL};">41 → 8</div>
        <div style="font-size:20px;font-weight:700;margin-top:6px;">Tracks thu gọn thành 8 cờ ưu tiên</div>
        <div style="font-size:17px;color:{SLATE};margin-top:4px;">Giúp con người tập trung vào nơi rủi ro nhất trong trần {audit_used}/30 lượt.</div>
      </div>
      <div style="background:#fff;padding:18px 22px;border-left:6px solid {GREEN};border-radius:6px;">
        <div style="font-size:20px;font-weight:800;color:{GREEN};">Đối chứng sạch: sequence_02 (0 cờ)</div>
        <div style="font-size:17px;color:{NAVY};margin-top:6px;">Vẫn lấy mẫu 3/30 lượt xác nhận (residual 0.9–5.5 px), không mặc nhiên coi 0 cờ là sạch tuyệt đối.</div>
      </div>
      <div style="background:#fff;padding:16px 22px;border-left:6px solid {AMBER};border-radius:6px;">
        <div style="font-size:18px;font-weight:700;">Ngưỡng bổ trợ từ phân bố:</div>
        <div style="font-size:17px;color:{SLATE};margin-top:4px;"><code>size_cv=0.04</code> (~2× p95) · <code>yaw=90°</code> · <code>v_max=35 m/s</code></div>
      </div>
    </div>

    <div style="grid-column:span 8;display:grid;grid-template-columns:1fr 1fr;gap:20px;min-height:0;">
      {s2_hist1}
      {s2_hist2}
    </div>
  </div>

  <div class="foot">
    <span>Nguồn SSOT: ket-qua/track_health_01..04.csv, ket-qua/thresholds.yaml, ket-qua/audit_log.csv ({audit_used}/30 lượt)</span>
    <span>Slide 02 / 05</span>
  </div>
</section>

<!-- SLIDE 03 -->
<section class="slide" id="slide-3">
  <div>
    <div class="kicker">03 / 05 · CAO TRÀO PHÂN TÍCH — NHÁNH C (CUSUM + OLS + XE ĐỖ / XE CHẠY)</div>
    <h1>Không chỉ phát hiện lỗi, phải biết tại sao xảy ra.</h1>
    <p class="sub">Cùng hiện tượng lệch khung 3D, hai phép đo đối chứng tách bạch Calibration Step và Temporal Synchronization.</p>
  </div>

  <div class="grid-12">
    <!-- Left: Calib Step -->
    <div style="grid-column:span 6;display:flex;flex-direction:column;gap:14px;min-height:0;">
      <div class="editorial-block b-red" style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;">
        <div>
          <span class="tag" style="background:{RED};color:#fff;">CALIBRATION STEP · SNS</span>
          <span style="font-size:22px;font-weight:800;margin-left:10px;">sequence_01 · cam03</span>
        </div>
        <div style="font-size:28px;font-weight:800;color:{RED};">CP @ Frame 8</div>
      </div>
      <div style="flex:1;min-height:0;">{s3_calib}</div>
      <div style="background:#fff;padding:14px 18px;border-radius:6px;font-size:19px;line-height:1.4;">
        <strong>Hiện tượng → Kết luận:</strong> CUSUM phát hiện bước nhảy từ <strong>2.36 → 19.25 px</strong> tại frame 8. Xe đỗ (<strong>18.71 px</strong>) và xe chạy (<strong>20.53 px</strong>) lệch ngang nhau, OLS <code>slope = -0.100</code> (<code>R²=0.012</code>) → <strong>Lệch góc ngoại chuẩn (SNS)</strong>.
      </div>
    </div>

    <!-- Right: Temporal Sync -->
    <div style="grid-column:span 6;display:flex;flex-direction:column;gap:14px;min-height:0;">
      <div class="editorial-block b-amber" style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;">
        <div>
          <span class="tag" style="background:{AMBER};color:#fff;">TEMPORAL SYNC · SNS</span>
          <span style="font-size:22px;font-weight:800;margin-left:10px;">sequence_03 · cam05</span>
        </div>
        <div style="font-size:28px;font-weight:800;color:{AMBER};">slope +1.981</div>
      </div>
      <div style="flex:1;min-height:0;">{s3_sync}</div>
      <div style="background:#fff;padding:14px 18px;border-radius:6px;font-size:19px;line-height:1.4;">
        <strong>Hiện tượng → Kết luận:</strong> Xe đỗ khớp (<strong>2.08 px</strong>), xe chạy lệch (<strong>9.59 px</strong>, đoạn f0–9: +9.7 px). Hồi quy <code>slope = +1.981 px/(m/s)</code> (<code>R²=0.244</code> do nhiễu &amp; lỗi tập trung f0–9) → <strong>Lệch đồng bộ thời gian (SNS)</strong>.
      </div>
    </div>
  </div>

  <div class="foot">
    <span>Nguồn SSOT: local/branch_c_metrics.json, ket-qua/check_report.md, xác nhận trực quan trong ket-qua/audit_log.csv</span>
    <span>Slide 03 / 05</span>
  </div>
</section>

<!-- SLIDE 04 -->
<section class="slide" id="slide-4">
  <div>
    <div class="kicker">04 / 05 · KIỂM CHỨNG HOLDOUT &amp; QUYẾT ĐỊNH CHẤT LƯỢNG QC6</div>
    <h1>Kiểm chứng bộ ngưỡng trên dữ liệu chưa từng thấy (sequence_05).</h1>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:12px;">
      <div style="background:#fff;padding:12px 18px;border-left:5px solid {TEAL};"><span style="font-size:15px;color:{SLATE};">Khóa cấu hình</span><div style="font-size:28px;font-weight:800;">lock-d27 (bc56e5e)</div></div>
      <div style="background:#fff;padding:12px 18px;border-left:5px solid {AMBER};"><span style="font-size:15px;color:{SLATE};">Chạy 1 lần holdout</span><div style="font-size:28px;font-weight:800;">3 cờ trên seq_05</div></div>
      <div style="background:#fff;padding:12px 18px;border-left:5px solid {GREEN};"><span style="font-size:15px;color:{SLATE};">Quỹ còn lại</span><div style="font-size:28px;font-weight:800;">{30-audit_used}/30 lượt mở ảnh</div></div>
      <div style="background:#fff;padding:12px 18px;border-left:5px solid {RED};"><span style="font-size:15px;color:{SLATE};">Đơn vị Rework</span><div style="font-size:28px;font-weight:800;">Theo cam / track</div></div>
    </div>
  </div>

  <div class="grid-12">
    <!-- Left: 2 Holdout Cases -->
    <div style="grid-column:span 5;display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
      <div class="editorial-block b-red" style="flex:1;display:flex;flex-direction:column;justify-content:center;">
        <div style="font-size:15px;font-weight:800;color:{RED};">HOLDOUT CASE 1 · CALIBRATION STEP</div>
        <div style="font-size:26px;font-weight:800;margin:6px 0;">sequence_05 · cam01 (frame 12–19)</div>
        <div style="font-size:20px;line-height:1.45;">
          • Thuật toán bắt <strong>0.75°</strong> (&gt; ngưỡng 0.5°).<br>
          • CUSUM định vị CP @ <strong>frame 12</strong>: <strong>2.18 → 13.01 px</strong> (<code>maxS=81.4</code>).<br>
          • Xe đỗ <code>13.40 px</code> vs chạy <code>12.41 px</code> → Đề xuất <strong>Rework (SNS)</strong>.
        </div>
      </div>
      <div class="editorial-block b-amber" style="flex:1;display:flex;flex-direction:column;justify-content:center;">
        <div style="font-size:15px;font-weight:800;color:{AMBER};">HOLDOUT CASE 2 · NGHI NGỜ ID SWAP</div>
        <div style="font-size:26px;font-weight:800;margin:6px 0;">track 3 &amp; track 8 (frame 14–15)</div>
        <div style="font-size:20px;line-height:1.45;">
          • Tốc độ nhảy phi lý <strong>95 m/s</strong> &amp; <strong>91 m/s</strong> (2 cờ có thể cùng 1 sự kiện tráo ID).<br>
          • Trạng thái trung thực: <strong>chờ xác nhận mắt</strong> trong 11 lượt quỹ còn lại trước khi chốt.
        </div>
      </div>
    </div>

    <!-- Right: Large QC6 Heatmap Matrix -->
    <div style="grid-column:span 7;background:#fff;padding:20px 24px;border-radius:8px;border:1px solid #CBD5E1;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="font-size:22px;font-weight:800;color:{NAVY};">Ma trận Quyết định QC6 (5 Sequence × 3 Camera)</div>
      <table class="qc-matrix">
        <thead>
          <tr><th>Sequence</th><th>cam01</th><th>cam03</th><th>cam05</th><th>Hành động yêu cầu</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>seq_01</strong></td><td class="st-rel">Release</td><td class="st-rew">Rework · SNS (f8)</td><td class="st-rew">Rework · LBL (T3)</td><td>Hiệu chuẩn cam03, sửa T3</td></tr>
          <tr><td><strong>seq_02</strong></td><td class="st-rel">Release</td><td class="st-rel">Release</td><td class="st-rel">Release</td><td>Đã kiểm mẫu 3 lượt</td></tr>
          <tr><td><strong>seq_03</strong></td><td class="st-rew">Rework · LBL (T2)</td><td class="st-rew">Rework · LBL (T4/6)</td><td class="st-rew">Rework · SNS (Sync)</td><td>Đồng bộ cam05, sửa T2/T4/6</td></tr>
          <tr><td><strong>seq_04</strong></td><td class="st-rew">Rework · LBL (T5/90)</td><td class="st-rel">Release</td><td class="st-rel">Release</td><td>Sửa size T5, xóa ghost T90</td></tr>
          <tr><td><strong>seq_05 (Holdout)</strong></td><td class="st-rew">Rework · SNS (f12)</td><td class="st-hld">Hold · LBL (T3/8)</td><td class="st-hld">Hold · LBL (T3/8)</td><td>Xác nhận mắt &amp; sửa cam01/T3-8</td></tr>
        </tbody>
      </table>
      <div style="display:flex;gap:20px;font-size:16px;color:{SLATE};">
        <span><strong style="color:{GREEN};">■ Release:</strong> Đạt ngưỡng</span>
        <span><strong style="color:{RED};">■ Rework:</strong> Đủ bằng chứng lỗi</span>
        <span><strong style="color:{AMBER};">■ Hold:</strong> Chờ xác nhận mắt / điều kiện mở lại</span>
      </div>
    </div>
  </div>

  <div class="foot">
    <span>Nguồn SSOT: ket-qua/flags_holdout.csv, ket-qua/qc6.csv, ket-qua/decision.md</span>
    <span>Slide 04 / 05</span>
  </div>
</section>

<!-- SLIDE 05 -->
<section class="slide" id="slide-5">
  <div>
    <div class="kicker">05 / 05 · TỪ NGHIÊN CỨU ĐẾN CÔNG CỤ THỰC TẾ</div>
    <h1>Đúng nguyên nhân. Đúng bằng chứng. Đúng quyết định.</h1>
    <p class="sub">Fusion Audit Workspace — chuẩn hóa quy trình điều tra thành công cụ vận hành cho cả 5 thành viên.</p>
  </div>

  <div class="grid-12">
    <!-- Left 66%: Annotated HQ Workspace Screenshot -->
    <div style="grid-column:span 8;position:relative;display:flex;align-items:center;">
      <img src="{ws_b64}" style="width:100%;height:auto;max-height:700px;object-fit:contain;border:2px solid {NAVY};border-radius:8px;" alt="Fusion Audit Workspace" />
      <div style="position:absolute;top:16px;right:18px;background:{RED};color:#fff;padding:6px 14px;border-radius:6px;font-size:16px;font-weight:800;">
        ③ Audit Budget Guard (19/30 lượt)
      </div>
      <div style="position:absolute;bottom:78px;left:28px;background:{TEAL};color:#fff;padding:6px 14px;border-radius:6px;font-size:16px;font-weight:800;">
        ② CUSUM &amp; OLS Inspector (click nhảy tới frame)
      </div>
      <div style="position:absolute;top:16px;left:18px;background:{NAVY};color:#fff;padding:6px 14px;border-radius:6px;font-size:16px;font-weight:800;">
        ① Smart Audit Queue + Chiếu Cuboid 3D cục bộ
      </div>
    </div>

    <!-- Right 34%: 3 Capabilities + Compact QR + Closing Thesis -->
    <div style="grid-column:span 4;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
      <div class="editorial-block b-teal">
        <div style="font-size:20px;font-weight:800;color:{TEAL};">1. Smart Audit Queue</div>
        <div style="font-size:18px;margin-top:4px;">Xếp hạng cờ ưu tiên và nạp file zip cục bộ tại trình duyệt, không gửi ảnh ra ngoài.</div>
      </div>
      <div class="editorial-block b-amber">
        <div style="font-size:20px;font-weight:800;color:{AMBER};">2. CUSUM / OLS Inspector</div>
        <div style="font-size:18px;margin-top:4px;">Trực quan hóa điểm gãy calibration và độ dốc đồng bộ ngay cạnh bảng thông số track.</div>
      </div>
      <div class="editorial-block b-green">
        <div style="font-size:20px;font-weight:800;color:{GREEN};">3. Audit Budget Guard</div>
        <div style="font-size:18px;margin-top:4px;">Đồng bộ Cloudflare D1 chống đếm trùng lượt, giữ trần 30 lượt và xuất <code>audit_log.csv</code>.</div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-around;background:#fff;padding:12px;border-radius:8px;border:1px solid #CBD5E1;">
        <div style="text-align:center;">
          <img src="{qr_web}" style="width:110px;height:110px;" alt="QR Web" />
          <div style="font-size:14px;font-weight:700;margin-top:4px;">day27-fusion-audit.pages.dev</div>
        </div>
        <div style="text-align:center;">
          <img src="{qr_repo}" style="width:110px;height:110px;" alt="QR Repo" />
          <div style="font-size:14px;font-weight:700;margin-top:4px;">GitHub VietThinhHungLong</div>
        </div>
      </div>

      <div style="background:{NAVY};color:{BG};padding:14px 18px;border-radius:8px;font-size:17px;line-height:1.4;font-weight:500;">
        Giá trị của Fusion Audit không nằm ở số lượng cờ báo, mà ở khả năng chứng minh đúng nguyên nhân gốc trên từng lượt kiểm tra.
      </div>
    </div>
  </div>

  <div class="foot">
    <span>Nhóm VietThinhHungLong: Trần Thành Hùng (P1) · Bùi Văn Thịnh (P2) · Nguyễn Xuân Việt (P3) · Trần Nguyễn Phi Long (P4) · Phạm Phú Nguyễn Hưng (P5)</span>
    <span>Slide 05 / 05 · Chuyển sang Demo trực tiếp</span>
  </div>
</section>

</body>
</html>
"""
    out_html = ROOT / "ket-qua/present.html"
    out_html.write_text(html_doc, encoding="utf-8")
    print(f"Generated {out_html} ({out_html.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
