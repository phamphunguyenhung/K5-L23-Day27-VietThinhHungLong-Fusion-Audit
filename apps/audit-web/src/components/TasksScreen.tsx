import { useState } from "react";
import { ArrowRight, CheckCircle2, KeyRound, UserCheck } from "lucide-react";
import type { AssignmentItem, Member } from "../types";

interface Props {
  members: Member[];
  assignments: AssignmentItem[];
  activeMember: Member | null;
  assignmentStatuses: Record<string, string>;
  onLogin: (member: Member, passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStatus: (assignmentId: string, memberId: string, status: string) => Promise<void>;
  onOpenTaskInQueue: (task: AssignmentItem) => void;
}

export function TasksScreen({
  members,
  assignments,
  activeMember,
  assignmentStatuses,
  onLogin,
  onUpdateStatus,
  onOpenTaskInQueue,
}: Props) {
  const [selectedAlias, setSelectedAlias] = useState(activeMember?.alias || members[0]?.alias || "P1");
  const [passcode, setPasscode] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = members.find((x) => x.alias === selectedAlias);
    if (!m) return;
    setBusy(true);
    setAuthMsg(null);
    const res = await onLogin(m, passcode);
    setBusy(false);
    if (!res.ok) {
      setAuthMsg(res.error || "Đăng nhập thất bại.");
    } else {
      setPasscode("");
      setAuthMsg(`Đã xác thực ${m.name} (${m.alias}).`);
    }
  };

  const visibleTasks =
    !activeMember || showAll
      ? assignments
      : assignments.filter((a) => a.member_alias === activeMember.alias || a.cross_alias === activeMember.alias);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Nhiệm vụ của tôi & Phân công 5 thành viên</h1>
            <p className="text-sm text-slate-600 mt-1">
              Chọn tên thành viên và nhập mã xác thực (4 số cuối MSSV) để đồng bộ kết quả lên Cloudflare D1.
            </p>
          </div>
          <form onSubmit={handleAuth} className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Chọn thành viên"
              value={selectedAlias}
              onChange={(e) => setSelectedAlias(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
            >
              {members.map((m) => (
                <option key={m.alias} value={m.alias}>
                  {m.alias} · {m.name} ({m.mssv})
                </option>
              ))}
            </select>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                placeholder="4 số cuối MSSV"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="h-10 pl-9 pr-3 w-40 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              {busy ? "Đang xác thực..." : "Xác nhận phiên"}
            </button>
          </form>
        </div>
        {authMsg && <div className="mt-3 text-sm font-medium text-sky-700">{authMsg}</div>}
        {activeMember && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <UserCheck className="w-4 h-4" />
              Đang làm việc: {activeMember.name} ({activeMember.alias} · {activeMember.mssv}) — {activeMember.role}
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              Hiển thị toàn bộ nhiệm vụ cả nhóm
            </label>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto min-w-0">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3 font-semibold">Phụ trách</th>
              <th className="p-3 font-semibold">Loại lỗi</th>
              <th className="p-3 font-semibold">Vị trí cần mở</th>
              <th className="p-3 font-semibold">Quỹ dự kiến</th>
              <th className="p-3 font-semibold">Kiểm chéo</th>
              <th className="p-3 font-semibold">Bàn giao</th>
              <th className="p-3 font-semibold">Trạng thái</th>
              <th className="p-3 font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleTasks.map((t) => {
              const st = assignmentStatuses[t.id] || "pending";
              const isCross = activeMember && t.cross_alias === activeMember.alias && t.member_alias !== activeMember.alias;
              return (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="p-3 font-medium text-slate-900">
                    {t.member_name} <span className="text-xs text-slate-500">({t.member_alias})</span>
                    {isCross && <div className="text-xs text-amber-700 font-semibold">Bạn kiểm chéo</div>}
                  </td>
                  <td className="p-3">
                    <span className="inline-block px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-semibold text-xs">
                      {t.fault_type}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-xs text-slate-700">
                    {t.seq} · {t.cam} · track {t.track_id} · f{t.frame_from}–{t.frame_to}
                  </td>
                  <td className="p-3 text-slate-700">{t.expected_views} lượt</td>
                  <td className="p-3 text-slate-700">{t.cross_alias}</td>
                  <td className="p-3 text-slate-600 max-w-xs">{t.deliverable}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Trạng thái ${t.id}`}
                      value={st}
                      onChange={(e) => activeMember && onUpdateStatus(t.id, activeMember.alias, e.target.value)}
                      disabled={!activeMember}
                      className="h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="pending">Chưa làm</option>
                      <option value="in_progress">Đang kiểm</option>
                      <option value="done">Đã xong</option>
                      <option value="cross_checked">Đã kiểm chéo</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => onOpenTaskInQueue(t)}
                      className="inline-flex items-center gap-1 h-9 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Mở kiểm tra
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
