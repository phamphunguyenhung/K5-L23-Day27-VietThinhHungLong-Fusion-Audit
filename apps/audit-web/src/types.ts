export type ScreenId = "overview" | "tasks" | "queue" | "analytics" | "guide" | "submission";
export type Verdict = "Confirm" | "Reject" | "Uncertain";

export interface Member {
  stt: number;
  name: string;
  mssv: string;
  alias: string;
  role: string;
}

export interface FlagItem {
  flag_id: string;
  seq: string;
  kind: string;
  cam: string;
  track_id: string;
  frame_from: string;
  frame_to: string;
  rule: string;
  value: string;
  checked: string;
  correct: string;
}

export interface AssignmentItem {
  id: string;
  member_alias: string;
  member_name: string;
  cross_alias: string;
  fault_type: string;
  rule: string;
  seq: string;
  cam: string;
  track_id: string;
  frame_from: number;
  frame_to: number;
  rec_frames: number[];
  expected_views: number;
  cause: string;
  deliverable: string;
}

export interface AuditReview {
  id?: number;
  idempotency_key: string;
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
  review_status: string;
  created_at: string;
  updated_at: string;
}

export interface BudgetStats {
  totalUsed: number;
  totalCap: number;
  devCap: number;
  perSeq: Record<string, number>;
  perTrack: Record<string, number>;
}

export interface TrackFrameTelemetry {
  frame: number;
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
  yaw_deg: number;
  lidar_pts: number | null;
  cam_residuals: Record<string, number>;
}

export interface TrackTelemetry {
  track_id: string;
  speed_ms: number;
  moving: boolean;
  frames: TrackFrameTelemetry[];
}

export interface SequenceTelemetry {
  image_size: [number, number];
  frames: number[];
  cameras: string[];
  cam_series: Record<string, Array<{ frame: number; median_px: number }>>;
  tracks: Record<string, TrackTelemetry>;
}
