import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  FolderUp,
  HelpCircle,
  Pause,
  Play,
  Save,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CUBOID_EDGES, projectCorners, veloToCam } from "../lib/geometry";
import { parseLocalZip, type LocalDatasetMap } from "../lib/localDataset";
import type {
  AssignmentItem,
  AuditReview,
  BudgetStats,
  FlagItem,
  Member,
  SequenceTelemetry,
  Verdict,
} from "../types";

interface Props {
  flags: FlagItem[];
  assignments: AssignmentItem[];
  telemetry: Record<string, SequenceTelemetry>;
  activeMember: Member | null;
  reviews: AuditReview[];
  budgetStats: BudgetStats;
  initialTarget: { seq: string; cam: string; track_id: string; frame: number; flag_id?: string } | null;
  localDataset: LocalDatasetMap | null;
  onLocalDatasetLoaded: (ds: LocalDatasetMap) => void;
  onSubmitReview: (payload: {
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
  }) => Promise<{ ok: boolean; error?: string; view_charged?: boolean }>;
  onGoToLogin: () => void;
}

export function AuditQueueScreen({
  flags,
  assignments,
  telemetry,
  activeMember,
  reviews,
  budgetStats,
  initialTarget,
  localDataset,
  onLocalDatasetLoaded,
  onSubmitReview,
  onGoToLogin,
}: Props) {
  const [seqFilter, setSeqFilter] = useState<string>("all");
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const [seq, setSeq] = useState<string>(initialTarget?.seq || "sequence_01");
  const [cam, setCam] = useState<string>(initialTarget?.cam || "cam03");
  const [trackId, setTrackId] = useState<string>(initialTarget?.track_id || "2");
  const [frame, setFrame] = useState<number>(initialTarget?.frame ?? 8);
  const [flagId, setFlagId] = useState<string>(initialTarget?.flag_id || flags[0]?.flag_id || "");

  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [zoomSuspect, setZoomSuspect] = useState<boolean>(false);
  const [compareSideBySide, setCompareSideBySide] = useState<boolean>(false);
  const [compareFrame, setCompareFrame] = useState<number>(0);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [playing, setPlaying] = useState<boolean>(false);

  const [verdict, setVerdict] = useState<Verdict | "">("");
  const [finding, setFinding] = useState<string>("");
  const [evidenceSource, setEvidenceSource] = useState<string>("web_local_zip");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [zipLoading, setZipLoading] = useState<boolean>(false);

  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [cmpImgUrl, setCmpImgUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Build unified queue list from flags + clean spot check
  const queueItems = useMemo(() => {
    const base = flags.map((f) => ({
      id: f.flag_id,
      seq: f.seq,
      cam: f.cam || "cam01",
      track_id: f.track_id || "2",
      frame: Number(f.frame_from || 0),
      frame_from: Number(f.frame_from || 0),
      frame_to: Number(f.frame_to || 0),
      rule: f.rule,
      value: f.value,
      kind: f.kind,
    }));
    const clean = assignments.find((a) => a.id === "task_clean");
    if (clean) {
      base.push({
        id: "sequence_02_clean_spot_check",
        seq: clean.seq,
        cam: clean.cam,
        track_id: clean.track_id,
        frame: clean.rec_frames[0] ?? 10,
        frame_from: clean.frame_from,
        frame_to: clean.frame_to,
        rule: "clean_spot_check",
        value: "0 cờ (đối chứng sạch)",
        kind: "clean",
      });
    }
    return seqFilter === "all" ? base : base.filter((x) => x.seq === seqFilter);
  }, [flags, assignments, seqFilter]);

  // Apply initialTarget from deep links
  useEffect(() => {
    if (!initialTarget) return;
    setSeq(initialTarget.seq);
    setCam(initialTarget.cam);
    setTrackId(initialTarget.track_id);
    setFrame(initialTarget.frame);
    setCompareFrame(Math.max(0, initialTarget.frame - 4));
    if (initialTarget.flag_id) setFlagId(initialTarget.flag_id);
  }, [initialTarget]);

  // Load draft from localStorage when target changes
  useEffect(() => {
    const draftKey = `d27_draft:${seq}:${cam}:${trackId}:${frame}`;
    const existing = reviews.find(
      (r) => r.seq === seq && r.cam === cam && r.track_id === trackId && r.frame === frame
    );
    if (existing) {
      setVerdict(existing.verdict);
      setFinding(existing.finding);
      setEvidenceSource(existing.evidence_source || "web_local_zip");
      return;
    }
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        setVerdict(d.verdict || "");
        setFinding(d.finding || "");
        setEvidenceSource(d.evidence_source || "web_local_zip");
        return;
      }
    } catch {
      // ignore
    }
    setVerdict("");
    setFinding("");
  }, [seq, cam, trackId, frame, reviews]);

  // Save draft to localStorage
  useEffect(() => {
    const draftKey = `d27_draft:${seq}:${cam}:${trackId}:${frame}`;
    try {
      if (verdict || finding) {
        localStorage.setItem(draftKey, JSON.stringify({ verdict, finding, evidence_source: evidenceSource }));
      }
    } catch {
      // ignore
    }
  }, [seq, cam, trackId, frame, verdict, finding, evidenceSource]);

  // Load local image if dataset zip is imported
  useEffect(() => {
    let cancelled = false;
    const loader = localDataset?.[seq]?.imageLoaders[`${cam}:${frame}`];
    if (!loader) {
      setImgUrl(null);
    } else {
      loader().then((u) => {
        if (!cancelled) setImgUrl(u);
      });
    }
    const cmpLoader = compareSideBySide ? localDataset?.[seq]?.imageLoaders[`${cam}:${compareFrame}`] : null;
    if (!cmpLoader) {
      setCmpImgUrl(null);
    } else {
      cmpLoader().then((u) => {
        if (!cancelled) setCmpImgUrl(u);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [localDataset, seq, cam, frame, compareSideBySide, compareFrame]);

  // Playback timer
  const seqTelemetry = telemetry[seq];
  const maxFrame = seqTelemetry?.frames?.length ? Math.max(...seqTelemetry.frames) : 19;
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setFrame((f) => (f >= maxFrame ? 0 : f + 1));
    }, 450);
    return () => clearInterval(t);
  }, [playing, maxFrame]);

  const selectQueueItem = (idx: number) => {
    const item = queueItems[idx];
    if (!item) return;
    setSelectedIdx(idx);
    setSeq(item.seq);
    setCam(item.cam);
    setTrackId(item.track_id);
    setFrame(item.frame);
    setCompareFrame(Math.max(0, item.frame - 4));
    setFlagId(item.id);
    setStatusMsg(null);
  };

  const handleSave = async () => {
    if (!activeMember) {
      setStatusMsg("Vui lòng chọn thành viên và xác thực ở mục 'Nhiệm vụ của tôi' trước khi lưu.");
      return;
    }
    if (!verdict) {
      setStatusMsg("Chọn kết luận: Confirm (1), Reject (2) hoặc Uncertain (3).");
      return;
    }
    if (!finding.trim()) {
      setStatusMsg("Nhập bằng chứng quan sát được vào ô Finding.");
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    const res = await onSubmitReview({
      member_id: activeMember.alias,
      flag_id: flagId,
      seq,
      cam,
      track_id: trackId,
      frame,
      verdict,
      finding: finding.trim(),
      evidence_source: evidenceSource,
      evidence_ref: `${seq}/${cam}/f${frame}/track_${trackId}`,
    });
    setSaving(false);
    if (!res.ok) {
      setStatusMsg(`Lỗi: ${res.error}`);
    } else {
      setStatusMsg(
        res.view_charged
          ? "Đã lưu & đồng bộ D1 (+1 lượt vào ngân sách)."
          : "Đã cập nhật kết quả (lượt này đã mở trước đó, không tính thêm ngân sách)."
      );
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void handleSave();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      } else if (e.key === "1") {
        setVerdict("Confirm");
      } else if (e.key === "2") {
        setVerdict("Reject");
      } else if (e.key === "3") {
        setVerdict("Uncertain");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFrame((f) => Math.max(0, f - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFrame((f) => Math.min(maxFrame, f + 1));
      } else if (e.key.toLowerCase() === "j") {
        selectQueueItem(Math.min(queueItems.length - 1, selectedIdx + 1));
      } else if (e.key.toLowerCase() === "k") {
        selectQueueItem(Math.max(0, selectedIdx - 1));
      } else if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "z") {
        setZoomSuspect((z) => !z);
      } else if (e.key.toLowerCase() === "o") {
        setShowOverlay((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleZipImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setZipLoading(true);
    setStatusMsg("Đang giải nén day27_practice.zip tại trình duyệt (không upload lên server)...");
    try {
      const ds = await parseLocalZip(f);
      onLocalDatasetLoaded(ds);
      setStatusMsg(`Đã nạp cục bộ ${Object.keys(ds).length} sequence từ ${f.name}.`);
    } catch (err) {
      setStatusMsg(`Không đọc được file zip: ${String(err)}`);
    } finally {
      setZipLoading(false);
    }
  };

  // Compute 3D projections for the current frame if localDataset is loaded
  const localSeq = localDataset?.[seq];
  const imgSize = localSeq?.calib.image_size || seqTelemetry?.image_size || [1280, 720];
  const projectedBoxes = useMemo(() => {
    if (!localSeq || !showOverlay) return [];
    const frameObj = localSeq.labelsByFrame[frame];
    const mounts = localSeq.calib.cam_to_velo_by_frame[cam];
    const intrinsic = localSeq.calib.intrinsic[cam];
    if (!frameObj || !mounts || !mounts[frame] || !intrinsic) return [];
    const extrinsic = veloToCam(mounts[frame]);
    return frameObj.objects
      .map((obj) => {
        const proj = projectCorners(obj, intrinsic, extrinsic, imgSize);
        if (!proj) return null;
        return { tid: String(obj.track_id), proj };
      })
      .filter(Boolean) as Array<{ tid: string; proj: NonNullable<ReturnType<typeof projectCorners>> }>;
  }, [localSeq, showOverlay, frame, cam, imgSize]);

  const currentTrack = seqTelemetry?.tracks?.[trackId];
  const currentFrameStat = currentTrack?.frames?.find((x) => x.frame === frame);
  const currentCamMedian = seqTelemetry?.cam_series?.[cam]?.find((x) => x.frame === frame)?.median_px;

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleZipImport}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={zipLoading}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer"
          >
            <FolderUp className="w-4 h-4" />
            {zipLoading ? "Đang nạp..." : localDataset ? "Đã nạp zip cục bộ (đổi file)" : "Import day27_practice.zip (cục bộ)"}
          </button>

          <select
            aria-label="Sequence"
            value={seq}
            onChange={(e) => setSeq(e.target.value)}
            className="h-9 px-2 rounded border border-slate-300 text-xs bg-white font-mono"
          >
            {["sequence_01", "sequence_02", "sequence_03", "sequence_04"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Camera"
            value={cam}
            onChange={(e) => setCam(e.target.value)}
            className="h-9 px-2 rounded border border-slate-300 text-xs bg-white font-mono"
          >
            {["cam01", "cam03", "cam05"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Track"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="h-9 px-2 rounded border border-slate-300 text-xs bg-white font-mono"
          >
            {Object.keys(seqTelemetry?.tracks || { "2": true }).map((t) => (
              <option key={t} value={t}>track {t}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => setShowOverlay((v) => !v)}
            className={`inline-flex items-center gap-1 h-9 px-2.5 rounded border cursor-pointer ${
              showOverlay ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300"
            }`}
            title="Phím O"
          >
            {showOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Overlay (O)
          </button>
          <button
            onClick={() => setZoomSuspect((v) => !v)}
            className={`inline-flex items-center gap-1 h-9 px-2.5 rounded border cursor-pointer ${
              zoomSuspect ? "bg-sky-700 text-white border-sky-700" : "bg-white text-slate-700 border-slate-300"
            }`}
            title="Phím Z"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            Zoom nghi ngờ (Z)
          </button>
          <button
            onClick={() => setCompareSideBySide((v) => !v)}
            className={`inline-flex items-center gap-1 h-9 px-2.5 rounded border cursor-pointer ${
              compareSideBySide ? "bg-amber-600 text-white border-amber-600" : "bg-white text-slate-700 border-slate-300"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            So sánh 2 frame
          </button>
          <span className="px-2.5 py-1.5 rounded bg-slate-100 font-semibold text-slate-800">
            Ngân sách: {budgetStats.totalUsed}/{budgetStats.totalCap} (seq: {budgetStats.perSeq[seq] || 0}/10 · track: {budgetStats.perTrack[`${seq}:${trackId}`] || 0}/3)
          </span>
        </div>
      </div>

      {/* Main 3-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Queue */}
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-lg p-3 flex flex-col max-h-[640px]">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-900">Hàng đợi cờ ({queueItems.length})</h2>
            <select
              aria-label="Lọc sequence"
              value={seqFilter}
              onChange={(e) => setSeqFilter(e.target.value)}
              className="h-8 px-2 rounded border border-slate-300 text-xs"
            >
              <option value="all">Tất cả seq</option>
              <option value="sequence_01">seq_01</option>
              <option value="sequence_02">seq_02</option>
              <option value="sequence_03">seq_03</option>
              <option value="sequence_04">seq_04</option>
            </select>
          </div>
          <div className="overflow-y-auto space-y-2 pr-1">
            {queueItems.map((it, idx) => {
              const doneRev = reviews.find((r) => r.flag_id === it.id);
              const active = idx === selectedIdx && it.seq === seq && it.id === flagId;
              return (
                <button
                  key={it.id}
                  onClick={() => selectQueueItem(idx)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer ${
                    active ? "border-sky-600 bg-sky-50" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{it.rule}</span>
                    {doneRev && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          doneRev.verdict === "Confirm"
                            ? "bg-emerald-100 text-emerald-800"
                            : doneRev.verdict === "Reject"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {doneRev.verdict}
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-slate-600 mt-1">
                    {it.seq} · {it.cam} · trk {it.track_id} · f{it.frame_from}–{it.frame_to}
                  </div>
                  <div className="text-slate-700 mt-0.5">{it.value}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Viewer */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-3 flex flex-col gap-3">
          <div className={`grid gap-2 ${compareSideBySide ? "grid-cols-2" : "grid-cols-1"}`}>
            {compareSideBySide && (
              <div className="relative bg-slate-950 rounded overflow-hidden border border-slate-300">
                <div className="absolute top-2 left-2 z-10 bg-slate-900/85 text-white text-xs px-2 py-1 rounded">
                  Frame đối chứng: f{compareFrame}
                  <input
                    type="number"
                    min={0}
                    max={maxFrame}
                    value={compareFrame}
                    onChange={(e) => setCompareFrame(Number(e.target.value))}
                    className="ml-2 w-12 bg-slate-800 text-white px-1 rounded"
                  />
                </div>
                {cmpImgUrl ? (
                  <img src={cmpImgUrl} alt="Compare frame" className="w-full h-auto block" />
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-400 text-xs p-4 text-center">
                    Import day27_practice.zip để xem ảnh frame đối chứng f{compareFrame}
                  </div>
                )}
              </div>
            )}

            <div className="relative bg-slate-950 rounded overflow-hidden border border-slate-300">
              <div className="absolute top-2 left-2 z-10 bg-slate-900/85 text-white text-xs px-2 py-1 rounded font-mono">
                {seq} · {cam} · f{frame} · trk {trackId}
              </div>
              <div className="absolute top-2 right-2 z-10 flex gap-1">
                <button
                  onClick={() => setZoomScale((s) => Math.max(1, Number((s - 0.25).toFixed(2))))}
                  className="bg-slate-900/85 text-white p-1.5 rounded cursor-pointer"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
                  className="bg-slate-900/85 text-white p-1.5 rounded cursor-pointer"
                  title="Phóng to"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                className="relative w-full overflow-auto"
                style={{
                  transform: `scale(${zoomSuspect ? 1.8 : zoomScale})`,
                  transformOrigin: "center center",
                  transition: "transform 150ms ease",
                }}
              >
                {imgUrl ? (
                  <div className="relative w-full">
                    <img src={imgUrl} alt={`${seq} ${cam} f${frame}`} className="w-full h-auto block" />
                    {showOverlay && (
                      <svg
                        viewBox={`0 0 ${imgSize[0]} ${imgSize[1]}`}
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        {projectedBoxes.map(({ tid, proj }) => {
                          const isTarget = tid === trackId;
                          const color = isTarget ? "#ef4444" : "#22c55e";
                          return (
                            <g key={tid}>
                              {CUBOID_EDGES.map(([a, b], i) => (
                                <line
                                  key={i}
                                  x1={proj.pixels[a][0]}
                                  y1={proj.pixels[a][1]}
                                  x2={proj.pixels[b][0]}
                                  y2={proj.pixels[b][1]}
                                  stroke={color}
                                  strokeWidth={isTarget ? 3 : 1.5}
                                />
                              ))}
                              <text
                                x={proj.bbox[0]}
                                y={Math.max(18, proj.bbox[1] - 4)}
                                fill={color}
                                fontSize="18"
                                fontWeight="bold"
                              >
                                T{tid}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>
                ) : (
                  <div className="h-72 flex flex-col items-center justify-center text-slate-300 p-6 text-center gap-2">
                    <div className="text-sm font-semibold">Chế độ số liệu (chưa nạp day27_practice.zip)</div>
                    <p className="text-xs text-slate-400 max-w-md">
                      Bấm <strong>Import day27_practice.zip (cục bộ)</strong> ở góc trên để xem ảnh camera thật + wireframe cuboid 3D ngay trên trình duyệt (không gửi ảnh lên server), hoặc đối chiếu trực tiếp trên CVAT local (<code>http://localhost:8080</code>).
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Timeline */}
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5 flex items-center gap-3">
            <button
              onClick={() => setPlaying((p) => !p)}
              className="h-8 w-8 rounded bg-slate-900 text-white flex items-center justify-center cursor-pointer shrink-0"
              title="Phím Space"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setFrame((f) => Math.max(0, f - 1))}
              className="h-8 w-8 rounded border border-slate-300 bg-white flex items-center justify-center cursor-pointer shrink-0"
              title="Phím mũi tên trái"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="range"
              aria-label="Frame timeline"
              min={0}
              max={maxFrame}
              value={frame}
              onChange={(e) => setFrame(Number(e.target.value))}
              className="flex-1"
            />
            <button
              onClick={() => setFrame((f) => Math.min(maxFrame, f + 1))}
              className="h-8 w-8 rounded border border-slate-300 bg-white flex items-center justify-center cursor-pointer shrink-0"
              title="Phím mũi tên phải"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs font-bold text-slate-800 w-16 text-right">
              f{frame}/{maxFrame}
            </span>
          </div>
        </div>

        {/* Right: Metrics & Confirmation Form */}
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-lg p-3 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Chỉ số & Biểu mẫu xác nhận</h2>

          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200">
            <div><span className="text-slate-500">Speed:</span> <strong>{currentTrack?.speed_ms ?? "—"} m/s</strong></div>
            <div><span className="text-slate-500">LiDAR pts:</span> <strong>{currentFrameStat?.lidar_pts ?? "—"}</strong></div>
            <div><span className="text-slate-500">Size (l/w/h):</span> <strong>{currentFrameStat ? `${currentFrameStat.l}/${currentFrameStat.w}/${currentFrameStat.h}` : "—"}</strong></div>
            <div><span className="text-slate-500">Yaw:</span> <strong>{currentFrameStat ? `${currentFrameStat.yaw_deg}°` : "—"}</strong></div>
            <div><span className="text-slate-500">Track res:</span> <strong>{currentFrameStat?.cam_residuals?.[cam] ?? "—"} px</strong></div>
            <div><span className="text-slate-500">Cam med:</span> <strong>{currentCamMedian ?? "—"} px</strong></div>
          </div>

          {!activeMember && (
            <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-xs text-amber-900">
              Bạn chưa đăng nhập phiên thành viên.{" "}
              <button onClick={onGoToLogin} className="underline font-bold cursor-pointer">
                Đăng nhập P1–P5
              </button>{" "}
              để lưu kết quả lên D1.
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">Kết luận (phím 1 / 2 / 3):</div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setVerdict("Confirm")}
                className={`h-9 rounded text-xs font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                  verdict === "Confirm" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                <Check className="w-3.5 h-3.5" /> Confirm
              </button>
              <button
                type="button"
                onClick={() => setVerdict("Reject")}
                className={`h-9 rounded text-xs font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                  verdict === "Reject" ? "bg-rose-600 text-white border-rose-600" : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                <X className="w-3.5 h-3.5" /> Reject
              </button>
              <button
                type="button"
                onClick={() => setVerdict("Uncertain")}
                className={`h-9 rounded text-xs font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                  verdict === "Uncertain" ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" /> Chưa rõ
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Nguồn quan sát:</label>
            <select
              aria-label="Nguồn quan sát"
              value={evidenceSource}
              onChange={(e) => setEvidenceSource(e.target.value)}
              className="w-full h-9 px-2 rounded border border-slate-300 text-xs bg-white"
            >
              <option value="web_local_zip">Web Local Zip (ảnh đọc tại máy)</option>
              <option value="cvat_local">CVAT Local (http://localhost:8080)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">Ghi chú bằng chứng (Finding):</label>
            <textarea
              rows={3}
              value={finding}
              onChange={(e) => setFinding(e.target.value)}
              placeholder="Ghi số đo / quan sát thực tế (vd: cam03 f8 lệch ~19px cả xe đỗ và xe chạy)..."
              className="w-full p-2 rounded border border-slate-300 text-xs"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 h-10 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Đang lưu..." : "Lưu kết quả (Ctrl+S)"}
            </button>
            <button
              type="button"
              onClick={() => selectQueueItem(Math.min(queueItems.length - 1, selectedIdx + 1))}
              className="h-10 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              title="Phím J"
            >
              Tiếp (J)
            </button>
          </div>

          {statusMsg && (
            <div className="text-xs p-2 rounded bg-slate-100 text-slate-800 font-medium">{statusMsg}</div>
          )}

          <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            Phím tắt: <code>1/2/3</code> Kết luận · <code>←/→</code> Frame · <code>J/K</code> Nhiệm vụ · <code>Space</code> Phát · <code>Z</code> Zoom · <code>O</code> Overlay · <code>Ctrl+S</code> Lưu
          </div>
        </div>
      </div>
    </div>
  );
}
