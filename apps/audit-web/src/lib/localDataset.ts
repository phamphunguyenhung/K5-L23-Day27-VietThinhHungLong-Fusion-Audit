import JSZip from "jszip";
import type { Box3D } from "./geometry";

export interface LocalSequenceData {
  labelsByFrame: Record<number, { timestamp: number; objects: Box3D[] }>;
  calib: {
    image_size: [number, number];
    intrinsic: Record<string, number[][]>;
    cam_to_velo_by_frame: Record<string, number[][][]>;
  };
  detsByFrame: Record<number, Record<string, number[][]>>;
  imageLoaders: Record<string, () => Promise<string>>; // key: "cam01:0" -> ObjectURL
}

export type LocalDatasetMap = Record<string, LocalSequenceData>;

export async function parseLocalZip(file: File): Promise<LocalDatasetMap> {
  const zip = await JSZip.loadAsync(file);
  const seqSet = new Set<string>();
  zip.forEach((relPath) => {
    const m = relPath.match(/(sequence_0\d)\//);
    if (m) seqSet.add(m[1]);
  });

  const out: LocalDatasetMap = {};
  for (const seq of Array.from(seqSet).sort()) {
    const prefix = findSeqPrefix(Object.keys(zip.files), seq);
    const labelsText = await zip.file(`${prefix}labels.json`)?.async("text");
    const calibText = await zip.file(`${prefix}calib_log.json`)?.async("text");
    const detsText = await zip.file(`${prefix}detections_2d.json`)?.async("text");
    if (!labelsText || !calibText || !detsText) continue;

    const labelsJson = JSON.parse(labelsText);
    const calib = JSON.parse(calibText);
    const detsJson = JSON.parse(detsText);

    const labelsByFrame: LocalSequenceData["labelsByFrame"] = {};
    for (const f of labelsJson.frames || []) {
      labelsByFrame[f.frame] = { timestamp: f.timestamp, objects: f.objects || [] };
    }
    const detsByFrame: LocalSequenceData["detsByFrame"] = {};
    for (const f of detsJson.frames || []) {
      detsByFrame[f.frame] = f.cameras || {};
    }

    const imageLoaders: Record<string, () => Promise<string>> = {};
    const urlCache: Record<string, string> = {};
    zip.forEach((relPath, entry) => {
      if (!relPath.startsWith(`${prefix}cameras/`)) return;
      const m = relPath.match(/cameras\/(cam\d+)\/(\d+)\.jpg$/i);
      if (!m) return;
      const key = `${m[1]}:${parseInt(m[2], 10)}`;
      imageLoaders[key] = async () => {
        if (urlCache[key]) return urlCache[key];
        const blob = await entry.async("blob");
        urlCache[key] = URL.createObjectURL(blob);
        return urlCache[key];
      };
    });

    out[seq] = { labelsByFrame, calib, detsByFrame, imageLoaders };
  }
  return out;
}

function findSeqPrefix(paths: string[], seq: string): string {
  for (const p of paths) {
    const idx = p.indexOf(`${seq}/`);
    if (idx >= 0) return p.slice(0, idx + seq.length + 1);
  }
  return `${seq}/`;
}
