import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { SequenceTelemetry } from "../types";

interface BranchCCam {
  n_obs: number;
  static_med_px: number | null;
  n_static: number;
  moving_med_px: number | null;
  n_moving: number;
  moving_minus_static_px: number | null;
  cusum: {
    detected: boolean;
    change_frame: number | null;
    before_med: number;
    after_med: number;
    max_cusum: number;
  };
  regression_all: { n: number; slope: number; intercept: number; r2: number };
  regression_after_cp?: { n: number; slope: number; intercept: number; r2: number } | null;
}

interface Props {
  branchC: { sequences: Record<string, { cameras: Record<string, BranchCCam> }> };
  telemetry: Record<string, SequenceTelemetry>;
  onJumpToFrame: (seq: string, cam: string, trackId: string, frame: number) => void;
}

export function AnalyticsScreen({ branchC, telemetry, onJumpToFrame }: Props) {
  const [seq, setSeq] = useState("sequence_01");
  const [cam, setCam] = useState("cam03");
  const [trackId, setTrackId] = useState("3");

  const seqTel = telemetry[seq];
  const series = seqTel?.cam_series?.[cam] || [];
  const camBranch = branchC.sequences?.[seq]?.cameras?.[cam];
  const track = seqTel?.tracks?.[trackId] || Object.values(seqTel?.tracks || {})[0];

  const maxPx = useMemo(() => Math.max(10, ...series.map((p) => p.median_px)), [series]);

  return (
    <div className="space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-center gap-2.5 text-sm text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          Kết quả thống kê (CUSUM, OLS, kích thước) dùng để định vị nghi ngờ — <strong>không thay thế xác nhận bằng mắt</strong>. Click vào bất kỳ điểm frame nào trên đồ thị để mở trực tiếp trong Audit Queue.
        </span>
      </div>

      {/* Controls & Quick Presets */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Sequence phân tích"
            value={seq}
            onChange={(e) => {
              setSeq(e.target.value);
              const firstTrk = Object.keys(telemetry[e.target.value]?.tracks || {})[0] || "1";
              setTrackId(firstTrk);
            }}
            className="h-9 px-3 rounded border border-slate-300 text-sm bg-white font-mono"
          >
            {Object.keys(telemetry).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Camera phân tích"
            value={cam}
            onChange={(e) => setCam(e.target.value)}
            className="h-9 px-3 rounded border border-slate-300 text-sm bg-white font-mono"
          >
            {["cam01", "cam03", "cam05"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Track phân tích"
            value={track?.track_id || trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="h-9 px-3 rounded border border-slate-300 text-sm bg-white font-mono"
          >
            {Object.keys(seqTel?.tracks || {}).map((t) => (
              <option key={t} value={t}>track {t} ({seqTel.tracks[t].speed_ms} m/s)</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            onClick={() => { setSeq("sequence_01"); setCam("cam03"); setTrackId("3"); }}
            className="h-9 px-3 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold cursor-pointer"
          >
            Preset: Seq01 Calib (cam03 f8)
          </button>
          <button
            onClick={() => { setSeq("sequence_03"); setCam("cam05"); setTrackId("2"); }}
            className="h-9 px-3 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
          >
            Preset: Seq03 Sync (cam05 f0–9)
          </button>
          <button
            onClick={() => { setSeq("sequence_04"); setCam("cam01"); setTrackId("90"); }}
            className="h-9 px-3 rounded bg-rose-50 text-rose-800 border border-rose-200 font-semibold cursor-pointer"
          >
            Preset: Seq04 Ghost (track 90)
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Residual by Frame + CUSUM */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Residual trung vị theo frame ({seq} · {cam})</h2>
            {camBranch?.cusum?.detected && (
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-xs font-bold">
                CUSUM CP @ frame {camBranch.cusum.change_frame}
              </span>
            )}
          </div>
          <svg viewBox="0 0 520 200" className="w-full h-48 bg-slate-50 rounded border border-slate-200">
            <line x1="40" y1="170" x2="500" y2="170" stroke="#94a3b8" />
            <line x1="40" y1="20" x2="40" y2="170" stroke="#94a3b8" />
            {series.length > 1 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                points={series
                  .map((p, i) => {
                    const x = 45 + (i / Math.max(1, series.length - 1)) * 445;
                    const y = 170 - (p.median_px / maxPx) * 140;
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />
            )}
            {series.map((p, i) => {
              const x = 45 + (i / Math.max(1, series.length - 1)) * 445;
              const y = 170 - (p.median_px / maxPx) * 140;
              const isCp = camBranch?.cusum?.change_frame === p.frame;
              return (
                <g
                  key={p.frame}
                  className="cursor-pointer"
                  onClick={() => onJumpToFrame(seq, cam, track?.track_id || "2", p.frame)}
                >
                  <circle cx={x} cy={y} r={isCp ? 6 : 4} fill={isCp ? "#dc2626" : "#0284c7"} />
                  <title>{`Frame ${p.frame}: ${p.median_px} px (click để mở)`}</title>
                </g>
              );
            })}
            <text x="10" y="25" fontSize="10" fill="#475569">{maxPx.toFixed(0)}px</text>
            <text x="14" y="172" fontSize="10" fill="#475569">0</text>
            <text x="250" y="192" fontSize="10" fill="#475569" textAnchor="middle">Frame (click điểm để mở Audit Queue)</text>
          </svg>

          {camBranch && (
            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded border border-slate-200">
              <div>
                <div className="text-slate-500">Xe đỗ / Xe chạy</div>
                <div className="font-bold text-slate-900">
                  {camBranch.static_med_px?.toFixed(2) ?? "NA"} / {camBranch.moving_med_px?.toFixed(2) ?? "NA"} px
                </div>
              </div>
              <div>
                <div className="text-slate-500">Chênh lệch (chạy - đỗ)</div>
                <div className="font-bold text-slate-900">
                  {camBranch.moving_minus_static_px !== null ? `${camBranch.moving_minus_static_px >= 0 ? "+" : ""}${camBranch.moving_minus_static_px.toFixed(2)} px` : "NA"}
                </div>
              </div>
              <div>
                <div className="text-slate-500">OLS Slope / R²</div>
                <div className="font-bold text-slate-900">
                  {camBranch.regression_all.slope.toFixed(3)} / R²={camBranch.regression_all.r2.toFixed(3)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Track Dimensions, Yaw & LiDAR Support */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Lịch sử Track {track?.track_id} ({track?.speed_ms} m/s) — LiDAR Support & Kích thước
          </h2>
          <div className="overflow-x-auto max-h-64 border border-slate-200 rounded">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 sticky top-0">
                <tr>
                  <th className="p-2">Frame</th>
                  <th className="p-2">l × w × h (m)</th>
                  <th className="p-2">Yaw (°)</th>
                  <th className="p-2">LiDAR pts</th>
                  <th className="p-2">Res ({cam})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(track?.frames || []).map((fr) => {
                  const lowPts = fr.lidar_pts !== null && fr.lidar_pts < 10;
                  return (
                    <tr
                      key={fr.frame}
                      onClick={() => onJumpToFrame(seq, cam, track.track_id, fr.frame)}
                      className={`cursor-pointer hover:bg-sky-50 ${lowPts ? "bg-rose-50" : ""}`}
                    >
                      <td className="p-2 font-mono font-bold">f{fr.frame}</td>
                      <td className="p-2 font-mono">{fr.l} × {fr.w} × {fr.h}</td>
                      <td className="p-2 font-mono">{fr.yaw_deg}°</td>
                      <td className={`p-2 font-mono font-bold ${lowPts ? "text-rose-700" : "text-slate-800"}`}>
                        {fr.lidar_pts ?? "—"}
                      </td>
                      <td className="p-2 font-mono">{fr.cam_residuals?.[cam] ?? "—"} px</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
