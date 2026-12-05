"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Cog,
  FileSpreadsheet,
  Package,
  PlusCircle,
  Save,
  Trash2,
} from "lucide-react";
import {
  formatCarts,
  getCurrentBangkokHHMM,
  pcsToCarts,
} from "@/lib/calculations";
import {
  MOTOR_CARTS_PER_TRUCK_HINT,
  MOTOR_PCS_PER_CART,
  PARTS,
} from "@/lib/constants";
import type { MotorDailyDataResponse, MotorInboundEntry } from "@/lib/types";

interface MotorSectionProps {
  selectedDate: string;
  onToast: (type: "success" | "error", text: string) => void;
  paused?: boolean;
}

function emptyMotorData(date: string): MotorDailyDataResponse {
  return {
    date,
    plan: { deliveryDate: date, beginStock: 0, updatedAt: null },
    entries: [],
    summary: {
      beginStock: 0,
      beginStockCarts: 0,
      totalIn: 0,
      totalInCarts: 0,
      deliverySummary: 0,
      deliverySummaryCarts: 0,
      endStock: 0,
      endStockCarts: 0,
      entryCount: 0,
      overCartCapacityHint: false,
    },
    historyDates: [],
    serverTime: new Date().toISOString(),
  };
}

export function MotorSection({
  selectedDate,
  onToast,
  paused = false,
}: MotorSectionProps) {
  const [data, setData] = useState<MotorDailyDataResponse>(() =>
    emptyMotorData(selectedDate),
  );
  const [loading, setLoading] = useState(true);
  const [beginInput, setBeginInput] = useState("0");
  const [beginDirty, setBeginDirty] = useState(false);
  const [savingBegin, setSavingBegin] = useState(false);

  const [qtyInput, setQtyInput] = useState("");
  const [arrivalTime, setArrivalTime] = useState(() => getCurrentBangkokHHMM());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyEntryId, setBusyEntryId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const qtyRef = useRef<HTMLInputElement | null>(null);

  const applyData = useCallback(
    (next: MotorDailyDataResponse, forceBegin = false) => {
      setData(next);
      if (forceBegin || !beginDirty) {
        setBeginInput(String(next.plan.beginStock));
        setBeginDirty(false);
      }
    },
    [beginDirty],
  );

  const fetchMotor = useCallback(
    async (
      dateStr: string,
      options: { silent?: boolean; forceBegin?: boolean } = {},
    ) => {
      if (!options.silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/motor/daily?date=${encodeURIComponent(dateStr)}`,
          { cache: "no-store" },
        );
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || "ไม่สามารถโหลดข้อมูล Motor ได้");
        }
        applyData(payload as MotorDailyDataResponse, Boolean(options.forceBegin));
      } catch (err) {
        if (!options.silent) {
          onToast(
            "error",
            err instanceof Error ? err.message : "โหลดข้อมูล Motor ไม่สำเร็จ",
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [applyData, onToast],
  );

  useEffect(() => {
    setBeginDirty(false);
    setConfirmDeleteId(null);
    void fetchMotor(selectedDate, { forceBegin: true });
  }, [selectedDate, fetchMotor]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      if (paused || savingBegin || submitting || busyEntryId !== null) return;
      void fetchMotor(selectedDate, { silent: true, forceBegin: false });
    }, 15000);
    return () => clearInterval(timer);
  }, [selectedDate, fetchMotor, paused, savingBegin, submitting, busyEntryId]);

  const qtyPcs = qtyInput.trim() === "" ? 0 : Number.parseInt(qtyInput, 10);
  const qtyInvalid = Number.isNaN(qtyPcs) || qtyPcs < 0;
  const qtyCarts = qtyInvalid ? 0 : pcsToCarts(qtyPcs);
  const beginPcs =
    beginInput.trim() === "" ? 0 : Number.parseInt(beginInput, 10);
  const beginInvalid = Number.isNaN(beginPcs) || beginPcs < 0;
  const beginCarts = beginInvalid ? 0 : pcsToCarts(beginPcs);

  const nextRoundNumber =
    data.entries.length > 0
      ? Math.max(...data.entries.map((e) => e.roundNumber)) + 1
      : 1;

  const handleSaveBegin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (beginInvalid) {
      onToast("error", "Begin stock ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    setSavingBegin(true);
    try {
      const res = await fetch("/api/motor/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, beginStock: beginPcs }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "บันทึก Begin stock ไม่สำเร็จ");
      applyData(payload as MotorDailyDataResponse, true);
      onToast("success", "บันทึก Begin stock ของ Motor เรียบร้อยแล้ว");
    } catch (err) {
      onToast(
        "error",
        err instanceof Error ? err.message : "บันทึก Begin stock ไม่สำเร็จ",
      );
    } finally {
      setSavingBegin(false);
    }
  };

  const handleAddInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyInvalid) {
      setFormError("กรุณากรอกยอดส่งงานเข้าเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (qtyPcs === 0) {
      setFormError("กรุณากรอกจำนวนชิ้นในรอบนี้ (มากกว่า 0)");
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/motor/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          qtyPcs,
          arrivalTime,
          note,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "บันทึกรอบส่งงานไม่สำเร็จ");
      applyData(result.data as MotorDailyDataResponse, false);
      setQtyInput("");
      setNote("");
      setArrivalTime(getCurrentBangkokHHMM());
      onToast(
        "success",
        `บันทึกรอบที่ ${(result.data as MotorDailyDataResponse).entries.length} เรียบร้อยแล้ว`,
      );
      qtyRef.current?.focus();
    } catch (err) {
      onToast(
        "error",
        err instanceof Error ? err.message : "บันทึกรอบส่งงานไม่สำเร็จ",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEntry = async (entry: MotorInboundEntry) => {
    setBusyEntryId(entry.id);
    try {
      const res = await fetch(`/api/motor/inbound/${entry.id}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "ลบรอบส่งงานไม่สำเร็จ");
      applyData(result as MotorDailyDataResponse, false);
      setConfirmDeleteId(null);
      onToast("success", `ลบรอบที่ ${entry.roundNumber} เรียบร้อยแล้ว`);
    } catch (err) {
      onToast(
        "error",
        err instanceof Error ? err.message : "ลบรอบส่งงานไม่สำเร็จ",
      );
    } finally {
      setBusyEntryId(null);
    }
  };

  const handleExportCsv = () => {
    window.location.href = `/api/motor/export/csv?date=${encodeURIComponent(selectedDate)}`;
  };

  const { summary, entries } = data;

  return (
    <section
      id="motor-new-motech"
      aria-label="Motor New Motech"
      className={`space-y-4 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
    >
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-cyan-50/40 shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-teal-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Cog className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                  {PARTS.MOTOR.label}
                </h2>
                <span className="rounded-md bg-teal-100 border border-teal-200 px-2 py-0.5 font-mono text-xs font-bold text-teal-800">
                  {PARTS.MOTOR.code}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Begin stock / ยอดส่งงานเข้า (รอบละ 1 คันรถ) / สรุปยอดส่งงาน • 1 รถคาท ={" "}
                {MOTOR_PCS_PER_CART} ชิ้น • คำใบ้ความจุ ≈ 8–
                {MOTOR_CARTS_PER_TRUCK_HINT} รถคาท / คัน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>ส่งออก CSV Motor</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-500">Begin stock</p>
              <Package className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
              {summary.beginStock.toLocaleString()}
              <span className="ml-1 text-xs font-semibold text-slate-500">ชิ้น</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              = {formatCarts(summary.beginStockCarts)} รถคาท
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-teal-700">ยอดส่งงานเข้า</p>
              <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 tabular-nums">
                {summary.entryCount} รอบ
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-teal-700">
              {summary.totalIn.toLocaleString()}
              <span className="ml-1 text-xs font-semibold text-teal-500">ชิ้น</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
              = {formatCarts(summary.totalInCarts)} รถคาท
            </p>
          </div>

          <div className="rounded-xl border border-cyan-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-cyan-800">สรุปยอดส่งงาน</p>
              <span className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-[10px] font-bold text-cyan-700">
                = รวม In
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-cyan-800">
              {summary.deliverySummary.toLocaleString()}
              <span className="ml-1 text-xs font-semibold text-cyan-600">ชิ้น</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
              = {formatCarts(summary.deliverySummaryCarts)} รถคาท
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-emerald-800">Ending / คงเหลือ</p>
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Begin + In
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-800">
              {summary.endStock.toLocaleString()}
              <span className="ml-1 text-xs font-semibold text-emerald-600">ชิ้น</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
              = {formatCarts(summary.endStockCarts)} รถคาท
            </p>
          </div>
        </div>

        {summary.overCartCapacityHint && (
          <div className="mx-4 mb-4 sm:mx-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              คำใบ้ความจุ: รวมยอดส่งงานเข้าวันนี้{" "}
              <span className="font-bold tabular-nums">
                {formatCarts(summary.totalInCarts)} รถคาท
              </span>{" "}
              เกินประมาณ {MOTOR_CARTS_PER_TRUCK_HINT} รถคาท / คันรถส่งงาน
              (บันทึกได้ตามปกติ — เป็นเพียงคำเตือน)
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSaveBegin}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Begin stock (แก้ไขได้ตามวันที่)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            กรอกเป็นชิ้น — ระบบแสดงเทียบเท่าเป็นรถคาทอัตโนมัติ
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="block min-w-[10rem] flex-1">
              <span className="text-xs font-semibold text-slate-600">ชิ้น</span>
              <input
                aria-label="Begin stock Motor New Motech ชิ้น"
                type="number"
                min={0}
                max={100000}
                step={1}
                inputMode="numeric"
                value={beginInput}
                onChange={(e) => {
                  setBeginInput(e.target.value);
                  setBeginDirty(true);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-lg font-extrabold tabular-nums text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </label>
            <div className="min-w-[7rem] rounded-xl border border-teal-100 bg-teal-50/70 px-3 py-2">
              <p className="text-[10px] font-semibold text-teal-700">≈ รถคาท</p>
              <p className="text-lg font-extrabold tabular-nums text-teal-800">
                {formatCarts(beginCarts)}
              </p>
            </div>
            <button
              type="submit"
              disabled={savingBegin || !beginDirty}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white hover:bg-teal-500 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {savingBegin ? "กำลังบันทึก…" : "บันทึก"}
            </button>
          </div>
          {beginDirty && (
            <p className="mt-2 text-xs font-semibold text-amber-700">
              มีการแก้ไข Begin stock — กดบันทึกเพื่อยืนยัน
            </p>
          )}
        </form>

        <form
          onSubmit={handleAddInbound}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                เพิ่มรอบส่งงานเข้า (1 คันรถ / รอบ)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                ไม่ใช้ทะเบียนหรือชื่อคนขับ — บันทึกเป็นรอบที่ {nextRoundNumber} + เวลาส่งงาน + จำนวนชิ้น
              </p>
            </div>
            <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-800 tabular-nums">
              รอบที่ {nextRoundNumber}
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">
                จำนวนในรอบนี้ (ชิ้น) *
              </span>
              <input
                ref={qtyRef}
                aria-label="ยอดส่งงานเข้ารอบ Motor ชิ้น"
                type="number"
                min={0}
                max={100000}
                step={1}
                inputMode="numeric"
                value={qtyInput}
                onChange={(e) => {
                  setQtyInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="เช่น 320"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right text-lg font-extrabold tabular-nums text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                ≈ {formatCarts(qtyCarts)} รถคาท
                {qtyCarts > MOTOR_CARTS_PER_TRUCK_HINT
                  ? ` (เกินคำใบ้ ${MOTOR_CARTS_PER_TRUCK_HINT} รถคาท / คัน)`
                  : ""}
              </p>
            </label>

            <label className="block">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Clock className="h-3 w-3" />
                เวลาส่งงาน
              </span>
              <input
                aria-label="เวลาส่งงาน Motor"
                type="time"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-slate-600">
                หมายเหตุ (ไม่บังคับ)
              </span>
              <input
                aria-label="หมายเหตุ Motor"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น รอบเช้า / ส่งล็อตพิเศษ"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </label>
          </div>

          {formError && (
            <p className="mt-3 text-xs font-semibold text-rose-700">{formError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-500 disabled:opacity-50 cursor-pointer sm:w-auto"
          >
            <PlusCircle className="h-4 w-4" />
            {submitting
              ? "กำลังบันทึก…"
              : `บันทึกรอบที่ ${nextRoundNumber}`}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold text-slate-900">
            รายการรอบส่งงานเข้าวันนี้
          </h3>
          <p className="text-xs text-slate-500">
            แต่ละแถว = 1 คันรถ (รอบ) • สรุปยอดส่งงาน = รวมยอดทุกรอบ • Ending = Begin + รวม In
          </p>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                <th className="px-4 py-2.5 text-left">รอบที่</th>
                <th className="px-3 py-2.5 text-left">เวลาส่งงาน</th>
                <th className="px-3 py-2.5 text-right">ชิ้น</th>
                <th className="px-3 py-2.5 text-right">รถคาท</th>
                <th className="px-3 py-2.5 text-left">หมายเหตุ</th>
                <th className="px-4 py-2.5 text-center w-28">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    ยังไม่มีรอบส่งงานเข้าในวันนี้
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-extrabold text-teal-800">
                      รอบที่ {entry.roundNumber}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {entry.arrivalTime || "—"}
                    </td>
                    <td className="px-3 py-3 text-right font-extrabold text-teal-700">
                      {entry.qtyPcs.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatCarts(entry.qtyCarts)}
                    </td>
                    <td className="px-3 py-3 text-slate-600 max-w-[16rem] truncate">
                      {entry.note || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {confirmDeleteId === entry.id ? (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            disabled={busyEntryId === entry.id}
                            onClick={() => void handleDeleteEntry(entry)}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            ยืนยัน
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          ลบ
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {entries.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-teal-50/50 font-bold">
                  <td className="px-4 py-3" colSpan={2}>
                    รวมยอดส่งงานเข้า / สรุปยอดส่งงาน
                  </td>
                  <td className="px-3 py-3 text-right text-teal-800">
                    {summary.totalIn.toLocaleString()}
                  </td>
                  <td className="px-3 py-3 text-right text-teal-700">
                    {formatCarts(summary.totalInCarts)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="md:hidden divide-y divide-slate-100">
          {entries.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              ยังไม่มีรอบส่งงานเข้าในวันนี้
            </p>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900">
                    รอบที่ {entry.roundNumber}
                    {entry.arrivalTime ? (
                      <span className="ml-2 text-xs font-semibold text-slate-500">
                        เวลาส่งงาน {entry.arrivalTime} น.
                      </span>
                    ) : null}
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-teal-700">
                    {entry.qtyPcs.toLocaleString()} ชิ้น
                  </span>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  ≈ {formatCarts(entry.qtyCarts)} รถคาท
                </p>
                {entry.note ? (
                  <p className="text-xs text-slate-500">{entry.note}</p>
                ) : null}
                <div className="pt-1">
                  {confirmDeleteId === entry.id ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyEntryId === entry.id}
                        onClick={() => void handleDeleteEntry(entry)}
                        className="flex-1 rounded-lg bg-rose-600 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        ยืนยันลบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="flex-1 rounded-lg border border-slate-300 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      ลบ
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          {entries.length > 0 && (
            <div className="bg-teal-50/60 px-4 py-3 text-sm font-bold text-teal-900 tabular-nums">
              รวม In / สรุปยอดส่งงาน: {summary.totalIn.toLocaleString()} ชิ้น (
              {formatCarts(summary.totalInCarts)} รถคาท) • {summary.entryCount}{" "}
              รอบ
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
