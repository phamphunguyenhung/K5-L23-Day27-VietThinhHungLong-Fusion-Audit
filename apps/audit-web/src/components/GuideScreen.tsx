import { ArrowRight, Info } from "lucide-react";
import type { AssignmentItem } from "../types";

interface FaultGuide {
  id: string;
  name: string;
  location: string;
  seq: string;
  cam: string;
  track_id: string;
  frame_before: number;
  frame_err: number;
  cause: "SNS" | "LBL" | "SNS / PRC" | "LBL / MDL";
  cues: string;
  confirmCond: string;
  rejectCond: string;
  uncertainCond: string;
  schematicType: "calib" | "sizedrift" | "sync" | "yaw" | "idswap" | "oversize" | "ghost";
  assignmentId: string;
}

const FAULTS: FaultGuide[] = [
  {
    id: "calib_step",
    name: "1. Calibration step",
    location: "Seq01 · cam03 · frame 8–19",
    seq: "sequence_01",
    cam: "cam03",
    track_id: "2",
    frame_before: 4,
    frame_err: 8,
    cause: "SNS",
    cues: "Từ frame 8, cả xe đỗ lẫn xe chạy trên cam03 đều lệch cùng hướng ~19 px (1.10°).",
    confirmCond: "Cả xe đỗ (track 2) và xe chạy đều lệch cùng hướng so với khung xe thật trên ảnh.",
    rejectCond: "Khung 3D ôm sát thân xe trên ảnh ở cả xe đỗ và xe chạy.",
    uncertainCond: "Xe bị che khuất hoặc góc nhìn quá xiên không thấy rõ mép thân xe.",
    schematicType: "calib",
    assignmentId: "task_calib",
  },
  {
    id: "size_drift",
    name: "2. Size drift",
    location: "Seq01 · track 3 · frame 10–19",
    seq: "sequence_01",
    cam: "cam01",
    track_id: "3",
    frame_before: 5,
    frame_err: 14,
    cause: "LBL",
    cues: "Kích thước cuboid tăng +25% từ frame 10 (size_cv = 0.111) so với 3 frame đầu.",
    confirmCond: "Box 3D ở frame 10–19 dài/rộng hơn rõ rệt so với frame 0–9 và thừa ra khỏi thân xe.",
    rejectCond: "Kích thước xe thay đổi hợp lý do góc nhìn hoặc frame 0–9 ban đầu bị cắt cụt.",
    uncertainCond: "Biên xe mờ hoặc bị xe khác che một phần đầu/đuôi.",
    schematicType: "sizedrift",
    assignmentId: "task_sizedrift",
  },
  {
    id: "moving_only",
    name: "3. Temporal sync",
    location: "Seq03 · cam05 · frame 0–9",
    seq: "sequence_03",
    cam: "cam05",
    track_id: "7",
    frame_before: 14,
    frame_err: 4,
    cause: "SNS / PRC",
    cues: "Xe đỗ khớp (~2 px), trong khi xe chạy lệch +9.7 px theo chiều chuyển động (OLS slope +1.981).",
    confirmCond: "Cùng 1 frame trên cam05: xe đỗ nằm đúng thân xe, xe chạy bị trượt trước/sau theo hướng chạy.",
    rejectCond: "Cả xe đỗ và xe chạy cùng lệch (đó là Calibration) hoặc cả hai đều khớp.",
    uncertainCond: "Không có đủ cặp xe đỗ + xe chạy cùng xuất hiện trên khung hình.",
    schematicType: "sync",
    assignmentId: "task_sync",
  },
  {
    id: "yaw_flip",
    name: "4. Yaw flip (đảo đầu)",
    location: "Seq03 · track 2 · frame 6–9",
    seq: "sequence_03",
    cam: "cam01",
    track_id: "2",
    frame_before: 5,
    frame_err: 6,
    cause: "LBL",
    cues: "Góc yaw nhảy đột ngột 180° tại frame 6 và quay lại ở frame 10.",
    confirmCond: "Hướng đầu cuboid (trục X / mặt trước) quay ngược với đầu xe thật trên ảnh.",
    rejectCond: "Xe thực tế đang quay đầu hoặc chỉ sai lệch góc nhỏ < 30°.",
    uncertainCond: "Xe ở quá xa, không phân biệt được đầu xe và đuôi xe trên ảnh.",
    schematicType: "yaw",
    assignmentId: "task_yaw",
  },
  {
    id: "implied_speed",
    name: "5. ID swap",
    location: "Seq03 · track 4 và 6 · frame 11–12",
    seq: "sequence_03",
    cam: "cam01",
    track_id: "4",
    frame_before: 11,
    frame_err: 12,
    cause: "LBL",
    cues: "Tốc độ bước đạt 84.5 m/s tại frame 11→12 do hai track bị tráo ID cho nhau.",
    confirmCond: "So sánh frame 11 và 12: nhãn track 4 nhảy sang xe của track 6 và ngược lại.",
    rejectCond: "Track vẫn bám đúng cùng 1 chiếc xe vật lý qua cả hai frame.",
    uncertainCond: "Một trong hai xe ra khỏi vùng nhìn hoặc bị che hoàn toàn ở frame 12.",
    schematicType: "idswap",
    assignmentId: "task_idswap",
  },
  {
    id: "size_plausible",
    name: "6. Oversized cuboid",
    location: "Seq04 · track 5 · frame 0–19",
    seq: "sequence_04",
    cam: "cam01",
    track_id: "5",
    frame_before: 0,
    frame_err: 9,
    cause: "LBL",
    cues: "Chiều dài cuboid l=9.50 m (xe con chuẩn 3.0–6.0 m), median_residual = 8.5 px.",
    confirmCond: "Xe thật là xe con nhưng box 3D kéo dài gấp đôi trùm ra khoảng trống phía trước/sau.",
    rejectCond: "Đối tượng thật là xe tải dài / xe buýt nên l=9.50 m là đúng.",
    uncertainCond: "Không nhìn rõ toàn bộ chiều dài xe do bị che khuất.",
    schematicType: "oversize",
    assignmentId: "task_oversize",
  },
  {
    id: "no_support",
    name: "7. Ghost cuboid (box ma)",
    location: "Seq04 · track 90 · frame 4–11",
    seq: "sequence_04",
    cam: "cam01",
    track_id: "90",
    frame_before: 3,
    frame_err: 6,
    cause: "LBL / MDL",
    cues: "0 điểm LiDAR trong 8 frame liên tiếp. Lưu ý: KHÔNG xác nhận chỉ vì thiếu điểm LiDAR — phải kiểm tra occlusion, khoảng cách và bằng chứng camera.",
    confirmCond: "Cả camera (tại vùng chiếu) lẫn LiDAR đều không có vật thể thật và không bị xe/vật khác che khuất.",
    rejectCond: "Trên ảnh camera thấy có xe thật (bị che khuất một phần hoặc ở xa khiến tia LiDAR thưa).",
    uncertainCond: "Vùng chiếu nằm ngoài góc nhìn camera hoặc ánh sáng/mưa mờ không kết luận được.",
    schematicType: "ghost",
    assignmentId: "task_ghost",
  },
];

