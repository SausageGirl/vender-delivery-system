"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Truck as TruckIcon,
} from "lucide-react";
import {
  buildPrintReportTitle,
  computeTruckStatus,
  formatBangkokTime,
  formatSignedGap,
  formatThaiDate,
  getTodayBangkokIso,
  nextTripStatus,
  shiftIsoDate,
} from "@/lib/calculations";
import { APP_TITLE, PARTS, STATUS_META } from "@/lib/constants";
import { laneLabel, scopeDailyData, uiLaneToTripLane } from "@/lib/lanes";
import type {
  DailyDataResponse,
  DeliveryLane,
  DeliveryStatus,
  DeliveryTrip,
} from "@/lib/types";
import { EditTripModal } from "./EditTripModal";
import { LineSummaryModal } from "./LineSummaryModal";
import { PrintReport } from "./PrintReport";
import { StatusBadge } from "./StatusBadge";
import { SummaryGraphsPanel } from "./SummaryGraphsPanel";
import { TripFormCard } from "./TripFormCard";

interface DeliveryTrackerAppProps {
  initialData: DailyDataResponse;
}

type TruckFilter = "all" | DeliveryStatus;
type AppTab = DeliveryLane | "summary";

export function DeliveryTrackerApp({ initialData }: DeliveryTrackerAppProps) {
  const [data, setData] = useState<DailyDataResponse>(initialData);
  const [activeTab, setActiveTab] = useState<AppTab>("tub");
  const isSummaryTab = activeTab === "summary";
  const activeLane: DeliveryLane = activeTab === "motor" ? "motor" : "tub";
  const [selectedDate, setSelectedDate] = useState<string>(initialData.date);
  const [tdPlanInput, setTdPlanInput] = useState<string>(
    String(initialData.plan.tdPlan),
  );
  const [tbPlanInput, setTbPlanInput] = useState<string>(
    String(initialData.plan.tbPlan),
  );
  const [tdStockInput, setTdStockInput] = useState<string>(
    String(initialData.plan.tdStockLg),
  );
  const [tbStockInput, setTbStockInput] = useState<string>(
    String(initialData.plan.tbStockLg),
  );
  const [tdNgInput, setTdNgInput] = useState<string>(
    String(initialData.plan.tdNg),
  );
  const [tbNgInput, setTbNgInput] = useState<string>(
    String(initialData.plan.tbNg),
  );
  const [motorPlanInput, setMotorPlanInput] = useState<string>(
    String(initialData.plan.motorPlan),
  );
  const [motorStockInput, setMotorStockInput] = useState<string>(
    String(initialData.plan.motorStockLg),
  );
  const [motorNgInput, setMotorNgInput] = useState<string>(
    String(initialData.plan.motorNg),
  );
  const [planDirty, setPlanDirty] = useState<boolean>(false);

  const [selectedTruckId, setSelectedTruckId] = useState<number | null>(
    initialData.trucks.find((t) => t.lane === "tub")?.id ??
      initialData.trucks[0]?.id ??
      1,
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
        setTdStockInput(String(next.plan.tdStockLg));
        setTbStockInput(String(next.plan.tbStockLg));
        setTdNgInput(String(next.plan.tdNg));
        setTbNgInput(String(next.plan.tbNg));
        setMotorPlanInput(String(next.plan.motorPlan));
        setMotorStockInput(String(next.plan.motorStockLg));
        setMotorNgInput(String(next.plan.motorNg));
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
    const tdStockLg =
      tdStockInput.trim() === "" ? 0 : Number.parseInt(tdStockInput, 10);
    const tbStockLg =
      tbStockInput.trim() === "" ? 0 : Number.parseInt(tbStockInput, 10);
    const tdNg = tdNgInput.trim() === "" ? 0 : Number.parseInt(tdNgInput, 10);
    const tbNg = tbNgInput.trim() === "" ? 0 : Number.parseInt(tbNgInput, 10);
    const motorPlan =
      motorPlanInput.trim() === "" ? 0 : Number.parseInt(motorPlanInput, 10);
    const motorStockLg =
      motorStockInput.trim() === "" ? 0 : Number.parseInt(motorStockInput, 10);
    const motorNg =
      motorNgInput.trim() === "" ? 0 : Number.parseInt(motorNgInput, 10);

    if (
      [
        tdPlan,
        tbPlan,
        tdStockLg,
        tbStockLg,
        tdNg,
        tbNg,
        motorPlan,
        motorStockLg,
        motorNg,
      ].some((v) => Number.isNaN(v) || v < 0)
    ) {
      showToast(
        "error",
        "กรุณากรอก Plan, Stock LG / Begin stock และ NG เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป",
      );
      return;
    }

    setSavingPlan(true);
    try {
      const res = await fetch("/api/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          tdPlan,
          tbPlan,
          tdStockLg,
          tbStockLg,
          tdNg,
          tbNg,
          motorPlan,
          motorStockLg,
          motorNg,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "บันทึกแผนไม่สำเร็จ");
      applyServerData(payload as DailyDataResponse, true);
      showToast("success", "บันทึก Plan / Stock LG / Begin stock / NG เรียบร้อยแล้ว");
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
    truckId: number | null;
    tdQty: number;
    tbQty: number;
    motorQty: number;
    departureTime: string;
    status: DeliveryStatus;
    note: string;
  }): Promise<boolean> => {
    setSubmittingTrip(true);
    try {
      const tripLane = uiLaneToTripLane(activeLane);
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          lane: tripLane,
          ...payload,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "บันทึกเที่ยวส่งไม่สำเร็จ");
      const nextData = result.data as DailyDataResponse;
      applyServerData(nextData, false);
      const createdId = Number(result.createdTripId);
      const created = nextData.trips.find((t) => t.id === createdId);
      showToast(
        "success",
        `บันทึกเที่ยวที่ ${created?.tripNumber ?? nextTripNumber} เรียบร้อยแล้ว`,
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
      truckId: number | null;
      tdQty: number;
      tbQty: number;
      motorQty: number;
      departureTime: string;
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
    if (isSummaryTab) {
      showToast("error", "เลือกแท็บ Tub/Drum หรือ Motor เพื่อส่งออก CSV");
      return;
    }
    window.location.href = `/api/export/csv?date=${encodeURIComponent(selectedDate)}&lane=${encodeURIComponent(activeLane)}`;
  };

  const handleTabChange = (tab: AppTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setTruckFilter("all");
    setConfirmDeleteId(null);
    if (tab === "summary") return;
    const laneTrucks = data.trucks.filter((t) => t.lane === tab);
    if (tab === "motor") {
      setSelectedTruckId(laneTrucks[0]?.id ?? null);
    } else {
      setSelectedTruckId(laneTrucks[0]?.id ?? 1);
    }
  };

  const printRestoreRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      printRestoreRef.current?.();
    };
  }, []);

  const handlePrint = () => {
    if (isSummaryTab) {
      showToast("error", "เลือกแท็บ Tub/Drum หรือ Motor เพื่อพิมพ์รายงาน");
      return;
    }
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    // Restore any pending print title before capturing the true base title
    printRestoreRef.current?.();

    const originalTitle = document.title;
    let restored = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const printMediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("print")
        : null;

    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = originalTitle;
      window.removeEventListener("afterprint", restoreTitle);
      if (printMediaQuery) {
        if (typeof printMediaQuery.removeEventListener === "function") {
          printMediaQuery.removeEventListener("change", onPrintMediaChange);
        } else if (typeof printMediaQuery.removeListener === "function") {
          printMediaQuery.removeListener(onPrintMediaChange);
        }
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (printRestoreRef.current === restoreTitle) {
        printRestoreRef.current = null;
      }
    };

    const onPrintMediaChange = (event: MediaQueryListEvent) => {
      if (!event.matches) {
        restoreTitle();
      }
    };

    printRestoreRef.current = restoreTitle;
    document.title = buildPrintReportTitle(selectedDate);
    window.addEventListener("afterprint", restoreTitle, { once: true });
    if (printMediaQuery) {
      if (typeof printMediaQuery.addEventListener === "function") {
        printMediaQuery.addEventListener("change", onPrintMediaChange);
      } else if (typeof printMediaQuery.addListener === "function") {
        printMediaQuery.addListener(onPrintMediaChange);
      }
    }
    fallbackTimer = setTimeout(restoreTitle, 60_000);

    try {
      window.print();
    } catch {
      restoreTitle();
    }
  };

  const handlePickTruckForNewTrip = (truckId: number | null) => {
    setSelectedTruckId(truckId);
    setFocusSignal((s) => s + 1);
    const el = document.getElementById("trip-entry-card");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const todayIso = getTodayBangkokIso();
  const isToday = selectedDate === todayIso;
  const scoped = useMemo(
    () => scopeDailyData(data, activeLane),
    [data, activeLane],
  );
  const { summary, trips, trucks } = scoped;
  const isMotorLane = activeLane === "motor";
  const stockLabel = isMotorLane ? "Begin stock" : "Stock LG";

  const unspecifiedMotorTrips = useMemo(
    () => (isMotorLane ? trips.filter((t) => t.truckId === null) : []),
    [isMotorLane, trips],
  );

  const unspecifiedMotorSummary = useMemo(() => {
    if (!isMotorLane || unspecifiedMotorTrips.length === 0) return null;
    let motorDelivered = 0;
    let completedTrips = 0;
    let inProgressTrips = 0;
    let waitingTrips = 0;
    for (const t of unspecifiedMotorTrips) {
      motorDelivered += t.motorQty;
      if (t.status === "completed") completedTrips += 1;
      else if (t.status === "in_progress") inProgressTrips += 1;
      else waitingTrips += 1;
    }
    return {
      tripCount: unspecifiedMotorTrips.length,
      motorDelivered,
      totalDelivered: motorDelivered,
      status: computeTruckStatus(unspecifiedMotorTrips),
      completedTrips,
      inProgressTrips,
      waitingTrips,
    };
  }, [isMotorLane, unspecifiedMotorTrips]);

  const filteredTrucks = useMemo(() => {
    if (truckFilter === "all") return summary.truckSummaries;
    return summary.truckSummaries.filter((t) => t.status === truckFilter);
  }, [summary.truckSummaries, truckFilter]);

  const showUnspecifiedMotorRow =
    Boolean(unspecifiedMotorSummary) &&
    (truckFilter === "all" ||
      unspecifiedMotorSummary?.status === truckFilter);

  const truckFilterCounts = useMemo(() => {
    const counts = { ...summary.truckStatusCounts };
    if (!unspecifiedMotorSummary) return counts;
    counts.total += 1;
    counts[unspecifiedMotorSummary.status] += 1;
    return counts;
  }, [summary.truckStatusCounts, unspecifiedMotorSummary]);

  // Trip numbers are per lane only — never use the other tab's sequence.
  const laneTripNumbers = trips
    .filter((t) => t.lane === uiLaneToTripLane(activeLane))
    .map((t) => t.tripNumber);
  const nextTripNumber =
    laneTripNumbers.length > 0 ? Math.max(...laneTripNumbers) + 1 : 1;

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
                        {APP_TITLE}
                      </h1>
                      <StatusBadge status={summary.overallStatus} size="sm" />
                      <span className="rounded-md bg-slate-800 border border-slate-600 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                        {isSummaryTab ? "สรุป / Summary" : laneLabel(activeLane)}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                      {isSummaryTab
                        ? "กราฟสถานะส่งงาน · Tub/Drum และ Motor แยกเลน"
                        : isMotorLane
                          ? "Motor New Motech (EAU39302545)"
                          : "TD / TB Tub & Drum"}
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
                  onClick={() => {
                    if (isSummaryTab) {
                      showToast(
                        "error",
                        "เลือกแท็บ Tub/Drum หรือ Motor เพื่อสร้างรูป LINE",
                      );
                      return;
                    }
                    setLineModalOpen(true);
                  }}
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
          <div className="fixed bottom-4 right-4 z-50 max-w-md">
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

          {/* Lane + Summary tabs */}
          <section
            aria-label="เลือกแท็บส่งงาน"
            className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTabChange("tub")}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === "tub"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                Tub / Drum
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("motor")}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === "motor"
                    ? "bg-teal-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                Motor
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("summary")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === "summary"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                สรุป / Summary
              </button>
              <p className="text-[11px] font-semibold text-slate-500 ml-1">
                {isSummaryTab
                  ? "กราฟสถานะทั้งสองเลน · CSV / พิมพ์ / LINE ใช้แท็บ Tub หรือ Motor"
                  : "KPI / Plan / เที่ยว / ฟลีท แยกตามแท็บ · CSV / พิมพ์ / LINE จากแท็บที่เปิด"}
              </p>
            </div>
          </section>

          {isSummaryTab ? (
            <div
              className={`transition-opacity ${loadingDate ? "opacity-60" : "opacity-100"}`}
            >
              <SummaryGraphsPanel data={data} />
            </div>
          ) : (
            <>
          {/* Daily Summary Dashboard KPIs — active lane only */}
          <section
            aria-label={`สรุปยอดประจำวัน ${laneLabel(activeLane)}`}
            className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 transition-opacity ${loadingDate ? "opacity-60" : "opacity-100"}`}
          >
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500">Total Plan</p>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    isMotorLane
                      ? "bg-teal-50 text-teal-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {isMotorLane ? "Motor" : "TD+TB"}
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900">
                {summary.totalPlan.toLocaleString()}
                <span className="ml-1 text-xs font-semibold text-slate-500">ชิ้น</span>
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {isMotorLane
                  ? PARTS.MOTOR.code
                  : `TD ${summary.tdPlan.toLocaleString()} • TB ${summary.tbPlan.toLocaleString()}`}
              </p>
            </div>

            <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50/80 to-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-violet-700">{stockLabel}</p>
                <Package className="h-3.5 w-3.5 text-violet-500" />
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-violet-700">
                {summary.totalStockLg.toLocaleString()}
                <span className="ml-1 text-xs font-semibold text-violet-500">ชิ้น</span>
              </p>
              <p className="mt-1.5 text-[11px] text-slate-600">
                {isMotorLane ? "Begin stock Motor" : "ของเหลือวันก่อน"}
              </p>
            </div>

            <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/80 to-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-orange-700">NG (งานเสีย)</p>
                <AlertTriangle className="h-3.5 w-3.5 text-orange-500" />
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-orange-700">
                {summary.totalNg > 0 ? `-${summary.totalNg.toLocaleString()}` : "0"}
                <span className="ml-1 text-xs font-semibold text-orange-500">ชิ้น</span>
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/70 to-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-amber-800">
                  {isMotorLane
                    ? "ต้องส่งเพิ่ม"
                    : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"}
                </p>
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  {laneLabel(activeLane)}
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-900">
                {summary.totalNetToDeliver.toLocaleString()}
                <span className="ml-1 text-xs font-semibold text-amber-700">ชิ้น</span>
              </p>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-blue-700">ส่งแล้วจำนวน</p>
                <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 tabular-nums">
                  {summary.totalTrips} เที่ยว
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-blue-700">
                {summary.totalDelivered.toLocaleString()}
                <span className="ml-1 text-xs font-semibold text-blue-500">ชิ้น</span>
              </p>
              <p className="mt-1.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                ความคืบหน้า {summary.totalProgressPct}%
              </p>
            </div>

            <div
              className={`rounded-2xl border p-4 shadow-xs ${
                summary.totalGap >= 0 && summary.totalPlan > 0
                  ? "border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white"
                  : "border-rose-200 bg-gradient-to-br from-rose-50/70 to-white"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-bold text-slate-600">Gap คงเหลือ</p>
                <StatusBadge status={summary.overallStatus} size="sm" />
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                  summary.totalGap >= 0 && summary.totalPlan > 0
                    ? "text-emerald-700"
                    : summary.totalGap < 0
                      ? "text-rose-700"
                      : "text-slate-900"
                }`}
              >
                {formatSignedGap(summary.totalGap)}
                <span className="ml-1 text-xs font-semibold text-slate-500">ชิ้น</span>
              </p>
            </div>
          </section>

          {/* Daily Plan + Stock LG + NG Editor & Per-Part Gap Breakdown */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  สรุปยอดแยกตามรุ่น — {laneLabel(activeLane)} (Plan, {stockLabel}, NG)
                </h2>
                <p className="text-xs text-slate-500">
                  สูตรคำนวณ:{" "}
                  <span className="font-semibold text-slate-700">
                    {isMotorLane
                      ? `ต้องส่งเพิ่ม = Total Plan − ${stockLabel} − NG`
                      : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"}
                  </span>{" "}
                  •{" "}
                  <span className="font-semibold text-slate-700">
                    Gap = {stockLabel} + ส่งแล้ว − NG − Total Plan
                  </span>
                </p>
              </div>
              {planDirty && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  มีการแก้ไข Plan / Stock LG / NG — กดปุ่มบันทึกเพื่อยืนยัน
                </span>
              )}
            </div>

            <form onSubmit={handleSavePlan} className="p-4 sm:p-5">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                      <th className="pb-2.5 text-left">Part No. / รุ่น</th>
                      <th className="pb-2.5 text-right w-28">Total Plan</th>
                      <th className="pb-2.5 text-right w-28 text-violet-700">
                        {stockLabel}
                      </th>
                      <th className="pb-2.5 text-right w-28 text-orange-700">
                        NG (งานเสีย)
                      </th>
                      <th className="pb-2.5 text-right">
                        {isMotorLane
                          ? "ต้องส่งเพิ่ม"
                          : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"}
                      </th>
                      <th className="pb-2.5 text-right">ส่งแล้วจำนวน</th>
                      <th className="pb-2.5 text-right">Gap</th>
                      <th className="pb-2.5 text-left pl-4 w-36">ความคืบหน้า</th>
                      <th className="pb-2.5 text-center w-24">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {!isMotorLane && (
                      <>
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
                          aria-label="Total Plan TD AJQ75298110"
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
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-base font-bold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="td-stock-input"
                          aria-label="Stock LG TD AJQ75298110"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tdStockInput}
                          onChange={(e) => {
                            setTdStockInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-violet-300 bg-violet-50/50 px-2.5 py-1.5 text-right text-base font-bold text-violet-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="td-ng-input"
                          aria-label="NG งานเสีย TD AJQ75298110"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tdNgInput}
                          onChange={(e) => {
                            setTdNgInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-orange-300 bg-orange-50/60 px-2.5 py-1.5 text-right text-base font-bold text-orange-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                      </td>
                      <td className="py-3 text-right font-bold text-slate-700">
                        {summary.tdNetToDeliver.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.tdDelivered.toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-lg px-2.5 py-1 text-base font-extrabold ${
                            summary.tdGap >= 0 && summary.tdPlan > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : summary.tdGap < 0
                                ? "bg-rose-50 text-rose-700"
                                : "text-slate-700"
                          }`}
                        >
                          {formatSignedGap(summary.tdGap)}
                        </span>
                      </td>
                      <td className="py-3 pl-4">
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
                          <span className="w-11 text-right text-xs font-bold text-slate-600">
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
                          aria-label="Total Plan TB AJQ75298114"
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
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-base font-bold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="tb-stock-input"
                          aria-label="Stock LG TB AJQ75298114"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tbStockInput}
                          onChange={(e) => {
                            setTbStockInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-violet-300 bg-violet-50/50 px-2.5 py-1.5 text-right text-base font-bold text-violet-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="tb-ng-input"
                          aria-label="NG งานเสีย TB AJQ75298114"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={tbNgInput}
                          onChange={(e) => {
                            setTbNgInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-orange-300 bg-orange-50/60 px-2.5 py-1.5 text-right text-base font-bold text-orange-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                      </td>
                      <td className="py-3 text-right font-bold text-slate-700">
                        {summary.tbNetToDeliver.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.tbDelivered.toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-lg px-2.5 py-1 text-base font-extrabold ${
                            summary.tbGap >= 0 && summary.tbPlan > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : summary.tbGap < 0
                                ? "bg-rose-50 text-rose-700"
                                : "text-slate-700"
                          }`}
                        >
                          {formatSignedGap(summary.tbGap)}
                        </span>
                      </td>
                      <td className="py-3 pl-4">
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
                          <span className="w-11 text-right text-xs font-bold text-slate-600">
                            {summary.tbProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        <StatusBadge status={summary.tbStatus} />
                      </td>
                    </tr>

                      </>
                    )}
                    {isMotorLane && (
                    <>
                    {/* Motor Row */}
                    <tr>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-10 items-center justify-center rounded-lg bg-teal-50 border border-teal-200 text-[10px] font-extrabold text-teal-700">
                            M
                          </span>
                          <div>
                            <div className="font-mono text-sm font-bold text-slate-900">
                              {PARTS.MOTOR.code}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {PARTS.MOTOR.label} • จำนวนชิ้น
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="motor-plan-input"
                          aria-label="Total Plan Motor New Motech"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={motorPlanInput}
                          onChange={(e) => {
                            setMotorPlanInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-base font-bold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="motor-stock-input"
                          aria-label="Begin stock / Stock LG Motor"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={motorStockInput}
                          onChange={(e) => {
                            setMotorStockInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-violet-300 bg-violet-50/50 px-2.5 py-1.5 text-right text-base font-bold text-violet-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                        />
                      </td>
                      <td className="py-3 text-right">
                        <input
                          id="motor-ng-input"
                          aria-label="NG งานเสีย Motor"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          inputMode="numeric"
                          value={motorNgInput}
                          onChange={(e) => {
                            setMotorNgInput(e.target.value);
                            setPlanDirty(true);
                          }}
                          className="w-24 rounded-lg border border-orange-300 bg-orange-50/60 px-2.5 py-1.5 text-right text-base font-bold text-orange-900 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                      </td>
                      <td className="py-3 text-right font-bold text-slate-700">
                        {summary.motorNetToDeliver.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-teal-700">
                        {summary.motorDelivered.toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-lg px-2.5 py-1 text-base font-extrabold ${
                            summary.motorGap >= 0 && summary.motorPlan > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : summary.motorGap < 0
                                ? "bg-rose-50 text-rose-700"
                                : "text-slate-700"
                          }`}
                        >
                          {formatSignedGap(summary.motorGap)}
                        </span>
                      </td>
                      <td className="py-3 pl-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full transition-all ${
                                summary.motorStatus === "completed"
                                  ? "bg-emerald-500"
                                  : summary.motorStatus === "in_progress"
                                    ? "bg-amber-500"
                                    : "bg-rose-400"
                              }`}
                              style={{
                                width: `${Math.min(100, summary.motorProgressPct)}%`,
                              }}
                            />
                          </div>
                          <span className="w-11 text-right text-xs font-bold text-slate-600">
                            {summary.motorProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        <StatusBadge status={summary.motorStatus} />
                      </td>
                    </tr>
                    </>
                    )}

                    {!isMotorLane && (
                    <>
                    {/* Total Row */}
                    <tr className="bg-slate-50/90 font-bold">
                      <td className="py-3 pr-3 pl-2 rounded-bl-lg">
                        รวม Tub/Drum
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-slate-900 pr-2.5">
                        {summary.totalPlan.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-violet-700 pr-2.5">
                        {summary.totalStockLg.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-orange-700 pr-2.5">
                        {summary.totalNg > 0
                          ? `-${summary.totalNg.toLocaleString()}`
                          : "0"}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-slate-800">
                        {summary.totalNetToDeliver.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-base font-extrabold text-blue-700">
                        {summary.totalDelivered.toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-lg px-2.5 py-1 text-base font-extrabold ${
                            summary.totalGap >= 0 && summary.totalPlan > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : summary.totalGap < 0
                                ? "bg-rose-100 text-rose-800"
                                : "text-slate-900"
                          }`}
                        >
                          {formatSignedGap(summary.totalGap)}
                        </span>
                      </td>
                      <td className="py-3 pl-4">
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
                          <span className="w-11 text-right text-xs font-bold text-slate-700">
                            {summary.totalProgressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-center rounded-br-lg">
                        <StatusBadge status={summary.overallStatus} />
                      </td>
                    </tr>
                    </>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-600 tabular-nums">
                  {isMotorLane
                    ? `ต้องส่งเพิ่ม (Plan − ${stockLabel} − NG): `
                    : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG): "}
                  <span className="font-bold text-slate-900">
                    {summary.totalNetToDeliver.toLocaleString()} ชิ้น
                  </span>{" "}
                  • Gap คงเหลือ{" "}
                  <span className="font-bold text-blue-700">
                    {formatSignedGap(summary.totalGap)} ชิ้น
                  </span>
                </p>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {savingPlan
                      ? "กำลังบันทึก..."
                      : `บันทึก Plan / ${stockLabel} / NG`}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Main Operational Workspace: Entry Form + Trip Log */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5">
              <TripFormCard
                lane={activeLane}
                nextTripNumber={nextTripNumber}
                truckSummaries={summary.truckSummaries}
                selectedTruckId={selectedTruckId}
                onSelectTruckId={setSelectedTruckId}
                focusSignal={focusSignal}
                submitting={submittingTrip}
                onSubmit={handleAddTrip}
              />
            </div>

            {/* Delivery Trips Log with Running Gap TD / Gap TB */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    รายการบันทึกรอบรถส่งงาน ({trips.length} เที่ยว · {laneLabel(activeLane)})
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isMotorLane
                      ? "แสดง Gap Motor สะสมหลังแต่ละเที่ยว • คลิกป้ายสถานะเพื่อสลับสถานะได้ทันที"
                      : "แสดง Gap TD / Gap TB สะสมหลังแต่ละเที่ยว • คลิกป้ายสถานะเพื่อสลับสถานะได้ทันที"}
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
                    {isMotorLane
                      ? "กรอกจำนวน Motor (ชิ้น) และเลือกทะเบียนหรือไม่ระบุรถ ทางด้านซ้าย"
                      : "กรอก TD / TB พร้อมทะเบียนรถ Tub/Drum ทางด้านซ้าย"}
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold text-slate-500">
                          <th className="px-2.5 py-2.5 text-center w-12">
                            เที่ยว
                          </th>
                          <th className="px-2.5 py-2.5 text-left">
                            ทะเบียนรถ / ผู้ขับ
                          </th>
                          {isMotorLane ? (
                            <th className="px-2 py-2.5 text-right">Motor</th>
                          ) : (
                            <>
                              <th className="px-2 py-2.5 text-right">TD</th>
                              <th className="px-2 py-2.5 text-right">TB</th>
                            </>
                          )}
                          <th className="px-2 py-2.5 text-right">รวม</th>
                          {isMotorLane ? (
                            <th className="px-2 py-2.5 text-right">Gap M</th>
                          ) : (
                            <>
                              <th className="px-2 py-2.5 text-right">Gap TD</th>
                              <th className="px-2 py-2.5 text-right">Gap TB</th>
                            </>
                          )}
                          <th className="px-2 py-2.5 text-center">สถานะ</th>
                          <th className="px-2 py-2.5 text-right w-20">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {trips.map((trip) => {
                          const isBusy = busyTripId === trip.id;
                          const displayTime =
                            trip.departureTime ||
                            formatBangkokTime(trip.createdAt).slice(0, 5);
                          return (
                            <tr
                              key={trip.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="px-2.5 py-3 text-center">
                                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-slate-100 px-1.5 text-xs font-extrabold text-slate-800">
                                  {trip.tripNumber}
                                </span>
                              </td>
                              <td className="px-2.5 py-3">
                                <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                  {trip.truckId === null ? (
                                    <span className="rounded-md bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-teal-800">
                                      ไม่ระบุรถ
                                    </span>
                                  ) : (
                                    <>
                                      {trip.driverName}{" "}
                                      <span className="font-semibold text-slate-600">
                                        {trip.licensePlate}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  ออก {displayTime} น.
                                  {trip.note ? (
                                    <>
                                      <span className="mx-1 text-slate-300">•</span>
                                      <span className="text-slate-600">
                                        {trip.note}
                                      </span>
                                    </>
                                  ) : null}
                                </div>
                              </td>
                              {isMotorLane ? (
                                <td className="px-2 py-3 text-right font-bold text-teal-700">
                                  {trip.motorQty || <span className="text-slate-300">-</span>}
                                </td>
                              ) : (
                                <>
                                  <td className="px-2 py-3 text-right font-bold text-indigo-700">
                                    {trip.tdQty || <span className="text-slate-300">-</span>}
                                  </td>
                                  <td className="px-2 py-3 text-right font-bold text-cyan-700">
                                    {trip.tbQty || <span className="text-slate-300">-</span>}
                                  </td>
                                </>
                              )}
                              <td className="px-2 py-3 text-right">
                                <div className="font-extrabold text-slate-900">
                                  {trip.totalQty.toLocaleString()}
                                </div>
                              </td>
                              {isMotorLane ? (
                                <td
                                  className={`px-2 py-3 text-right text-xs font-extrabold ${
                                    trip.runningGapMotor >= 0
                                      ? "bg-emerald-50/60 text-emerald-700"
                                      : "bg-rose-50/50 text-rose-700"
                                  }`}
                                >
                                  {formatSignedGap(trip.runningGapMotor)}
                                </td>
                              ) : (
                                <>
                                  <td
                                    className={`px-2 py-3 text-right text-xs font-extrabold ${
                                      trip.runningGapTd >= 0
                                        ? "bg-emerald-50/60 text-emerald-700"
                                        : "bg-rose-50/50 text-rose-700"
                                    }`}
                                  >
                                    {formatSignedGap(trip.runningGapTd)}
                                  </td>
                                  <td
                                    className={`px-2 py-3 text-right text-xs font-extrabold ${
                                      trip.runningGapTb >= 0
                                        ? "bg-emerald-50/60 text-emerald-700"
                                        : "bg-rose-50/50 text-rose-700"
                                    }`}
                                  >
                                    {formatSignedGap(trip.runningGapTb)}
                                  </td>
                                </>
                              )}
                              <td className="px-2 py-3 text-center">
                                <StatusBadge
                                  status={trip.status}
                                  size="sm"
                                  interactive
                                  onClick={() => {
                                    if (!isBusy)
                                      void handleQuickCycleTripStatus(trip);
                                  }}
                                  title="คลิกเพื่อเปลี่ยนสถานะเที่ยวรถ"
                                />
                              </td>
                              <td className="px-2 py-3 text-right">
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
                                      className="rounded-md border border-slate-300 px-1.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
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
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      แก้ไข
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`ลบเที่ยวที่ ${trip.tripNumber}`}
                                      onClick={() => setConfirmDeleteId(trip.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      ลบ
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
                      const displayTime =
                        trip.departureTime ||
                        formatBangkokTime(trip.createdAt).slice(0, 5);
                      return (
                        <div key={trip.id} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-slate-900 px-2 text-xs font-extrabold text-white tabular-nums">
                                #{trip.tripNumber}
                              </span>
                              <div>
                                <div className="text-sm font-extrabold text-slate-900">
                                  {trip.truckId === null
                                    ? "ไม่ระบุรถ"
                                    : `${trip.driverName} ${trip.licensePlate}`}
                                </div>
                                <div className="text-[11px] text-slate-500 tabular-nums">
                                  เวลารถออก {displayTime} น.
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

                          {isMotorLane ? (
                            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-center tabular-nums">
                              <div>
                                <div className="text-[10px] font-bold text-slate-500">Motor</div>
                                <div className="text-base font-extrabold text-teal-700">{trip.motorQty}</div>
                              </div>
                              <div>
                                <div className="text-[10px] font-bold text-slate-500">รวม</div>
                                <div className="text-base font-extrabold text-slate-900">{trip.totalQty.toLocaleString()}</div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center tabular-nums">
                              <div>
                                <div className="text-[10px] font-bold text-slate-500">TD</div>
                                <div className="text-base font-extrabold text-indigo-700">{trip.tdQty}</div>
                              </div>
                              <div>
                                <div className="text-[10px] font-bold text-slate-500">TB</div>
                                <div className="text-base font-extrabold text-cyan-700">{trip.tbQty}</div>
                              </div>
                              <div>
                                <div className="text-[10px] font-bold text-slate-500">รวม</div>
                                <div className="text-base font-extrabold text-slate-900">{trip.totalQty.toLocaleString()}</div>
                              </div>
                            </div>
                          )}

                          {isMotorLane ? (
                            <div className="text-center text-xs font-extrabold tabular-nums">
                              <div
                                className={`rounded-lg px-2 py-1 ${
                                  trip.runningGapMotor >= 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                Gap Motor: {formatSignedGap(trip.runningGapMotor)}
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2 text-center text-xs font-extrabold tabular-nums">
                              <div
                                className={`rounded-lg px-2 py-1 ${
                                  trip.runningGapTd >= 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                Gap TD: {formatSignedGap(trip.runningGapTd)}
                              </div>
                              <div
                                className={`rounded-lg px-2 py-1 ${
                                  trip.runningGapTb >= 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                Gap TB: {formatSignedGap(trip.runningGapTb)}
                              </div>
                            </div>
                          )}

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

          {/* Daily truck status — one readable row per truck */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  สถานะรถขนส่งประจำวัน — {laneLabel(activeLane)} (
                  {truckFilterCounts.total} รายการ)
                </h2>
                <p className="text-xs text-slate-500">
                  แสดงยอดส่งสะสมและสถานะรายคันเป็นแถว — กด &quot;+ เพิ่มเที่ยว&quot;
                  เพื่อเลือกรถคันนั้นทันที
                  {isMotorLane
                    ? " · เที่ยว Motor (รวมไม่ระบุรถ) แก้ไข/ลบได้จากแถวย่อย"
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      key: "all",
                      label: `ทั้งหมด (${truckFilterCounts.total})`,
                    },
                    {
                      key: "completed",
                      label: `ส่งจบ (${truckFilterCounts.completed})`,
                    },
                    {
                      key: "in_progress",
                      label: `ส่งอยู่ (${truckFilterCounts.in_progress})`,
                    },
                    {
                      key: "waiting",
                      label: `รอส่ง (${truckFilterCounts.waiting})`,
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

            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                <div className="grid grid-cols-[48px_minmax(140px,1.4fr)_minmax(120px,1fr)_56px_repeat(2,64px)_72px_88px_108px] gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] font-bold text-slate-500 sm:px-5">
                  <div className="text-center">#</div>
                  <div>ทะเบียนรถ</div>
                  <div>พนักงานขับรถ</div>
                  <div className="text-right">เที่ยว</div>
                  {isMotorLane ? (
                    <div className="text-right col-span-2">Motor</div>
                  ) : (
                    <>
                      <div className="text-right">TD</div>
                      <div className="text-right">TB</div>
                    </>
                  )}
                  <div className="text-right">รวม</div>
                  <div className="text-center">สถานะ</div>
                  <div className="text-right">จัดการ</div>
                </div>

                <ul className="divide-y divide-slate-100">
                  {showUnspecifiedMotorRow && unspecifiedMotorSummary && (
                    <li className="border-l-4 border-l-teal-500 bg-teal-50/30">
                      <div className="grid grid-cols-[48px_minmax(140px,1.4fr)_minmax(120px,1fr)_56px_repeat(2,64px)_72px_88px_108px] items-center gap-2 px-4 py-3 sm:px-5 tabular-nums">
                        <div className="text-center text-xs font-bold text-teal-700">
                          —
                        </div>
                        <div className="text-sm font-extrabold text-teal-900">
                          ไม่ระบุรถ
                        </div>
                        <div className="text-xs font-semibold text-teal-800">
                          Motor / ไม่ผูกทะเบียน
                        </div>
                        <div className="text-right text-sm font-extrabold text-slate-900">
                          {unspecifiedMotorSummary.tripCount}
                        </div>
                        <div className="col-span-2 text-right text-sm font-extrabold text-teal-700">
                          {unspecifiedMotorSummary.motorDelivered.toLocaleString()}
                        </div>
                        <div className="text-right text-sm font-extrabold text-slate-900">
                          {unspecifiedMotorSummary.totalDelivered.toLocaleString()}
                        </div>
                        <div className="flex justify-center">
                          <StatusBadge
                            status={unspecifiedMotorSummary.status}
                            size="sm"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handlePickTruckForNewTrip(null)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>เพิ่มเที่ยว</span>
                          </button>
                        </div>
                      </div>
                      {unspecifiedMotorTrips.length > 0 && (
                        <ul className="border-t border-teal-100/80 bg-white/70 px-4 py-2 sm:px-5 space-y-1.5">
                          {unspecifiedMotorTrips.map((trip) => {
                            const isBusy = busyTripId === trip.id;
                            return (
                              <li
                                key={trip.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                              >
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 font-extrabold text-white tabular-nums">
                                    #{trip.tripNumber}
                                  </span>
                                  <span className="font-bold tabular-nums text-teal-800">
                                    Motor {trip.motorQty.toLocaleString()} ชิ้น
                                  </span>
                                  <StatusBadge
                                    status={trip.status}
                                    size="sm"
                                    interactive
                                    onClick={() => {
                                      if (!isBusy)
                                        void handleQuickCycleTripStatus(trip);
                                    }}
                                    title="คลิกเพื่อเปลี่ยนสถานะเที่ยว"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {confirmDeleteId === trip.id ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteTrip(trip)}
                                        className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                      >
                                        ยืนยันลบ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                                      >
                                        ยกเลิก
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setEditingTrip(trip)}
                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                        แก้ไข
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteId(trip.id)
                                        }
                                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        ลบ
                                      </button>
                                    </>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  )}

                  {filteredTrucks.map((item) => {
                    const { truck } = item;
                    const borderAccent =
                      item.status === "completed"
                        ? "border-l-emerald-500"
                        : item.status === "in_progress"
                          ? "border-l-amber-500"
                          : "border-l-rose-400";
                    const truckTrips = trips.filter((t) => t.truckId === truck.id);
                    return (
                      <li
                        key={truck.id}
                        className={`border-l-4 ${borderAccent} hover:bg-slate-50/70`}
                      >
                        <div className="grid grid-cols-[48px_minmax(140px,1.4fr)_minmax(120px,1fr)_56px_repeat(2,64px)_72px_88px_108px] items-center gap-2 px-4 py-3 sm:px-5 tabular-nums">
                          <div className="text-center text-xs font-bold text-slate-400">
                            #{truck.displayOrder}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {truck.licensePlate}
                          </div>
                          <div className="text-xs font-semibold text-slate-600">
                            {truck.driverName}
                          </div>
                          <div className="text-right text-sm font-extrabold text-slate-900">
                            {item.tripCount}
                          </div>
                          {isMotorLane ? (
                            <div className="col-span-2 text-right text-sm font-extrabold text-teal-700">
                              {item.motorDelivered.toLocaleString()}
                            </div>
                          ) : (
                            <>
                              <div className="text-right text-sm font-extrabold text-indigo-700">
                                {item.tdDelivered.toLocaleString()}
                              </div>
                              <div className="text-right text-sm font-extrabold text-cyan-700">
                                {item.tbDelivered.toLocaleString()}
                              </div>
                            </>
                          )}
                          <div className="text-right text-sm font-extrabold text-slate-900">
                            {item.totalDelivered.toLocaleString()}
                          </div>
                          <div className="flex justify-center">
                            <StatusBadge status={item.status} size="sm" />
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                handlePickTruckForNewTrip(truck.id)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>เพิ่มเที่ยว</span>
                            </button>
                          </div>
                        </div>

                        {isMotorLane && truckTrips.length > 0 && (
                          <ul className="border-t border-slate-100 bg-slate-50/40 px-4 py-2 sm:px-5 space-y-1.5">
                            {truckTrips.map((trip) => {
                              const isBusy = busyTripId === trip.id;
                              return (
                                <li
                                  key={trip.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                                >
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 font-extrabold text-white tabular-nums">
                                      #{trip.tripNumber}
                                    </span>
                                    <span className="font-bold tabular-nums text-teal-800">
                                      Motor {trip.motorQty.toLocaleString()} ชิ้น
                                    </span>
                                    <StatusBadge
                                      status={trip.status}
                                      size="sm"
                                      interactive
                                      onClick={() => {
                                        if (!isBusy)
                                          void handleQuickCycleTripStatus(trip);
                                      }}
                                      title="คลิกเพื่อเปลี่ยนสถานะเที่ยว"
                                    />
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {confirmDeleteId === trip.id ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            void handleDeleteTrip(trip)
                                          }
                                          className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                        >
                                          ยืนยันลบ
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteId(null)
                                          }
                                          className="rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                                        >
                                          ยกเลิก
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => setEditingTrip(trip)}
                                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                        >
                                          <Edit3 className="h-3.5 w-3.5" />
                                          แก้ไข
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteId(trip.id)
                                          }
                                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                          ลบ
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {filteredTrucks.length === 0 && !showUnspecifiedMotorRow && (
                  <div className="px-6 py-10 text-center text-sm text-slate-500">
                    ไม่พบรถในตัวกรองนี้
                  </div>
                )}
              </div>
            </div>
          </section>
            </>
          )}

          {/* Quick Bottom Export Strip */}
          <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
            <div>
              {APP_TITLE} • Multi-User sync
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
                onClick={() => {
                  if (isSummaryTab) {
                    showToast(
                      "error",
                      "เลือกแท็บ Tub/Drum หรือ Motor เพื่อสร้างรูป LINE",
                    );
                    return;
                  }
                  setLineModalOpen(true);
                }}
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
      <PrintReport data={scoped} lane={activeLane} />

      {/* Modals */}
      <LineSummaryModal
        open={lineModalOpen}
        data={scoped}
        lane={activeLane}
        onClose={() => setLineModalOpen(false)}
      />

      <EditTripModal
        trip={editingTrip}
        trucks={data.trucks}
        saving={savingEdit}
        onClose={() => setEditingTrip(null)}
        onSave={handleSaveEditTrip}
      />
    </>
  );
}
