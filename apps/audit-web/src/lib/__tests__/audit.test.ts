import { describe, expect, it } from "vitest";
import { cuboidCorners, projectCorners, veloToCam } from "../geometry";
import { buildAuditLogCsv, buildFlagsCsvForSeq } from "../csvExport";
import type { AuditReview, FlagItem } from "../../types";

describe("geometry projection", () => {
  it("computes 8 cuboid corners and projects box inside image", () => {
    const box = { x: 10, y: 0, z: -1, l: 4.5, w: 1.9, h: 1.5, yaw: 0 };
    const corners = cuboidCorners(box);
    expect(corners).toHaveLength(8);
    const camToVelo = [
      [0, 0, 1, 0],
      [-1, 0, 0, 0],
      [0, -1, 0, 0],
      [0, 0, 0, 1],
    ];
    const ext = veloToCam(camToVelo);
    const K = [
      [800, 0, 640],
      [0, 800, 360],
      [0, 0, 1],
    ];
    const proj = projectCorners(box, K, ext, [1280, 720]);
    expect(proj).not.toBeNull();
    expect(proj!.pixels).toHaveLength(8);
  });
});

describe("CSV export schema", () => {
  it("deduplicates audit_log rows and matches labkit schema", () => {
    const reviews: AuditReview[] = [
      {
        idempotency_key: "P2:sequence_01:cam03:2:8",
        member_id: "P2",
        flag_id: "f1",
        seq: "sequence_01",
        cam: "cam03",
        track_id: "2",
        frame: 8,
        verdict: "Confirm",
        finding: "lệch 19px, cả xe đỗ và xe chạy",
        evidence_source: "web_local_zip",
        evidence_ref: "ref",
        review_status: "submitted",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
      {
        idempotency_key: "P2:sequence_01:cam03:2:8",
        member_id: "P2",
        flag_id: "f1",
        seq: "sequence_01",
        cam: "cam03",
        track_id: "2",
        frame: 8,
        verdict: "Confirm",
        finding: "duplicate",
        evidence_source: "web_local_zip",
        evidence_ref: "ref",
        review_status: "submitted",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    ];
    const csv = buildAuditLogCsv(reviews);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("seq,frame,track_id,cam,reviewer,reason,finding");
    expect(lines).toHaveLength(2);
  });

  it("updates flags_01.csv checked/correct from reviews", () => {
    const flags: FlagItem[] = [
      {
        flag_id: "f1",
        seq: "sequence_01",
        kind: "calib",
        cam: "cam03",
        track_id: "",
        frame_from: "8",
        frame_to: "19",
        rule: "calib_step",
        value: "1.10 deg",
        checked: "",
        correct: "",
      },
    ];
    const reviews: AuditReview[] = [
      {
        idempotency_key: "k1",
        member_id: "P2",
        flag_id: "f1",
        seq: "sequence_01",
        cam: "cam03",
        track_id: "2",
        frame: 8,
        verdict: "Confirm",
        finding: "ok",
        evidence_source: "web_local_zip",
        evidence_ref: "",
        review_status: "submitted",
        created_at: "",
        updated_at: "",
      },
    ];
    const out = buildFlagsCsvForSeq(flags, reviews, "sequence_01");
    expect(out).toContain("yes,yes");
  });
});
