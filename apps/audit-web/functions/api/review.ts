interface Env {
  DB: D1Database;
}

interface ReviewPayload {
  idempotency_key?: string;
  member_id?: string;
  flag_id?: string;
  seq?: string;
  cam?: string;
  track_id?: string;
  frame?: number;
  verdict?: string;
  finding?: string;
  evidence_source?: string;
  evidence_ref?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json()) as ReviewPayload;
    const memberId = (body.member_id || "").trim();
    const flagId = (body.flag_id || "").trim();
    const seq = (body.seq || "").trim();
    const cam = (body.cam || "").trim();
    const trackId = String(body.track_id || "").trim();
    const frame = Number(body.frame);
    const verdict = (body.verdict || "").trim();
    const finding = (body.finding || "").trim();
    const evidenceSource = (body.evidence_source || "web_local_zip").trim();
    const evidenceRef = (body.evidence_ref || "").trim();
    const idemKey = (body.idempotency_key || `${memberId}:${seq}:${cam}:${trackId}:${frame}`).trim();

    if (!memberId || !seq || !cam || !trackId || Number.isNaN(frame)) {
      return Response.json({ ok: false, error: "Thiếu thông tin (member_id, seq, cam, track_id, frame)." }, { status: 400 });
    }
    if (!["Confirm", "Reject", "Uncertain"].includes(verdict)) {
      return Response.json({ ok: false, error: "Kết luận phải là Confirm, Reject hoặc Uncertain." }, { status: 400 });
    }
    if (!finding) {
      return Response.json({ ok: false, error: "Bắt buộc nhập finding (bằng chứng quan sát được)." }, { status: 400 });
    }

    const viewKey = `${seq}:${trackId}:${cam}:${frame}`;
    const existingView = await env.DB.prepare("SELECT id FROM budget_events WHERE view_key = ?").bind(viewKey).first();

    if (!existingView) {
      const allEvents = await env.DB.prepare("SELECT seq, track_id FROM budget_events").all();
      const rows = (allEvents.results || []) as Array<{ seq: string; track_id: string }>;
      const totalUsed = rows.length;
      const seqUsed = rows.filter((r) => r.seq === seq).length;
      const trackUsed = rows.filter((r) => r.seq === seq && r.track_id === trackId).length;

      if (totalUsed >= 30) {
        return Response.json({ ok: false, error: "Đã chạm trần ngân sách 30/30 lượt toàn nhóm." }, { status: 409 });
      }
      if (seq !== "sequence_05" && totalUsed >= 24) {
        return Response.json({ ok: false, error: "Đã dùng 24/24 lượt cho seq 01–04 (giữ 6 lượt cho holdout sequence_05)." }, { status: 409 });
      }
      if (seqUsed >= 10) {
        return Response.json({ ok: false, error: `${seq} đã đạt giới hạn 10/10 lượt.` }, { status: 409 });
      }
      if (trackUsed >= 3) {
        return Response.json({ ok: false, error: `${seq} track ${trackId} đã đạt giới hạn 3/3 lượt.` }, { status: 409 });
      }

      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT OR IGNORE INTO budget_events (view_key, member_id, seq, track_id, cam, frame, event_type, created_at) VALUES (?, ?, ?, ?, ?, ?, 'view_open', ?)"
      )
        .bind(viewKey, memberId, seq, trackId, cam, frame, now)
        .run();
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO audit_reviews (idempotency_key, member_id, flag_id, seq, cam, track_id, frame, verdict, finding, evidence_source, evidence_ref, review_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
       ON CONFLICT(idempotency_key) DO UPDATE SET
         verdict = excluded.verdict,
         finding = excluded.finding,
         evidence_source = excluded.evidence_source,
         evidence_ref = excluded.evidence_ref,
         updated_at = excluded.updated_at`
    )
      .bind(idemKey, memberId, flagId, seq, cam, trackId, frame, verdict, finding, evidenceSource, evidenceRef, now, now)
      .run();

    return Response.json({ ok: true, idempotency_key: idemKey, view_charged: !existingView });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