function SchematicDiagram({ type, phase }: { type: FaultGuide["schematicType"]; phase: "before" | "error" }) {
  const isErr = phase === "error";
  return (
    <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-100 rounded border border-slate-200">
      <rect x="85" y="45" width="90" height="42" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
      <text x="130" y="70" textAnchor="middle" fontSize="10" fill="#1e293b" fontWeight="bold">
        {type === "ghost" && isErr ? "Không có xe thật" : "Thân xe thật"}
      </text>
      {type === "calib" && (
        <rect
          x={isErr ? 105 : 85}
          y={isErr ? 40 : 45}
          width="90"
          height="42"
          fill="none"
          stroke={isErr ? "#dc2626" : "#16a34a"}
          strokeWidth="2.2"
          strokeDasharray={isErr ? "4 2" : undefined}
        />
      )}
      {type === "sizedrift" && (
        <rect
          x="85"
          y="45"
          width={isErr ? 128 : 90}
          height="42"
          fill="none"
          stroke={isErr ? "#dc2626" : "#16a34a"}
          strokeWidth="2.2"
        />
      )}
      {type === "sync" && (
        <>
          <rect x="20" y="55" width="44" height="24" fill="#94a3b8" />
          <rect x="20" y="55" width="44" height="24" fill="none" stroke="#16a34a" strokeWidth="2" />
          <text x="42" y="92" textAnchor="middle" fontSize="8" fill="#334155">Xe đỗ khớp</text>
          <rect
            x={isErr ? 108 : 85}
            y="45"
            width="90"
            height="42"
            fill="none"
            stroke={isErr ? "#dc2626" : "#16a34a"}
            strokeWidth="2.2"
          />
        </>
      )}
      {type === "yaw" && (
        <>
          <rect x="85" y="45" width="90" height="42" fill="none" stroke={isErr ? "#dc2626" : "#16a34a"} strokeWidth="2.2" />
          <line
            x1="130"
            y1="66"
            x2={isErr ? 92 : 168}
            y2="66"
            stroke={isErr ? "#dc2626" : "#16a34a"}
            strokeWidth="2.5"
          />
          <circle cx={isErr ? 92 : 168} cy="66" r="3.5" fill={isErr ? "#dc2626" : "#16a34a"} />
        </>
      )}
      {type === "idswap" && (
        <>
          <rect x="85" y="45" width="90" height="42" fill="none" stroke={isErr ? "#dc2626" : "#16a34a"} strokeWidth="2" />
          <text x="130" y="36" textAnchor="middle" fontSize="10" fill={isErr ? "#dc2626" : "#16a34a"} fontWeight="bold">
            {isErr ? "ID: 6 (bị tráo!)" : "ID: 4"}
          </text>
        </>
      )}
      {type === "oversize" && (
        <rect
          x="65"
          y="45"
          width={isErr ? 150 : 90}
          height="42"
          fill="none"
          stroke={isErr ? "#dc2626" : "#16a34a"}
          strokeWidth="2.2"
        />
      )}
      {type === "ghost" && (
        <rect
          x="85"
          y="45"
          width="90"
          height="42"
          fill="none"
          stroke={isErr ? "#dc2626" : "#16a34a"}
          strokeWidth="2.2"
          strokeDasharray="4 2"
        />
      )}
      <text x="10" y="16" fontSize="9" fill={isErr ? "#b91c1c" : "#15803d"} fontWeight="bold">
        {isErr ? "Tại frame lỗi (Sơ đồ minh họa)" : "Trước khi lỗi (Sơ đồ minh họa)"}
      </text>
    </svg>
  );
}

