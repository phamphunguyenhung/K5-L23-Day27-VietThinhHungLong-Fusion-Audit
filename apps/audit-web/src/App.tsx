import { useCallback, useEffect, useState } from "react";
import { BarChart3, BookOpen, CheckSquare, ClipboardList, FileCheck2, LayoutDashboard, Menu, RefreshCw, X } from "lucide-react";
import manifestRaw from "./data/manifest.json";
import { AnalyticsScreen } from "./components/AnalyticsScreen";
import { AuditQueueScreen } from "./components/AuditQueueScreen";
import { GuideScreen } from "./components/GuideScreen";
import { OverviewScreen } from "./components/OverviewScreen";
import { SubmissionScreen } from "./components/SubmissionScreen";
import { TasksScreen } from "./components/TasksScreen";
import type { LocalDatasetMap } from "./lib/localDataset";
import type { AssignmentItem, AuditReview, BudgetStats, Member, ScreenId, Verdict } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const manifest = manifestRaw as any;

const NAV: Array<{ id: ScreenId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "tasks", label: "Nhiệm vụ của tôi", icon: ClipboardList },
  { id: "queue", label: "Kiểm tra lỗi", icon: CheckSquare },
  { id: "analytics", label: "Phân tích Fusion", icon: BarChart3 },
  { id: "guide", label: "Hướng dẫn 7 lỗi", icon: BookOpen },
  { id: "submission", label: "Hồ sơ nộp bài", icon: FileCheck2 },
];

