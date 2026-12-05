"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import {
  buildLineSummaryFilename,
  formatSignedGap,
  formatThaiDate,
} from "@/lib/calculations";
import { APP_TITLE } from "@/lib/constants";
import { renderLineSummaryCanvas } from "@/lib/lineCardCanvas";
import type { DailyDataResponse, DeliveryLane } from "@/lib/types";

interface LineSummaryModalProps {
  open: boolean;
  data: DailyDataResponse;
  lane: DeliveryLane;
  onClose: () => void;
}

export function LineSummaryModal({
  open,
  data,
  lane,
  onClose,
}: LineSummaryModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const render = async () => {
      if (!canvasRef.current || !active) return;
      await renderLineSummaryCanvas(canvasRef.current, data, lane);
    };
    void render();
    return () => {
      active = false;
    };
  }, [open, data, lane]);

  useEffect(() => {
    if (!open) {
      setFeedback(null);
      setCopied(false);
    }
  }, [open]);

  if (!open) return null;

  const getCanvasBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob), "image/png", 1);
    });

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = buildLineSummaryFilename(data.date);
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setFeedback("ดาวน์โหลดรูปภาพ PNG เรียบร้อยแล้ว พร้อมส่งต่อใน LINE");
  };

  const handleCopy = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const blob = await getCanvasBlob();
      if (!blob) throw new Error("no_blob");
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof ClipboardItem !== "undefined"
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        setCopied(true);
        setFeedback("คัดลอกรูปภาพแล้ว สามารถกดวาง (Ctrl+V / Paste) ใน LINE ได้ทันที");
        setTimeout(() => setCopied(false), 2500);
      } else {
        setFeedback("เบราว์เซอร์นี้ไม่รองรับการคัดลอกรูปภาพโดยตรง กรุณาใช้ปุ่มดาวน์โหลด PNG");
      }
    } catch {
      setFeedback("ไม่สามารถคัดลอกรูปเข้าคลิปบอร์ดได้ กรุณาใช้ปุ่มดาวน์โหลด PNG แทน");
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const blob = await getCanvasBlob();
      if (!blob) throw new Error("no_blob");
      const file = new File([blob], buildLineSummaryFilename(data.date), {
        type: "image/png",
      });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `${APP_TITLE} ${formatThaiDate(data.date, "short")}`,
          text: `${APP_TITLE} ประจำวันที่ ${formatThaiDate(data.date, "short")} | Plan ${data.summary.totalPlan} | Stock LG ${data.summary.totalStockLg} | NG -${data.summary.totalNg} | ${lane === "motor" ? "ต้องส่งเพิ่ม" : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"} ${data.summary.totalNetToDeliver} | ส่งแล้ว ${data.summary.totalDelivered} | Gap ${formatSignedGap(data.summary.totalGap)}`,
          files: [file],
        });
        setFeedback("เปิดหน้าต่างแชร์เรียบร้อยแล้ว");
      } else {
        await handleDownload();
        setFeedback(
          "อุปกรณ์นี้ไม่รองรับ Web Share โดยตรง ระบบดาวน์โหลดไฟล์ PNG ให้แล้ว สามารถแนบส่งใน LINE ได้ทันที",
        );
      }
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") {
        await handleDownload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="ภาพสรุปสถานะสำหรับส่ง LINE"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              รูปภาพสรุปสถานะส่ง LINE (ความละเอียดสูง 2x)
            </h2>
            <p className="text-xs text-slate-500">
              {formatThaiDate(data.date, "long")} ({data.date})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 flex justify-center">
          <div className="max-w-full overflow-x-auto rounded-xl shadow-md">
            <canvas
              ref={canvasRef}
              id="line-summary-canvas"
              className="block max-w-full h-auto rounded-xl"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white px-5 py-3.5 space-y-2.5">
          {feedback && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
              {feedback}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? "คัดลอกแล้ว" : "คัดลอกรูปภาพ"}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleShare}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>แชร์ไป LINE</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>ดาวน์โหลด PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
