import { useState } from "react";
import { CheckCircle2, Clock, Download, Eye } from "lucide-react";
import { buildAuditLogCsv, buildFlagsCsvForSeq, downloadText } from "../lib/csvExport";
import type { AuditReview, FlagItem } from "../types";

interface Deliverable {
  id: string;
  name: string;
  path: string;
  exists: boolean;
  ready: boolean;
}

interface Props {
  deliverables: Deliverable[];
  docs: Record<string, string>;
  thresholdsRaw: string;
  qc6: Array<Record<string, string>>;
  flags: FlagItem[];
  reviews: AuditReview[];
}

export function SubmissionScreen({ deliverables, docs, thresholdsRaw, qc6, flags, reviews }: Props) {
  const [previewTitle, setPreviewTitle] = useState<string>("ket-qua/thresholds.yaml");
  const [previewContent, setPreviewContent] = useState<string>(thresholdsRaw);

  const openPreview = (title: string, content: string) => {
    setPreviewTitle(title);
    setPreviewContent(content);
  };

  const qc6CsvText =
    qc6.length > 0
      ? [Object.keys(qc6[0]).join(","), ...qc6.map((r) => Object.values(r).join(","))].join("\n")
      : "";

  const liveAuditCsv = buildAuditLogCsv(reviews);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hồ sơ nộp bài & Xuất CSV chuẩn labkit</h1>
          <p className="text-sm text-slate-600 mt-1">
            Xuất trực tiếp <code>audit_log.csv</code> và <code>flags_01..04.csv</code> từ kết quả đã đồng bộ trên D1 để commit lên GitHub.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadText("audit_log.csv", liveAuditCsv)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Tải audit_log.csv ({reviews.length} dòng)
          </button>
          {["01", "02", "03", "04"].map((s) => (
            <button
              key={s}
              onClick={() => downloadText(`flags_${s}.csv`, buildFlagsCsvForSeq(flags, reviews, `sequence_${s}`))}
              className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              flags_{s}.csv
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-100">
              <tr>
                <th className="p-3 font-semibold">Deliverable</th>
                <th className="p-3 font-semibold">Trạng thái</th>
                <th className="p-3 font-semibold">Xem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {deliverables.map((d) => {
                const isReady = d.id === "audit_log" ? reviews.length > 0 || d.ready : d.ready;
                return (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{d.name}</div>
                      <div className="text-xs font-mono text-slate-500">{d.path}</div>
                    </td>
                    <td className="p-3">
                      {isReady ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" /> Hoàn thiện
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                          <Clock className="w-4 h-4" /> Chờ hoàn thiện
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {(d.id === "thresholds" ||
                        d.id === "qc6" ||
                        d.id === "decision" ||
                        d.id === "branch_c" ||
                        d.id === "cvat_bonus" ||
                        d.id === "group_report" ||
                        d.id === "audit_log") && (
                        <button
                          onClick={() => {
                            if (d.id === "thresholds") openPreview(d.name, thresholdsRaw);
                            else if (d.id === "qc6") openPreview(d.name, qc6CsvText);
                            else if (d.id === "decision") openPreview(d.name, docs.decision || "");
                            else if (d.id === "branch_c") openPreview(d.name, docs.check_report || "");
                            else if (d.id === "cvat_bonus") openPreview(d.name, docs.cvat_features || "");
                            else if (d.id === "group_report") openPreview(d.name, docs.group_report || "");
                            else if (d.id === "audit_log") openPreview("audit_log.csv (Live D1)", liveAuditCsv);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-slate-300 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Xem
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Xem trước: {previewTitle}</h2>
            <button
              onClick={() => downloadText(previewTitle.split("/").pop() || "deliverable.txt", previewContent, "text/plain;charset=utf-8")}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Tải xuống
            </button>
          </div>
          <pre className="bg-slate-50 border border-slate-200 rounded p-3 text-xs overflow-auto max-h-[520px] whitespace-pre-wrap font-mono text-slate-800">
            {previewContent}
          </pre>
        </div>
      </div>
    </div>
  );
}
