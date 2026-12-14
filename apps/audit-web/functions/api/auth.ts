interface Env {
  DB: D1Database;
  MEMBER_CODES_JSON?: string;
}

const DEFAULT_CODES: Record<string, string> = {
  P1: "3247", // Trần Thành Hùng (4 số cuối MSSV)
  P2: "4040", // Bùi Văn Thịnh
  P3: "4045", // Nguyễn Xuân Việt
  P4: "4058", // Trần Nguyễn Phi Long
  P5: "4062", // Phạm Phú Nguyễn Hưng
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json()) as { member_id?: string; passcode?: string };
    const memberId = (body.member_id || "").trim().toUpperCase();
    const passcode = (body.passcode || "").trim();
    const codes = env.MEMBER_CODES_JSON ? JSON.parse(env.MEMBER_CODES_JSON) : DEFAULT_CODES;

    if (!memberId || !codes[memberId]) {
      return Response.json({ ok: false, error: "Thành viên không hợp lệ." }, { status: 400 });
    }
    if (codes[memberId] !== passcode) {
      return Response.json({ ok: false, error: "Mã xác thực không đúng (gợi ý: 4 số cuối MSSV)." }, { status: 401 });
    }
    return Response.json({ ok: true, member_id: memberId });
  } catch {
    return Response.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
};
