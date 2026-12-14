/**
 * Exact TypeScript port of scripts/day27_geometry.py for client-side 3D cuboid projection
 * matching CVAT >= v2.84.0 camera-projection.ts.
 */
export interface Box3D {
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
  yaw: number;
  track_id?: string | number;
}

export function cuboidCorners(box: Box3D): number[][] {
  const c = Math.cos(box.yaw);
  const s = Math.sin(box.yaw);
  const hx = box.l / 2;
  const hy = box.w / 2;
  const hz = box.h / 2;
  const corners: number[][] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * hx;
        const ly = sy * hy;
        const lz = sz * hz;
        corners.push([
          lx * c - ly * s + box.x,
          lx * s + ly * c + box.y,
          lz + box.z,
        ]);
      }
    }
  }
  return corners;
}

/** Invert a 4x4 row-major matrix and return top 3 rows (3x4 extrinsic). */
export function veloToCam(m: number[][]): number[][] {
  // m is rigid body [R t; 0 1], so inverse is [R^T, -R^T t]
  const rt = [
    [m[0][0], m[1][0], m[2][0]],
    [m[0][1], m[1][1], m[2][1]],
    [m[0][2], m[1][2], m[2][2]],
  ];
  const tx = m[0][3];
  const ty = m[1][3];
  const tz = m[2][3];
  return [
    [rt[0][0], rt[0][1], rt[0][2], -(rt[0][0] * tx + rt[0][1] * ty + rt[0][2] * tz)],
    [rt[1][0], rt[1][1], rt[1][2], -(rt[1][0] * tx + rt[1][1] * ty + rt[1][2] * tz)],
    [rt[2][0], rt[2][1], rt[2][2], -(rt[2][0] * tx + rt[2][1] * ty + rt[2][2] * tz)],
  ];
}

export function projectCorners(
  box: Box3D,
  intrinsic: number[][],
  extrinsic: number[][],
  imageSize: [number, number]
): { pixels: Array<[number, number]>; bbox: [number, number, number, number] } | null {
  const corners = cuboidCorners(box);
  const pixels: Array<[number, number]> = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of corners) {
    const cx = extrinsic[0][0] * p[0] + extrinsic[0][1] * p[1] + extrinsic[0][2] * p[2] + extrinsic[0][3];
    const cy = extrinsic[1][0] * p[0] + extrinsic[1][1] * p[1] + extrinsic[1][2] * p[2] + extrinsic[1][3];
    const cz = extrinsic[2][0] * p[0] + extrinsic[2][1] * p[1] + extrinsic[2][2] * p[2] + extrinsic[2][3];
    if (cz <= 0.1) return null;
    const u = (intrinsic[0][0] * cx + intrinsic[0][1] * cy + intrinsic[0][2] * cz) / cz;
    const v = (intrinsic[1][0] * cx + intrinsic[1][1] * cy + intrinsic[1][2] * cz) / cz;
    pixels.push([u, v]);
    minX = Math.min(minX, u);
    minY = Math.min(minY, v);
    maxX = Math.max(maxX, u);
    maxY = Math.max(maxY, v);
  }

  if (maxX < 0 || maxY < 0 || minX > imageSize[0] || minY > imageSize[1]) return null;
  return { pixels, bbox: [minX, minY, maxX, maxY] };
}

// 12 edges of a cuboid indexed by [-1,1]^3 order:
// 0:(-,-,-) 1:(-,-,+) 2:(-,+,-) 3:(-,+,+) 4:(+,-,-) 5:(+,-,+) 6:(+,+,-) 7:(+,+,+)
export const CUBOID_EDGES: Array<[number, number]> = [
  [0, 1], [2, 3], [4, 5], [6, 7], // vertical pillars
  [0, 2], [2, 6], [6, 4], [4, 0], // bottom face
  [1, 3], [3, 7], [7, 5], [5, 1], // top face
];
