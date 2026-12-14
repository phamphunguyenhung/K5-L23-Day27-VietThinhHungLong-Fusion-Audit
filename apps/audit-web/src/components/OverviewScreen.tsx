import { ArrowRight, CheckCircle2, Clock, Lock, ShieldAlert } from "lucide-react";
import type { AssignmentItem, AuditReview, BudgetStats, FlagItem, ScreenId } from "../types";

interface Props {
  summary: {
    members_count: number;
    dev_sequences: number;
    tracks_count: number;
    fault_types_count: number;
    flags_count: number;
    clean_sequences: number;
    budget_total: number;
    budget_dev_cap: number;
    holdout_ready: boolean;
    lock_d27: boolean;
  };
  budgetStats: BudgetStats;
  reviews: AuditReview[];
  flags: FlagItem[];
  assignments: AssignmentItem[];
  onNavigate: (s: ScreenId) => void;
}

export function OverviewScreen({ summary, budgetStats, reviews, flags, onNavigate }: Props) {
  const confirmedOrRejected = new Set(reviews.map((r) => r.flag_id).filter(Boolean)).size;
  const pctFlags = flags.length ? Math.round((confirmedOrRejected / flags.length) * 100) : 0;

  const roadmap: Array<{
    step: number;
    title: string;
    cond: string;
    done: boolean;
    target: ScreenId;
  }> = [
    { step: 1, title: "Đọc hướng dẫn 7 loại lỗi", cond: "Nắm tiêu chí Confirm/Reject/Uncertain & SNS/LBL", done: true, target: "guide" },
    { step: 2, title: "Nhận nhiệm vụ cá nhân", cond: "Đăng nhập P1–P5 và xem sequence/track được giao", done: true, target: "tasks" },
    { step: 3, title: "Kiểm tra bằng chứng", cond: "Mở ảnh thực tế (zip local / CVAT) đúng frame", done: reviews.length > 0, target: "queue" },
    { step: 4, title: "Xác nhận hoặc bác bỏ cờ", cond: `${confirmedOrRejected}/${flags.length} cờ đã có kết luận`, done: confirmedOrRejected >= flags.length, target: "queue" },
    { step: 5, title: "Kiểm tra chéo & seq_02 sạch", cond: "Đối chiếu CUSUM, OLS & kiểm mẫu sequence_02", done: false, target: "analytics" },
    { step: 6, title: "Khóa ngưỡng (lock-d27)", cond: "Đủ audit_log.csv ≤ 24 lượt & pass labkit flags", done: summary.lock_d27, target: "submission" },
    { step: 7, title: "Kiểm tra Holdout (seq_05)", cond: "Chạy 1 lần sau tag lock-d27 (quỹ 6 lượt)", done: summary.holdout_ready, target: "submission" },
    { step: 8, title: "Nộp bài (submit)", cond: "Đủ QC6, decision, 5 báo cáo cá nhân & present.pdf", done: false, target: "submission" },
  ];

  const stats = [
    { label: "Thành viên", value: `${summary.members_count}`, sub: "P1–P5 (VietThinhHungLong)" },
    { label: "Sequence phát triển", value: `${summary.dev_sequences}`, sub: `seq 01–04 (${summary.tracks_count} tracks)` },
    { label: "Loại lỗi / Cờ", value: `${summary.fault_types_count} / ${summary.flags_count}`, sub: `${summary.clean_sequences} seq sạch (seq_02)` },
    { label: "Ngân sách đã dùng", value: `${budgetStats.totalUsed} / ${summary.budget_total}`, sub: `Dev cap ${summary.budget_dev_cap} (giữ 6 holdout)` },
    { label: "Tiến độ xác nhận cờ", value: `${confirmedOrRejected} / ${flags.length}`, sub: `${pctFlags}% cờ đã xử lý` },
    { label: "Holdout & Lock", value: summary.lock_d27 ? "Đã khóa" : "Chưa khóa", sub: summary.holdout_ready ? "Có flags_holdout" : "Chờ sequence_05" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-lg p-5">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">Day 27 · Camera–LiDAR Fusion Audit</div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Workspace Kiểm Định Nhóm VietThinhHungLong
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Đồng bộ kết quả qua Cloudflare D1 · Dữ liệu ảnh/LiDAR đọc cục bộ trên trình duyệt (không upload lên server).
          </p>
        </div>
        <button
          onClick={() => onNavigate("tasks")}
          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shrink-0 cursor-pointer"
        >
          Bắt đầu nhiệm vụ của tôi
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">{s.label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{s.value}</div>
            <div className="text-xs text-slate-600 mt-1">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Lộ trình 8 bước thực hiện</h2>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> lock-d27: {summary.lock_d27 ? "Đã gắn" : "Chưa gắn"}
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> Holdout: {summary.holdout_ready ? "Sẵn sàng" : "Chờ coach"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {roadmap.map((r) => (
            <button
              key={r.step}
              onClick={() => onNavigate(r.target)}
              className="text-left border border-slate-200 hover:border-sky-500 rounded-lg p-3.5 bg-slate-50 hover:bg-white transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-sky-700">Bước {r.step}</span>
                {r.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div className="font-semibold text-sm text-slate-900 mt-1">{r.title}</div>
              <div className="text-xs text-slate-600 mt-1">{r.cond}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
