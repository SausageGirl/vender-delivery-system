"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Truck as TruckIcon,
} from "lucide-react";
import {
  formatBangkokTime,
  formatThaiDate,
  getTodayBangkokIso,
  nextTripStatus,
  shiftIsoDate,
} from "@/lib/calculations";
import { PARTS, STATUS_META, TRUCK_CAPACITY } from "@/lib/constants";
import type {
  DailyDataResponse,
  DeliveryStatus,
  DeliveryTrip,
} from "@/lib/types";
import { EditTripModal } from "./EditTripModal";
import { LineSummaryModal } from "./LineSummaryModal";
import { PrintReport } from "./PrintReport";
import { StatusBadge } from "./StatusBadge";
import { TripFormCard } from "./TripFormCard";

interface DeliveryTrackerAppProps {
  initialData: DailyDataResponse;
}

type TruckFilter = "all" | DeliveryStatus;

export function DeliveryTrackerApp({ initialData }: DeliveryTrackerAppProps) {
  const [data, setData] = useState<DailyDataResponse>(initialData);
  const [selectedDate, setSelectedDate] = useState<string>(initialData.date);
  const [tdPlanInput, setTdPlanInput] = useState<string>(
    String(initialData.plan.tdPlan),
  );
  const [tbPlanInput, setTbPlanInput] = useState<string>(
    String(initialData.plan.tbPlan),
  );
  const [planDirty, setPlanDirty] = useState<boolean>(false);

  const [selectedTruckId, setSelectedTruckId] = useState<number>(
    initialData.trucks[0]?.id ?? 1,
  );
  const [focusSignal, setFocusSignal] = useState<number>(0);

  const [loadingDate, setLoadingDate] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [savingPlan, setSavingPlan] = useState<boolean>(false);
  const [submittingTrip, setSubmittingTrip] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [busyTripId, setBusyTripId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [editingTrip, setEditingTrip] = useState<DeliveryTrip | null>(null);
  const [lineModalOpen, setLineModalOpen] = useState<boolean>(false);
  const [truckFilter, setTruckFilter] = useState<TruckFilter>("all");

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const applyServerData = useCallback(
    (next: DailyDataResponse, forceSyncPlanInputs = false) => {
      setData(next);
      if (forceSyncPlanInputs || !planDirty) {
        setTdPlanInput(String(next.plan.tdPlan));
        setTbPlanInput(String(next.plan.tbPlan));
        setPlanDirty(false);
      }
    },
    [planDirty],
  );

  const fetchDate = useCallback(
    async (
      dateStr: string,
      options: { silent?: boolean; forceSyncPlan?: boolean } = {},
    ) => {
      if (options.silent) setSyncing(true);
      else setLoadingDate(true);
      try {
        const res = await fetch(
          `/api/daily?date=${encodeURIComponent(dateStr)}`,
          { cache: "no-store" },
        );
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || "ไม่สามารถโหลดข้อมูลได้");
        }
        applyServerData(
          payload as DailyDataResponse,
          Boolean(options.forceSyncPlan),
        );
      } catch (err) {
        if (!options.silent) {
          showToast(
            "error",
            err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล",
          );
        }
      } finally {
        setLoadingDate(false);
        setSyncing(false);
      }
    },
    [applyServerData, showToast],
  );

  const handleDateChange = (nextDate: string) => {
    if (!nextDate || nextDate === selectedDate) return;
    setSelectedDate(nextDate);
    setPlanDirty(false);
    setConfirmDeleteId(null);
    void fetchDate(nextDate, { forceSyncPlan: true });
  };

  // Lightweight multi-user auto-sync every 15 seconds while tab is visible
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      if (savingPlan || submittingTrip || savingEdit) return;
      void fetchDate(selectedDate, { silent: true, forceSyncPlan: false });
    }, 15000);
    return () => clearInterval(timer);
  }, [selectedDate, fetchDate, savingPlan, submittingTrip, savingEdit]);

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const tdPlan = tdPlanInput.trim() === "" ? 0 : Number.parseInt(tdPlanInput, 10);
    const tbPlan = tbPlanInput.trim() === "" ? 0 : Number.parseInt(tbPlanInput, 10);
    if (
      Number.isNaN(tdPlan) ||
      Number.isNaN(tbPlan) ||
      tdPlan < 0 ||
      tbPlan < 0
    ) {
      showToast("error", "กรุณากรอกแผน TD และ TB เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }

    setSavingPlan(true);
    try {
      const res = await fetch("/api/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, tdPlan, tbPlan }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "บันทึกแผนไม่สำเร็จ");
      applyServerData(payload as DailyDataResponse, true);
      showToast("success", "บันทึกแผนการผลิตประจำวันเรียบร้อยแล้ว");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "บันทึกแผนไม่สำเร็จ",
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleAddTrip = async (payload: {
    truckId: number;
    tdQty: number;
    tbQty: number;
    status: DeliveryStatus;
    note: string;
  }): Promise<boolean> => {
    setSubmittingTrip(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, ...payload }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "บันทึกเที่ยวส่งไม่สำเร็จ");
      applyServerData(result.data as DailyDataResponse, false);
      showToast(
        "success",
        `บันทึกเที่ยวที่ ${(result.data as DailyDataResponse).trips.length} เรียบร้อยแล้ว`,
      );
      return true;
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "บันทึกเที่ยวส่งไม่สำเร็จ",
      );
      return false;
    } finally {
      setSubmittingTrip(false);
    }
  };

  const handleQuickCycleTripStatus = async (trip: DeliveryTrip) => {
    const nextStatus = nextTripStatus(trip.status);
    setBusyTripId(trip.id);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "อัปเดตสถานะไม่สำเร็จ");
      applyServerData(result as DailyDataResponse, false);
      showToast(
        "success",
        `เปลี่ยนสถานะเที่ยวที่ ${trip.tripNumber} เป็น "${STATUS_META[nextStatus].label}"`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "อัปเดตสถานะไม่สำเร็จ",
      );
    } finally {
      setBusyTripId(null);
    }
  };

  const handleSaveEditTrip = async (
    tripId: number,
    payload: {
      truckId: number;
      tdQty: number;
      tbQty: number;
      status: DeliveryStatus;
      note: string;
    },
  ) => {
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "แก้ไขข้อมูลไม่สำเร็จ");
      applyServerData(result as DailyDataResponse, false);
      setEditingTrip(null);
      showToast("success", "บันทึกการแก้ไขเที่ยวรถเรียบร้อยแล้ว");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "แก้ไขข้อมูลไม่สำเร็จ",
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTrip = async (trip: DeliveryTrip) => {
    setBusyTripId(trip.id);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, { method: "DELETE" });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "ลบรายการไม่สำเร็จ");
      applyServerData(result as DailyDataResponse, false);
      setConfirmDeleteId(null);
      showToast("success", `ลบเที่ยวที่ ${trip.tripNumber} เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ",
      );
    } finally {
      setBusyTripId(null);
    }
  };

  const handleExportCsv = () => {
    window.location.href = `/api/export/csv?date=${encodeURIComponent(selectedDate)}`;
  };

  const handlePrint = () => {
    window.print();
  };

  const handlePickTruckForNewTrip = (truckId: number) => {
    setSelectedTruckId(truckId);
    setFocusSignal((s) => s + 1);
    const el = document.getElementById("trip-entry-card");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const todayIso = getTodayBangkokIso();
  const isToday = selectedDate === todayIso;
  const { summary, trips, trucks } = data;

  const filteredTrucks = useMemo(() => {
    if (truckFilter === "all") return summary.truckSummaries;
    return summary.truckSummaries.filter((t) => t.status === truckFilter);
  }, [summary.truckSummaries, truckFilter]);

  const nextTripNumber =
    trips.length > 0 ? Math.max(...trips.map((t) => t.tripNumber)) + 1 : 1;

  const formatGapDisplay = (gap: number) => {
    if (gap < 0) return `+${Math.abs(gap).toLocaleString()} (เกินแผน)`;
    return gap.toLocaleString();
  };

  return (
    <>
      <div className="no-print min-h-screen pb-12">
        {/* Top Industrial Header */}
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 py-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                        ระบบติดตามยอดส่งถัง
                      </h1>
                      <StatusBadge status={summary.overallStatus} size="sm" />
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                      Delivery Tub / Drum Tracking System • ความจุ 72 ชิ้น/เที่ยว
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void fetchDate(selectedDate, {
                      silent: true,
                      forceSyncPlan: false,
                    })
                  }
                  disabled={syncing || loadingDate}
                  title="รีเฟรชข้อมูลล่าสุดจากฐานข้อมูลกลาง"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                  />
                  <span className="hidden sm:inline tabular-nums">
                    อัปเดต {formatBangkokTime(data.serverTime)}
                  </span>
                  <span className="sm:hidden">รีเฟรช</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLineModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 shadow-xs cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>รูปสรุป LINE</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                  <span>ส่งออก CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-sky-400" />
                  <span>พิมพ์รายงาน</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Toast Banner */}
        {toast && (
          <div className="fixed bottom-4 right-4 z-50 max-w-md animate-in fade-in">
            <div
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
                toast.type === "success"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-rose-300 bg-rose-50 text-rose-900"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-4 sm:pt-6 space-y-5">
          {/* Date Selector Bar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDateChange(shiftIsoDate(selectedDate, -1))}
                  aria-label="วันก่อนหน้า"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-blue-600" />
                  <input
                    type="date"
                    aria-label="เลือกวันที่ส่งงาน"
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="h-9 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleDateChange(shiftIsoDate(selectedDate, 1))}
                  aria-label="วันถัดไป"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                {!isToday && (
                  <button
                    type="button"
                    onClick={() => handleDateChange(todayIso)}
                    className="h-9 rounded-xl bg-blue-50 border border-blue-200 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    กลับไปวันนี้
                  </button>
                )}

                <div className="ml-1">
                  <p className="text-sm sm:text-base font-extrabold text-slate-900">
                    {formatThaiDate(selectedDate, "long")}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isToday
                      ? "ข้อมูลประจำวันนี้ (อัปเดตอัตโนมัติทุก 15 วินาที)"
                      : "โหมดดู/แก้ไขข้อมูลย้อนหลัง (บันทึกแยกตามวันที่)"}
                  </p>
                </div>
              </div>

              {data.historyDates.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                    วันที่มีข้อมูล:
                  </span>
                  {data.historyDates.slice(0, 6).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDateChange(d)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        d === selectedDate
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {formatThaiDate(d, "short")}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Daily Summary Dashboard KPIs */}
          <section
            aria-label="สรุปยอดประจำวัน"
            className={`grid grid-cols-2 gap-3 lg:grid-cols-4 transition-opacity ${loadingDate ? "opacity-60" : "opacity-100"}`}
          >
            {/* Total Plan */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500">
                  Total Plan (แผนรวม)
                </p>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  TD + TB
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900">
                {summary.totalPlan.toLocaleString()}
                <span className="ml-1.5 text-xs font-semibold text-slate-500">
                  ชิ้น
                </span>
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                TD {summary.tdPlan.toLocaleString()} • TB{" "}
                {summary.tbPlan.toLocaleString()}
              </p>
            </div>

            {/* Total Delivery */}
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-blue-700">
                  Total Delivery (ส่งจริงรวม)
                </p>
                <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 tabular-nums">
                  {summary.totalProgressPct}%
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-blue-700">
                {summary.totalDelivered.toLocaleString()}
                <span className="ml-1.5 text-xs font-semibold text-blue-500">
                  ชิ้น
                </span>
              </p>
              <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                TD {summary.tdDelivered.toLocaleString()} • TB{" "}
                {summary.tbDelivered.toLocaleString()}
              </p>
            </div>

            {/* Remaining Gap */}
            <div
              className={`rounded-2xl border p-4 shadow-xs ${
                summary.totalGap <= 0 && summary.totalPlan > 0
                  ? "border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white"
                  : "border-amber-200 bg-gradient-to-br from-amber-50/70 to-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-600">
                  Remaining Gap (คงเหลือ)
                </p>
                <StatusBadge status={summary.overallStatus} size="sm" />
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                  summary.totalGap <= 0 && summary.totalPlan > 0
                    ? "text-emerald-700"
                    : "text-amber-700"
                }`}
              >
                {summary.totalGap < 0
                  ? `+${Math.abs(summary.totalGap).toLocaleString()}`
                  : summary.totalGap.toLocaleString()}
                <span className="ml-1.5 text-xs font-semibold text-slate-500">
                  {summary.totalGap < 0 ? "เกินแผน" : "ชิ้น"}
                </span>
              </p>
              <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                TD Gap {formatGapDisplay(summary.tdGap)} • TB Gap{" "}
                {formatGapDisplay(summary.tbGap)}
              </p>
            </div>

            {/* Trips & Fleet Status */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500">
                  เที่ยวส่ง / สถานะรถ {summary.truckStatusCounts.total} คัน
                </p>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 tabular-nums">
                  {summary.totalTrips} เที่ยว
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 py-1.5">
                  <div className="text-lg font-extrabold text-emerald-700 leading-tight">
                    {summary.truckStatusCounts.completed}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-800">
                    ส่งจบ
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 py-1.5">
                  <div className="text-lg font-extrabold text-amber-700 leading-tight">
                    {summary.truckStatusCounts.in_progress}
                  </div>
                  <div className="text-[10px] font-bold text-amber-800">
                    ส่งอยู่
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50 border border-rose-200 py-1.5">
                  <div className="text-lg font-extrabold text-rose-700 leading-tight">
                    {summary.truckStatusCounts.waiting}
                  </div>
                  <div className="text-[10px] font-bold text-rose-800">
                    รอส่ง
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Daily Plan Editor & Per-Part Gap Breakdown */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  แผนการผลิตประจำวัน (Total Plan) และการคำนวณ Gap อัตโนมัติ
                </h2>
                <p className="text-xs text-slate-500">
                  แก้ไขยอดแผน TD / TB ได้ตลอดเวลา ระบบคำนวณ Gap และสถานะสีให้อัตโนมัติทันที
                </p>
              </div>
              {planDirty && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  มีการแก้ไขแผน — กดปุ่มบันทึกเพื่อยืนยัน
                </span>
              )}
            </div>

            <form onSubmit={handleSavePlan} className="p-4 sm:p-5">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                      <th className="pb-2.5 text-left">รุ่นชิ้นงาน / Part No.</th>
                      <th className="pb-2.5 text-right w-40">
                        Total Plan (ชิ้น)
                      </th>
                      <th className="pb-2.5 text-right">ยอดส่งจริง (ชิ้น)</th>
                      <th className="pb-2.5 text-right">Gap คงเหลือ (ชิ้น)</th>
                      <th className="pb-2.5 text-left pl-6 w-44">ความคืบหน้า</th>
                      <th className="pb-2.5 text-center w-28">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {/* TD Row */}
                    <tr>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-10 items-center justify-center rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-extrabold text-indigo-700">
                            {PARTS.TD.label}
                          </span>
                          <div>
                            <div className="font-mono text-sm font-bold text-slate-900">
                              {PARTS.TD.code}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              ชิ้นงาน TD
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="td-plan-input"
                          aria-label="แผน TD AJQ75298110"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tdPlanInput}
                          onChange={(e) => {
                            setTdPlanInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-base font-bold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.tdDelivered.toLocaleString()}
                      </td>
                      <td
                        className={`py-3 text-right text-base font-extrabold ${
                          summary.tdGap <= 0 && summary.tdPlan > 0
                            ? "text-emerald-700"
                            : summary.tdGap > 0
                              ? "text-amber-700"
                              : "text-slate-700"
                        }`}
                      >
                        {formatGapDisplay(summary.tdGap)}
                      </td>
                      <td className="py-3 pl-6">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full transition-all ${
                                summary.tdStatus === "completed"
                                  ? "bg-emerald-500"
                                  : summary.tdStatus === "in_progress"
                                    ? "bg-amber-500"
                                    : "bg-rose-400"
                              }`}
                              style={{
                                width: `${Math.min(100, summary.tdProgressPct)}%`,
                              }}
                            />
                          </div>
                          <span className="w-12 text-right text-xs font-bold text-slate-600">
                            {summary.tdProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        <StatusBadge status={summary.tdStatus} />
                      </td>
                    </tr>

                    {/* TB Row */}
                    <tr>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-10 items-center justify-center rounded-lg bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-cyan-700">
                            {PARTS.TB.label}
                          </span>
                          <div>
                            <div className="font-mono text-sm font-bold text-slate-900">
                              {PARTS.TB.code}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              ชิ้นงาน TB
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="tb-plan-input"
                          aria-label="แผน TB AJQ75298114"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tbPlanInput}
                          onChange={(e) => {
                            setTbPlanInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-base font-bold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.tbDelivered.toLocaleString()}
                      </td>
                      <td
                        className={`py-3 text-right text-base font-extrabold ${
                          summary.tbGap <= 0 && summary.tbPlan > 0
                            ? "text-emerald-700"
                            : summary.tbGap > 0
                              ? "text-amber-700"
                              : "text-slate-700"
                        }`}
                      >
                        {formatGapDisplay(summary.tbGap)}
                      </td>
                      <td className="py-3 pl-6">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full transition-all ${
                                summary.tbStatus === "completed"
                                  ? "bg-emerald-500"
                                  : summary.tbStatus === "in_progress"
                                    ? "bg-amber-500"
                                    : "bg-rose-400"
                              }`}
                              style={{
                                width: `${Math.min(100, summary.tbProgressPct)}%`,
                              }}
                            />
                          </div>
                          <span className="w-12 text-right text-xs font-bold text-slate-600">
                            {summary.tbProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        <StatusBadge status={summary.tbStatus} />
                      </td>
                    </tr>

                    {/* Total Row */}
                    <tr className="bg-slate-50/90 font-bold">
                      <td className="py-3 pr-3 pl-2 rounded-bl-lg">
                        รวมทั้งหมด (TD + TB)
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-slate-900 pr-3">
                        {summary.totalPlan.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.totalDelivered.toLocaleString()}
                      </td>
                      <td
                        className={`py-3 text-right text-base font-extrabold ${
                          summary.totalGap <= 0 && summary.totalPlan > 0
                            ? "text-emerald-700"
                            : summary.totalGap > 0
                              ? "text-amber-700"
                              : "text-slate-900"
                        }`}
                      >
                        {formatGapDisplay(summary.totalGap)}
                      </td>
                      <td className="py-3 pl-6">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full transition-all ${
                                summary.overallStatus === "completed"
                                  ? "bg-emerald-500"
                                  : summary.overallStatus === "in_progress"
                                    ? "bg-amber-500"
                                    : "bg-rose-400"
                              }`}
                              style={{
                                width: `${Math.min(100, summary.totalProgressPct)}%`,
                              }}
                            />
                          </div>
                          <span className="w-12 text-right text-xs font-bold text-slate-700">
                            {summary.totalProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center rounded-br-lg">
                        <StatusBadge status={summary.overallStatus} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">
                  คำนวณประมาณการจำนวนเที่ยวขั้นต่ำ:{" "}
                  <span className="font-bold text-slate-700 tabular-nums">
                    {summary.totalPlan > 0
                      ? Math.ceil(summary.totalPlan / TRUCK_CAPACITY)
                      : 0}{" "}
                    เที่ยว
                  </span>{" "}
                  (ที่ 72 ชิ้น/เที่ยว)
                </p>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {savingPlan ? "กำลังบันทึกแผน..." : "บันทึกแผนประจำวัน"}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Main Operational Workspace: Entry Form + Trip Log */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5">
              <TripFormCard
                nextTripNumber={nextTripNumber}
                truckSummaries={summary.truckSummaries}
                selectedTruckId={selectedTruckId}
                onSelectTruckId={setSelectedTruckId}
                focusSignal={focusSignal}
                submitting={submittingTrip}
                onSubmit={handleAddTrip}
              />
            </div>

            {/* Delivery Trips Log */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    รายการบันทึกยอดส่งรายเที่ยว ({trips.length} เที่ยว)
                  </h2>
                  <p className="text-xs text-slate-500">
                    คลิกที่ป้ายสถานะของแต่ละเที่ยวเพื่อสลับสถานะ (รอส่ง → ส่งอยู่ → ส่งจบ) ได้ทันที
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-700">
                    ส่งจบ {summary.tripStatusCounts.completed}
                  </span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-700">
                    ส่งอยู่ {summary.tripStatusCounts.in_progress}
                  </span>
                  <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-700">
                    รอส่ง {summary.tripStatusCounts.waiting}
                  </span>
                </div>
              </div>

              {trips.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <TruckIcon className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-slate-700">
                    ยังไม่มีรายการบันทึกยอดส่งในวันที่{" "}
                    {formatThaiDate(selectedDate, "short")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    เลือกรถขนส่งและกรอกจำนวน TD / TB ทางด้านซ้ายเพื่อบันทึกเที่ยวที่ 1
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold text-slate-500">
                          <th className="px-3 py-2.5 text-center w-16">
                            เที่ยวที่
                          </th>
                          <th className="px-3 py-2.5 text-left">รถขนส่ง</th>
                          <th className="px-2.5 py-2.5 text-right">TD</th>
                          <th className="px-2.5 py-2.5 text-right">TB</th>
                          <th className="px-2.5 py-2.5 text-right">รวม / 72</th>
                          <th className="px-3 py-2.5 text-center">สถานะ</th>
                          <th className="px-3 py-2.5 text-right w-24">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {trips.map((trip) => {
                          const isBusy = busyTripId === trip.id;
                          return (
                            <tr
                              key={trip.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="px-3 py-3 text-center">
                                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-extrabold text-slate-800">
                                  {trip.tripNumber}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <div className="font-bold text-slate-900">
                                  {trip.licensePlate}
                                </div>
                                <div className="text-xs text-slate-600">
                                  {trip.driverName}
                                  <span className="mx-1.5 text-slate-300">•</span>
                                  <span className="text-slate-400">
                                    {formatBangkokTime(trip.createdAt)}
                                  </span>
                                </div>
                                {trip.note && (
                                  <div className="mt-0.5 text-[11px] text-slate-500">
                                    หมายเหตุ: {trip.note}
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-3 text-right font-bold text-indigo-700">
                                {trip.tdQty}
                              </td>
                              <td className="px-2.5 py-3 text-right font-bold text-cyan-700">
                                {trip.tbQty}
                              </td>
                              <td className="px-2.5 py-3 text-right">
                                <div className="font-extrabold text-slate-900">
                                  {trip.totalQty} / {TRUCK_CAPACITY}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  เหลือ {trip.remainingCapacity}
                                </div>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <StatusBadge
                                  status={trip.status}
                                  interactive
                                  onClick={() => {
                                    if (!isBusy)
                                      void handleQuickCycleTripStatus(trip);
                                  }}
                                  title="คลิกเพื่อเปลี่ยนสถานะเที่ยวรถ"
                                />
                              </td>
                              <td className="px-3 py-3 text-right">
                                {confirmDeleteId === trip.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeleteTrip(trip)}
                                      className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                    >
                                      ลบ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                    >
                                      ไม่
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      aria-label={`แก้ไขเที่ยวที่ ${trip.tripNumber}`}
                                      onClick={() => setEditingTrip(trip)}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`ลบเที่ยวที่ ${trip.tripNumber}`}
                                      onClick={() => setConfirmDeleteId(trip.id)}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {trips.map((trip) => {
                      const isBusy = busyTripId === trip.id;
                      return (
                        <div key={trip.id} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-slate-900 px-2 text-xs font-extrabold text-white tabular-nums">
                                #{trip.tripNumber}
                              </span>
                              <div>
                                <div className="text-sm font-extrabold text-slate-900">
                                  {trip.licensePlate} — {trip.driverName}
                                </div>
                                <div className="text-[11px] text-slate-500 tabular-nums">
                                  บันทึกเวลา {formatBangkokTime(trip.createdAt)} น.
                                </div>
                              </div>
                            </div>
                            <StatusBadge
                              status={trip.status}
                              interactive
                              onClick={() => {
                                if (!isBusy)
                                  void handleQuickCycleTripStatus(trip);
                              }}
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center tabular-nums">
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                TD
                              </div>
                              <div className="text-base font-extrabold text-indigo-700">
                                {trip.tdQty}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                TB
                              </div>
                              <div className="text-base font-extrabold text-cyan-700">
                                {trip.tbQty}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                รวม / เหลือ
                              </div>
                              <div className="text-base font-extrabold text-slate-900">
                                {trip.totalQty}
                                <span className="text-xs font-medium text-slate-400">
                                  /{TRUCK_CAPACITY}
                                </span>
                              </div>
                            </div>
                          </div>

                          {trip.note && (
                            <p className="text-xs text-slate-600">
                              หมายเหตุ: {trip.note}
                            </p>
                          )}

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTrip(trip)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>แก้ไข</span>
                            </button>
                            {confirmDeleteId === trip.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteTrip(trip)}
                                  className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white cursor-pointer"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(trip.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>ลบ</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </div>

          {/* 11 Vendor Trucks Status Grid */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  สถานะรถขนส่งประจำวัน (ข้อมูลรถขนส่งทั้งหมด {trucks.length} คัน)
                </h2>
                <p className="text-xs text-slate-500">
                  แสดงยอดส่งสะสมและสถานะรายคัน — กด &quot;+ เพิ่มเที่ยว&quot; เพื่อเลือกรถคันนั้นทันที
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      key: "all",
                      label: `ทั้งหมด (${summary.truckStatusCounts.total})`,
                    },
                    {
                      key: "completed",
                      label: `ส่งจบ (${summary.truckStatusCounts.completed})`,
                    },
                    {
                      key: "in_progress",
                      label: `ส่งอยู่ (${summary.truckStatusCounts.in_progress})`,
                    },
                    {
                      key: "waiting",
                      label: `รอส่ง (${summary.truckStatusCounts.waiting})`,
                    },
                  ] as Array<{ key: TruckFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setTruckFilter(f.key)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                      truckFilter === f.key
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:p-5">
              {filteredTrucks.map((item) => {
                const { truck } = item;
                const borderAccent =
                  item.status === "completed"
                    ? "border-l-emerald-500"
                    : item.status === "in_progress"
                      ? "border-l-amber-500"
                      : "border-l-rose-400";
                return (
                  <div
                    key={truck.id}
                    className={`rounded-xl border border-slate-200 border-l-4 ${borderAccent} bg-white p-3.5 shadow-2xs flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                            #{truck.displayOrder}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                            {truck.licensePlate}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-600 mt-0.5">
                          {truck.driverName}
                        </p>
                      </div>
                      <StatusBadge status={item.status} size="sm" />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-50 px-2 py-2 text-center tabular-nums">
                      <div>
                        <div className="text-[10px] text-slate-500">เที่ยว</div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {item.tripCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">TD</div>
                        <div className="text-sm font-extrabold text-indigo-700">
                          {item.tdDelivered}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">TB</div>
                        <div className="text-sm font-extrabold text-cyan-700">
                          {item.tbDelivered}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 tabular-nums">
                        รวม {item.totalDelivered.toLocaleString()} ชิ้น
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePickTruckForNewTrip(truck.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>เพิ่มเที่ยว</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Quick Bottom Export Strip */}
          <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
            <div>
              ระบบติดตามยอดส่งถัง • รองรับฐานข้อมูลกลางแบบ Multi-User พร้อมซิงก์อัตโนมัติ
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ดาวน์โหลด Excel CSV</span>
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setLineModalOpen(true)}
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>สร้างรูปสรุป LINE</span>
              </button>
            </div>
          </footer>
        </main>
      </div>

      {/* Print-only Executive Daily Report */}
      <PrintReport data={data} />

      {/* Modals */}
      <LineSummaryModal
        open={lineModalOpen}
        data={data}
        onClose={() => setLineModalOpen(false)}
      />

      <EditTripModal
        trip={editingTrip}
        trucks={trucks}
        saving={savingEdit}
        onClose={() => setEditingTrip(null)}
        onSave={handleSaveEditTrip}
      />
    </>
  );
}