export function App() {
  const [screen, setScreen] = useState<ScreenId>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);

  const [activeMember, setActiveMember] = useState<Member | null>(() => {
    try {
      const saved = localStorage.getItem("d27_member");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [reviews, setReviews] = useState<AuditReview[]>([]);
  const [budgetStats, setBudgetStats] = useState<BudgetStats>({
    totalUsed: manifest.summary.audit_used || 0,
    totalCap: 30,
    devCap: 24,
    perSeq: {},
    perTrack: {},
  });
  const [assignmentStatuses, setAssignmentStatuses] = useState<Record<string, string>>({});
  const [syncError, setSyncError] = useState<string | null>(null);
  const [localDataset, setLocalDataset] = useState<LocalDatasetMap | null>(null);
  const [queueTarget, setQueueTarget] = useState<{
    seq: string;
    cam: string;
    track_id: string;
    frame: number;
    flag_id?: string;
  } | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.ok) {
        setReviews(data.reviews || []);
        setBudgetStats(data.budgetStats);
        const stMap: Record<string, string> = {};
        for (const a of data.assignments || []) {
          stMap[a.assignment_id] = a.status;
        }
        setAssignmentStatuses(stMap);
        setSyncError(null);
      }
    } catch {
      setSyncError("Đang chạy offline/preview (chưa kết nối D1 /api/state)");
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleLogin = async (member: Member, passcode: string) => {
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ member_id: member.alias, passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || "Xác thực thất bại" };
      }
      setActiveMember(member);
      localStorage.setItem("d27_member", JSON.stringify(member));
      return { ok: true };
    } catch {
      return { ok: false, error: "Không kết nối được /api/auth" };
    }
  };

  const handleSubmitReview = async (payload: {
    member_id: string;
    flag_id: string;
    seq: string;
    cam: string;
    track_id: string;
    frame: number;
    verdict: Verdict;
    finding: string;
    evidence_source: string;
    evidence_ref: string;
  }) => {
    const idempotency_key = `${payload.member_id}:${payload.seq}:${payload.cam}:${payload.track_id}:${payload.frame}`;
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, idempotency_key }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      await fetchState();
      return { ok: true, view_charged: Boolean(data.view_charged) };
    } catch {
      return { ok: false, error: "Không kết nối được /api/review" };
    }
  };

  const handleUpdateAssignmentStatus = async (assignmentId: string, memberId: string, status: string) => {
    setAssignmentStatuses((prev) => ({ ...prev, [assignmentId]: status }));
    try {
      await fetch("/api/assignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignment_id: assignmentId, member_id: memberId, status, updated_by: memberId }),
      });
    } catch {
      // ignore
    }
  };

  const openTaskInQueue = (task: AssignmentItem) => {
    setQueueTarget({
      seq: task.seq,
      cam: task.cam,
      track_id: task.track_id,
      frame: task.rec_frames[0] ?? task.frame_from,
      flag_id: task.id,
    });
    setScreen("queue");
  };

  const jumpFromAnalytics = (seq: string, cam: string, trackId: string, frame: number) => {
    setQueueTarget({ seq, cam, track_id: trackId, frame });
    setScreen("queue");
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-slate-50 text-slate-900">
      {/* Top Fluid Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenu((m) => !m)}
            className="lg:hidden h-9 w-9 rounded border border-slate-300 flex items-center justify-center"
            aria-label="Menu"
          >
            {mobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900">
            Day 27 · Fusion Audit
          </span>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-sky-50 text-sky-800 text-xs font-bold">
            VietThinhHungLong
          </span>
        </div>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = screen === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setScreen(n.id)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {n.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => void fetchState()}
            className="h-9 px-2.5 rounded border border-slate-300 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
            title="Đồng bộ D1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đồng bộ</span>
          </button>
          <span className="px-2.5 py-1.5 rounded bg-slate-100 font-bold text-slate-800">
            {budgetStats.totalUsed}/30 lượt
          </span>
          {activeMember && (
            <span className="hidden md:inline-block px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-800 font-bold">
              {activeMember.alias}
            </span>
          )}
        </div>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileMenu && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2 grid grid-cols-2 gap-2">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.id}
                onClick={() => {
                  setScreen(n.id);
                  setMobileMenu(false);
                }}
                className={`inline-flex items-center gap-2 h-10 px-3 rounded-lg text-xs font-semibold ${
                  screen === n.id ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-700"
                }`}
              >
                <Icon className="w-4 h-4" />
                {n.label}
              </button>
            );
          })}
        </div>
      )}

      {syncError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-1.5 text-xs text-amber-800">
          {syncError}
        </div>
      )}

      {/* Main Fluid Content */}
      <main className="flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        {screen === "overview" && (
          <OverviewScreen
            summary={manifest.summary}
            budgetStats={budgetStats}
            reviews={reviews}
            flags={manifest.flags}
            assignments={manifest.assignments}
            onNavigate={setScreen}
          />
        )}
        {screen === "tasks" && (
          <TasksScreen
            members={manifest.team.members}
            assignments={manifest.assignments}
            activeMember={activeMember}
            assignmentStatuses={assignmentStatuses}
            onLogin={handleLogin}
            onUpdateStatus={handleUpdateAssignmentStatus}
            onOpenTaskInQueue={openTaskInQueue}
          />
        )}
        {screen === "queue" && (
          <AuditQueueScreen
            flags={manifest.flags}
            assignments={manifest.assignments}
            telemetry={manifest.telemetry}
            activeMember={activeMember}
            reviews={reviews}
            budgetStats={budgetStats}
            initialTarget={queueTarget}
            localDataset={localDataset}
            onLocalDatasetLoaded={setLocalDataset}
            onSubmitReview={handleSubmitReview}
            onGoToLogin={() => setScreen("tasks")}
          />
        )}
        {screen === "analytics" && (
          <AnalyticsScreen
            branchC={manifest.branch_c}
            telemetry={manifest.telemetry}
            onJumpToFrame={jumpFromAnalytics}
          />
        )}
        {screen === "guide" && (
          <GuideScreen assignments={manifest.assignments} onOpenTaskInQueue={openTaskInQueue} />
        )}
        {screen === "submission" && (
          <SubmissionScreen
            deliverables={manifest.deliverables}
            docs={manifest.docs}
            thresholdsRaw={manifest.thresholds_raw}
            qc6={manifest.qc6}
            flags={manifest.flags}
            reviews={reviews}
          />
        )}
      </main>
    </div>
  );
}

export default App;
