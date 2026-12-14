import type { AuditReview, FlagItem } from "../types";

export function csvEscape(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAuditLogCsv(reviews: AuditReview[]): string {
  const header = "seq,frame,track_id,cam,reviewer,reason,finding";
  const seen = new Set<string>();
  const lines = [header];
  for (const r of reviews) {
    const key = `${r.seq}:${r.frame}:${r.track_id}:${r.cam}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const reason = `${r.flag_id || "audit"} (${r.verdict} | ${r.evidence_source})`;
    lines.push(
      [r.seq, r.frame, r.track_id, r.cam, r.member_id, reason, r.finding]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\n") + "\n";
}

export function buildFlagsCsvForSeq(flags: FlagItem[], reviews: AuditReview[], seq: string): string {
  const header = "seq,kind,cam,track_id,frame_from,frame_to,rule,value,checked,correct";
  const lines = [header];
  for (const f of flags.filter((x) => x.seq === seq)) {
    const matched = reviews.find(
      (r) =>
        r.seq === f.seq &&
        (f.track_id === "" || r.track_id === f.track_id) &&
        (f.cam === "" || r.cam === f.cam) &&
        r.frame >= Number(f.frame_from || 0) &&
        r.frame <= Number(f.frame_to || 9999)
    );
    const checked = matched ? "yes" : f.checked || "";
    const correct = matched
      ? matched.verdict === "Confirm"
        ? "yes"
        : matched.verdict === "Reject"
        ? "no"
        : ""
      : f.correct || "";
    lines.push(
      [f.seq, f.kind, f.cam, f.track_id, f.frame_from, f.frame_to, f.rule, f.value, checked, correct]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\n") + "\n";
}

export function downloadText(filename: string, content: string, mime = "text/csv;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
