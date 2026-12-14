# @status: ACTIVE_SSOT
# @ttl: permanent
# @owner: P5
# @created: 2026-12-14
# @expires: never
"""Fusion Audit Assistant (Day 27 CVAT Bonus + Branch C Analytics).

Combines three features:
  1. Smart Audit Queue: ranks flags by severity & multi-hypothesis utility, builds an optimal
     verification checklist within the 30-view budget (<=3/track, <=10/seq).
  2. Calibration & Sync Inspector (Branch C): per-camera CUSUM change-point detection,
     stationary vs moving median residual table, and residual-vs-speed OLS regression.
  3. Audit Budget Guard: validates audit_log.csv against budget caps, duplicate views,
     and required reason/finding fields.

Usage:
  python ket-qua/tinh-nang/fusion_audit_assistant.py analyze --data data --thresholds ket-qua/thresholds.yaml
  python ket-qua/tinh-nang/fusion_audit_assistant.py queue --flags-dir ket-qua --out local/audit_queue.html
  python ket-qua/tinh-nang/fusion_audit_assistant.py guard --log ket-qua/audit_log.csv
"""
import argparse
import csv
import html
import json
import math
import sys
from pathlib import Path

import numpy as np
import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from fusion_checks_l2 import DEFAULTS, load_context  # noqa: E402

BUDGET_TOTAL = 30
BUDGET_TRACK = 3
BUDGET_SEQ = 10

RULE_PRIORITY = {
    "calib_step": (100, "Calibration step: kiểm tra xe đỗ + xe chạy cùng frame"),
    "moving_only": (95, "Time-sync offset: đối chiếu 1 xe đỗ và 1 xe chạy cùng camera"),
    "implied_speed": (90, "ID swap / jump: kiểm tra frame trước-sau chuyển ID"),
    "no_support": (85, "Ghost cuboid: kiểm tra cả ảnh camera và mật độ LiDAR"),
    "yaw_flip": (80, "Heading flip 180 deg: kiểm tra hướng đầu xe trên ảnh"),
    "size_plausible": (75, "Kích thước bất thường: đối chiếu box 2D/3D"),
    "size_drift": (70, "Size drift: so sánh frame đầu và frame cuối track"),
    "support_drop": (65, "Giảm điểm LiDAR đột ngột: kiểm tra che khuất/box lệch"),
    "ground_float": (60, "Box hở/lún mặt đất: kiểm tra cao độ z trên LiDAR"),
}


