interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const reviewsRes = await env.DB.prepare(
      "SELECT id, idempotency_key, member_id, flag_id, seq, cam, track_id, frame, verdict, finding, evidence_source, evidence_ref, review_status, created_at, updated_at FROM audit_reviews ORDER BY updated_at DESC"
    ).all();
    const budgetRes = await env.DB.prepare(
      "SELECT id, view_key, member_id, seq, track_id, cam, frame, event_type, created_at FROM budget_events ORDER BY id ASC"
    ).all();
    const assignRes = await env.DB.prepare(
      "SELECT assignment_id, member_id, status, updated_by, updated_at FROM assignment_status"
    ).all();

    const budgetEvents = budgetRes.results || [];
    const perSeq: Record<string, number> = {};
    const perTrack: Record<string, number> = {};
    for (const ev of budgetEvents as Array<{ seq: string; track_id: string }>) {
      perSeq[ev.seq] = (perSeq[ev.seq] || 0) + 1;
      const tk = `${ev.seq}:${ev.track_id}`;
      perTrack[tk] = (perTrack[tk] || 0) + 1;
    }

    return Response.json({
      ok: true,
      reviews: reviewsRes.results || [],
      budgetEvents,
      assignments: assignRes.results || [],
      budgetStats: {
        totalUsed: budgetEvents.length,
        totalCap: 30,
        devCap: 24,
        perSeq,
        perTrack,
      },
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