interface Props {
  assignments: AssignmentItem[];
  onOpenTaskInQueue: (task: AssignmentItem) => void;
}

export function GuideScreen({ assignments, onOpenTaskInQueue }: Props) {
  return (
    <div className="space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-900">
          <strong>Lưu ý minh bạch:</strong> Các hình vẽ dưới đây là <strong>sơ đồ minh họa</strong> khái niệm, không phải ảnh dữ liệu thực nghiệm. Để xem ảnh camera thật + cuboid 3D, hãy import <code>day27_practice.zip</code> trực tiếp trong màn hình <strong>Kiểm tra lỗi</strong> (ảnh chỉ đọc tại máy, không gửi lên server).
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {FAULTS.map((f) => {
          const task = assignments.find((a) => a.id === f.assignmentId);
          return (
            <div key={f.id} className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{f.name}</h2>
                    <div className="text-xs font-mono text-slate-600 mt-0.5">{f.location}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-800 text-xs font-bold">
                    Mã gốc: {f.cause}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <SchematicDiagram type={f.schematicType} phase="before" />
                  <SchematicDiagram type={f.schematicType} phase="error" />
                </div>

                <p className="text-sm text-slate-700">
                  <strong>Dấu hiệu nhận biết:</strong> {f.cues}
                </p>

                <div className="grid grid-cols-1 gap-1.5 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                  <div><strong className="text-emerald-700">Confirm:</strong> {f.confirmCond}</div>
                  <div><strong className="text-rose-700">Reject:</strong> {f.rejectCond}</div>
                  <div><strong className="text-amber-700">Uncertain:</strong> {f.uncertainCond}</div>
                </div>
              </div>

              {task && (
                <button
                  onClick={() => onOpenTaskInQueue(task)}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Chuyển đến nhiệm vụ ({f.seq} · f{f.frame_err})
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