def cusum_changepoint(frames, values, drift_k=1.0, threshold_h=5.0):
    """Upper one-sided CUSUM on per-frame median residuals to detect step/sync onset."""
    if len(values) < 4:
        return None
    baseline_n = max(3, len(values) // 4)
    mu0 = float(np.median(values[:baseline_n]))
    s = 0.0
    s_hist = []
    trigger_idx = None
    for idx, val in enumerate(values):
        s = max(0.0, s + (val - mu0 - drift_k))
        s_hist.append(s)
        if trigger_idx is None and s > threshold_h:
            trigger_idx = idx
    if trigger_idx is None:
        return {
            "detected": False,
            "baseline_med": mu0,
            "change_frame": None,
            "before_med": float(np.median(values)),
            "after_med": float(np.median(values)),
            "max_cusum": float(max(s_hist)),
        }
    # Backtrack to last zero before trigger for sharper onset estimate
    onset_idx = trigger_idx
    while onset_idx > 0 and s_hist[onset_idx - 1] > 0:
        onset_idx -= 1
    before = values[:onset_idx] if onset_idx > 0 else values[:1]
    after = values[onset_idx:]
    return {
        "detected": True,
        "baseline_med": mu0,
        "change_frame": int(frames[onset_idx]),
        "before_med": float(np.median(before)),
        "after_med": float(np.median(after)),
        "max_cusum": float(max(s_hist)),
    }


def ols_regression(x, y):
    """Ordinary least squares y = slope * x + intercept with R^2."""
    n = len(x)
    if n < 3 or np.std(x) < 1e-6:
        return {"n": n, "slope": 0.0, "intercept": float(np.median(y)) if n else 0.0, "r2": 0.0}
    x_arr, y_arr = np.asarray(x, float), np.asarray(y, float)
    slope, intercept = np.polyfit(x_arr, y_arr, 1)
    y_hat = slope * x_arr + intercept
    ss_res = float(np.sum((y_arr - y_hat) ** 2))
    ss_tot = float(np.sum((y_arr - np.mean(y_arr)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 1e-9 else 0.0
    return {"n": n, "slope": float(slope), "intercept": float(intercept), "r2": float(max(0.0, r2))}


def analyze_sequences(data_dir, th_path, seq_names=None, out_json=None):
    th = {**DEFAULTS, **(yaml.safe_load(Path(th_path).read_text(encoding="utf-8")) or {})}
    if not seq_names:
        seq_names = sorted(p.name for p in Path(data_dir).glob("sequence_0*") if p.is_dir())
    report = {"sequences": {}}
    for seq in seq_names:
        ctx = load_context(Path(data_dir) / seq, th)
        seq_res = {"cameras": {}}
        cams = sorted(ctx["calib"]["intrinsic"].keys())
        for cam in cams:
            rows = [r for r in ctx["residuals"] if r["cam"] == cam]
            if not rows:
                continue
            by_frame = {}
            for r in rows:
                by_frame.setdefault(r["frame"], []).append(r["px"])
            frames = sorted(by_frame.keys())
            frame_meds = [float(np.median(by_frame[f])) for f in frames]
            cusum = cusum_changepoint(frames, frame_meds)

            static_px = [r["px"] for r in rows if not r["moving"]]
            moving_px = [r["px"] for r in rows if r["moving"]]
            stat_med = float(np.median(static_px)) if static_px else None
            mov_med = float(np.median(moving_px)) if moving_px else None
            gap_px = (mov_med - stat_med) if (mov_med is not None and stat_med is not None) else None

            speeds = [ctx["speeds"][r["track_id"]] for r in rows]
            pxs = [r["px"] for r in rows]
            reg_all = ols_regression(speeds, pxs)
            reg_active = None
            if cusum and cusum["detected"] and cusum["change_frame"] is not None:
                cf = cusum["change_frame"]
                act_rows = [r for r in rows if r["frame"] >= cf]
                if len(act_rows) >= 5:
                    reg_active = ols_regression(
                        [ctx["speeds"][r["track_id"]] for r in act_rows],
                        [r["px"] for r in act_rows],
                    )
                    act_stat = [r["px"] for r in act_rows if not r["moving"]]
                    act_mov = [r["px"] for r in act_rows if r["moving"]]
                    cusum["active_static_med"] = float(np.median(act_stat)) if act_stat else None
                    cusum["active_moving_med"] = float(np.median(act_mov)) if act_mov else None

            seq_res["cameras"][cam] = {
                "n_obs": len(rows),
                "static_med_px": stat_med,
                "n_static": len(static_px),
                "moving_med_px": mov_med,
                "n_moving": len(moving_px),
                "moving_minus_static_px": gap_px,
                "cusum": cusum,
                "regression_all": reg_all,
                "regression_after_cp": reg_active,
            }
        report["sequences"][seq] = seq_res

    if out_json:
        Path(out_json).parent.mkdir(parents=True, exist_ok=True)
        Path(out_json).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def print_analysis(report):
    print("=== BRANCH C: STATIONARY VS MOVING, CUSUM & VELOCITY REGRESSION ===")
    for seq, sdata in report["sequences"].items():
        print(f"\n[{seq}]")
        for cam, c in sdata["cameras"].items():
            sm = f"{c['static_med_px']:.2f}" if c["static_med_px"] is not None else "NA"
            mm = f"{c['moving_med_px']:.2f}" if c["moving_med_px"] is not None else "NA"
            gp = f"{c['moving_minus_static_px']:+.2f}" if c["moving_minus_static_px"] is not None else "NA"
            cu = c["cusum"]
            cu_str = (
                f"CP@frame {cu['change_frame']} (before={cu['before_med']:.2f}px -> after={cu['after_med']:.2f}px, maxS={cu['max_cusum']:.1f})"
                if cu and cu["detected"]
                else f"no CP (med={cu['before_med']:.2f}px, maxS={cu['max_cusum']:.1f})"
            )
            rg = c["regression_all"]
            rg_str = f"slope={rg['slope']:.3f} px/(m/s), b={rg['intercept']:.2f}px, R2={rg['r2']:.3f}, n={rg['n']}"
            print(f"  {cam}: static={sm}px (n={c['n_static']}), moving={mm}px (n={c['n_moving']}), diff={gp}px | CUSUM: {cu_str} | OLS: {rg_str}")
            if c["regression_after_cp"]:
                ra = c["regression_after_cp"]
                asm = f"{cu['active_static_med']:.2f}" if cu.get("active_static_med") is not None else "NA"
                amm = f"{cu['active_moving_med']:.2f}" if cu.get("active_moving_med") is not None else "NA"
                print(f"         after CP: static={asm}px, moving={amm}px | OLS_after: slope={ra['slope']:.3f}, b={ra['intercept']:.2f}px, R2={ra['r2']:.3f}, n={ra['n']}")


def build_smart_queue(flags_dir, out_html):
    flags = []
    for p in sorted(Path(flags_dir).glob("flags_0*.csv")):
        with p.open(newline="", encoding="utf-8-sig") as f:
            flags.extend(list(csv.DictReader(f)))

    # Score and deduplicate / recommend optimal frames within budget
    queue_items = []
    for fl in flags:
        prio, tip = RULE_PRIORITY.get(fl["rule"], (50, "Kiểm tra thủ công trên CVAT"))
        f_from = int(fl["frame_from"]) if fl["frame_from"] else 0
        f_to = int(fl["frame_to"]) if fl["frame_to"] else f_from
        mid_frame = (f_from + f_to) // 2
        # For step/transition rules (calib_step, implied_speed, size_drift), recommend start & mid
        rec_frames = [f_from] if f_from == f_to else ([f_from, mid_frame] if prio >= 80 else [mid_frame])
        for rf in rec_frames:
            queue_items.append({
                "seq": fl["seq"],
                "frame": rf,
                "cam": fl["cam"] or "cam01",
                "track_id": fl["track_id"] or "1",
                "rule": fl["rule"],
                "kind": fl["kind"],
                "value": fl["value"],
                "frame_span": f"{f_from}..{f_to}",
                "priority": prio,
                "tip": tip,
            })

    queue_items.sort(key=lambda x: (-x["priority"], x["seq"], x["frame"]))

    # Enforce budget caps in recommended queue (reserve 6 views for holdout -> recommend <= 24)
    selected, per_seq, per_track, seen = [], {}, {}, set()
    for item in queue_items:
        key = (item["seq"], item["frame"], item["track_id"], item["cam"])
        if key in seen:
            continue
        if len(selected) >= 24:
            break
        if per_seq.get(item["seq"], 0) >= BUDGET_SEQ:
            continue
        tkey = (item["seq"], item["track_id"])
        if per_track.get(tkey, 0) >= BUDGET_TRACK:
            continue
        seen.add(key)
        per_seq[item["seq"]] = per_seq.get(item["seq"], 0) + 1
        per_track[tkey] = per_track.get(tkey, 0) + 1
        selected.append(item)

    rows_html = "\n".join(
        f"<tr>"
        f"<td>{i+1}</td>"
        f"<td><code>{html.escape(it['seq'])}</code></td>"
        f"<td><strong>{it['frame']}</strong> <span class='muted'>({it['frame_span']})</span></td>"
        f"<td><code>{html.escape(it['cam'])}</code></td>"
        f"<td><code>{html.escape(it['track_id'])}</code></td>"
        f"<td><span class='badge'>{html.escape(it['rule'])}</span></td>"
        f"<td>{html.escape(it['value'])}</td>"
        f"<td>{html.escape(it['tip'])}</td>"
        f"<td><select class='verdict'><option value=''>--Chọn--</option><option value='Confirm'>Confirm</option><option value='Reject'>Reject</option><option value='Uncertain'>Uncertain</option></select></td>"
        f"<td><input type='text' class='finding' placeholder='Ghi phát hiện thực tế (px/pts/hướng)...' /></td>"
        f"</tr>"
        for i, it in enumerate(selected)
    )

    page = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Day 27 · Smart Audit Queue & Budget Guard</title>
<style>
  body {{ font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 24px 32px; background: #f8fafc; color: #0f172a; }}
  .wrap {{ width: 100%; min-width: 0; }}
  h1 {{ margin: 0 0 8px; font-size: 24px; }}
  .stats {{ display: flex; flex-wrap: wrap; gap: 16px; margin: 16px 0; }}
  .card {{ background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 18px; min-width: 180px; }}
  .card .num {{ font-size: 22px; font-weight: 700; color: #0f172a; }}
  .card .lbl {{ font-size: 13px; color: #475569; }}
  .table-box {{ width: 100%; overflow-x: auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 14px; }}
  th, td {{ padding: 10px 12px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: middle; }}
  th {{ background: #f1f5f9; font-weight: 600; }}
  .badge {{ background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 12px; }}
  .muted {{ color: #64748b; font-size: 12px; }}
  select, input[type=text] {{ height: 36px; padding: 4px 8px; border: 1px solid #94a3b8; border-radius: 6px; font-size: 14px; }}
  input[type=text] {{ width: 260px; }}
  button {{ height: 40px; padding: 0 18px; background: #0f172a; color: #ffffff; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; margin-top: 14px; }}
  pre {{ background: #ffffff; border: 1px solid #cbd5e1; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 13px; }}
</style>
</head>
<body>
<div class="wrap">
  <h1>Day 27 · Smart Audit Queue (VietThinhHungLong)</h1>
  <p>Xác nhận thủ công trên CVAT (không dùng AI xem ảnh). Dự phòng 6 lượt cho holdout (tổng quỹ 30 lượt, tối đa 3 lượt/track, 10 lượt/sequence).</p>
  <div class="stats">
    <div class="card"><div class="num" id="cnt-selected">{len(selected)}</div><div class="lbl">Lượt đề xuất (seq 01–04)</div></div>
    <div class="card"><div class="num" id="cnt-done">0 / 30</div><div class="lbl">Đã xác nhận (Budget Guard)</div></div>
  </div>
  <div class="table-box">
    <table>
      <thead>
        <tr><th>#</th><th>Sequence</th><th>Frame</th><th>Camera</th><th>Track</th><th>Luật</th><th>Số liệu</th><th>Hướng dẫn kiểm</th><th>Quyết định</th><th>Finding thực tế</th></tr>
      </thead>
      <tbody>{rows_html}</tbody>
    </table>
  </div>
  <button onclick="exportCsv()">Xuất dòng audit_log.csv đã xác nhận</button>
  <pre id="csv-out">seq,frame,track_id,cam,reviewer,reason,finding</pre>
</div>
<script>
function updateCount() {{
  const done = [...document.querySelectorAll('.verdict')].filter(s => s.value !== '').length;
  document.getElementById('cnt-done').textContent = done + ' / 30';
}}
document.querySelectorAll('.verdict').forEach(s => s.addEventListener('change', updateCount));
function exportCsv() {{
  const lines = ['seq,frame,track_id,cam,reviewer,reason,finding'];
  document.querySelectorAll('tbody tr').forEach(tr => {{
    const v = tr.querySelector('.verdict').value;
    const f = tr.querySelector('.finding').value.trim();
    if (!v) return;
    const tds = tr.querySelectorAll('td');
    const seq = tds[1].innerText.trim();
    const frame = tds[2].querySelector('strong').innerText.trim();
    const cam = tds[3].innerText.trim();
    const tid = tds[4].innerText.trim();
    const rule = tds[5].innerText.trim();
    lines.push(`${{seq}},${{frame}},${{tid}},${{cam}},P3,${{rule}} (${{v}}),${{f.replace(/,/g, ';')}}`);
  }});
  document.getElementById('csv-out').textContent = lines.join('\\n');
}}
</script>
</body>
</html>"""

    Path(out_html).parent.mkdir(parents=True, exist_ok=True)
    Path(out_html).write_text(page, encoding="utf-8")
    print(f"Smart Audit Queue: {len(selected)} prioritized views -> {out_html}")
    return selected


def guard_audit_log(log_path):
    p = Path(log_path)
    if not p.is_file():
        raise SystemExit(f"Missing {log_path}")
    with p.open(newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    per_seq, per_track, seen = {}, {}, set()
    dups, incomplete = [], []
    for i, r in enumerate(rows, 2):
        key = (r["seq"], r["frame"], r["track_id"], r["cam"])
        if key in seen:
            dups.append((i, key))
        seen.add(key)
        per_seq[r["seq"]] = per_seq.get(r["seq"], 0) + 1
        tk = (r["seq"], r["track_id"])
        per_track[tk] = per_track.get(tk, 0) + 1
        if not r["track_id"].strip() or not r["reason"].strip() or not r["finding"].strip():
            incomplete.append(i)
    print(f"Audit Budget Guard: {len(rows)}/{BUDGET_TOTAL} views used")
    print(f"  Per sequence: {per_seq}")
    print(f"  Duplicates: {len(dups)} | Incomplete rows: {len(incomplete)}")
    over_seq = {k: v for k, v in per_seq.items() if v > BUDGET_SEQ}
    over_trk = {k: v for k, v in per_track.items() if v > BUDGET_TRACK}
    if len(rows) > BUDGET_TOTAL or over_seq or over_trk or dups or incomplete:
        print(f"  WARNINGS: over_seq={over_seq} over_track={over_trk} dups={dups} incomplete={incomplete}")
        return 1
    print("  STATUS: PASS")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_ana = sub.add_parser("analyze", help="Run Branch C CUSUM, stationary/moving, and velocity regression")
    p_ana.add_argument("--data", default="data")
    p_ana.add_argument("--thresholds", default="ket-qua/thresholds.yaml")
    p_ana.add_argument("--out-json", default="local/branch_c_metrics.json")

    p_q = sub.add_parser("queue", help="Build Smart Audit Queue HTML from flags_01..04.csv")
    p_q.add_argument("--flags-dir", default="ket-qua")
    p_q.add_argument("--out", default="local/audit_queue.html")

    p_g = sub.add_parser("guard", help="Validate audit_log.csv budget and duplicates")
    p_g.add_argument("--log", default="ket-qua/audit_log.csv")

    args = parser.parse_args()
    if args.cmd == "analyze":
        rep = analyze_sequences(args.data, args.thresholds, out_json=args.out_json)
        print_analysis(rep)
    elif args.cmd == "queue":
        build_smart_queue(args.flags_dir, args.out)
    elif args.cmd == "guard":
        raise SystemExit(guard_audit_log(args.log))


if __name__ == "__main__":
    main()
