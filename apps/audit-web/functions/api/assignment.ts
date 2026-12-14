interface Env {
  DB: D1Database;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json()) as {
      assignment_id?: string;
      member_id?: string;
      status?: string;
      updated_by?: string;
    };
    const aid = (body.assignment_id || "").trim();
    const memberId = (body.member_id || "").trim();
    const status = (body.status || "").trim();
    const updatedBy = (body.updated_by || memberId).trim();

    if (!aid || !memberId || !["pending", "in_progress", "done", "cross_checked"].includes(status)) {
      return Response.json({ ok: false, error: "Invalid assignment payload" }, { status: 400 });
    }
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO assignment_status (assignment_id, member_id, status, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(assignment_id) DO UPDATE SET
         status = excluded.status,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`
    )
      .bind(aid, memberId, status, updatedBy, now)
      .run();
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
