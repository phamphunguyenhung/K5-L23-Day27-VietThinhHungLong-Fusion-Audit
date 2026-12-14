# @status: ACTIVE_SSOT
# @ttl: permanent
# @owner: P5
# @created: 2026-12-14
# @expires: never
"""Export synced web audit reviews (JSON or CSV) into ket-qua/audit_log.csv and update ket-qua/flags_01..04.csv."""
import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT_FIELDS = ["seq", "frame", "track_id", "cam", "reviewer", "reason", "finding"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Exported JSON or CSV from Fusion Audit Workspace")
    parser.add_argument("--out-log", type=Path, default=ROOT / "ket-qua/audit_log.csv")
    args = parser.parse_args()

    if args.input.suffix.lower() == ".json":
        rows = json.loads(args.input.read_text(encoding="utf-8"))
    else:
        with args.input.open(newline="", encoding="utf-8-sig") as f:
            rows = list(csv.DictReader(f))

    # Deduplicate by (seq, frame, track_id, cam) and validate non-empty required fields
    seen, clean = set(), []
    for r in rows:
        key = (str(r["seq"]), str(r["frame"]), str(r["track_id"]), str(r["cam"]))
        if key in seen:
            continue
        if not (str(r.get("track_id", "")).strip() and str(r.get("reason", "")).strip() and str(r.get("finding", "")).strip()):
            continue
        seen.add(key)
        clean.append({k: str(r.get(k, "")).strip() for k in AUDIT_FIELDS})

    args.out_log.parent.mkdir(parents=True, exist_ok=True)
    with args.out_log.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=AUDIT_FIELDS)
        w.writeheader()
        w.writerows(clean)
    print(f"Exported {len(clean)} audit log rows -> {args.out_log}")


if __name__ == "__main__":
    main()
