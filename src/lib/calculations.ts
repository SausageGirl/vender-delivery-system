import { BANGKOK_TIMEZONE, MAX_NOTE_LENGTH, MAX_PLAN_QTY, TRUCK_CAPACITY } from "./constants";
import type {
  DailyPlan,
  DailySummary,
  DeliveryStatus,
  DeliveryTrip,
  Truck,
  TruckDailySummary,
} from "./types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayBangkokIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const THAI_WEEKDAYS = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];

export function formatThaiDate(isoDate: string, style: "short" | "long" = "long"): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const buddhistYear = y + 543;
  if (style === "short") {
    return `${d} ${THAI_MONTHS_SHORT[m - 1]} ${buddhistYear}`;
  }
  const weekdayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `วัน${THAI_WEEKDAYS[weekdayIdx]}ที่ ${d} ${THAI_MONTHS_FULL[m - 1]} ${buddhistYear}`;
}

export function formatBangkokTime(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: BANGKOK_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(dt);
}

export function formatBangkokDateTime(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return "";
  const datePart = getTodayBangkokIso(dt);
  const timePart = formatBangkokTime(isoTimestamp);
  return `${formatThaiDate(datePart, "short")} ${timePart} น.`;
}

export function isDeliveryStatus(value: unknown): value is DeliveryStatus {
  return value === "waiting" || value === "in_progress" || value === "completed";
}

export function nextTripStatus(current: DeliveryStatus): DeliveryStatus {
  if (current === "waiting") return "in_progress";
  if (current === "in_progress") return "completed";
  return "waiting";
}

export function defaultTripStatus(tdQty: number, tbQty: number): DeliveryStatus {
  return tdQty + tbQty > 0 ? "completed" : "waiting";
}

export function validateTripQuantities(
  tdQty: unknown,
  tbQty: unknown,
): { ok: true; tdQty: number; tbQty: number } | { ok: false; error: string } {
  if (typeof tdQty !== "number" || !Number.isInteger(tdQty) || tdQty < 0) {
    return { ok: false, error: "จำนวน TD (AJQ75298110) ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป" };
  }
  if (typeof tbQty !== "number" || !Number.isInteger(tbQty) || tbQty < 0) {
    return { ok: false, error: "จำนวน TB (AJQ75298114) ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป" };
  }
  if (tdQty + tbQty > TRUCK_CAPACITY) {
    return {
      ok: false,
      error: `ยอดรวมต่อเที่ยว (${tdQty + tbQty} ชิ้น) เกินความจุรถสูงสุด ${TRUCK_CAPACITY} ชิ้นต่อเที่ยว`,
    };
  }
  return { ok: true, tdQty, tbQty };
}

export function validatePlanQuantities(
  tdPlan: unknown,
  tbPlan: unknown,
): { ok: true; tdPlan: number; tbPlan: number } | { ok: false; error: string } {
  if (
    typeof tdPlan !== "number" ||
    !Number.isInteger(tdPlan) ||
    tdPlan < 0 ||
    tdPlan > MAX_PLAN_QTY
  ) {
    return {
      ok: false,
      error: `แผน TD ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
    };
  }
  if (
    typeof tbPlan !== "number" ||
    !Number.isInteger(tbPlan) ||
    tbPlan < 0 ||
    tbPlan > MAX_PLAN_QTY
  ) {
    return {
      ok: false,
      error: `แผน TB ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
    };
  }
  return { ok: true, tdPlan, tbPlan };
}

export function sanitizeNote(note: unknown): string {
  if (typeof note !== "string") return "";
  return note.trim().slice(0, MAX_NOTE_LENGTH);
}

export function computePartStatus(plan: number, delivered: number): DeliveryStatus {
  if (delivered <= 0) return "waiting";
  if (plan <= 0) return "completed";
  if (delivered >= plan) return "completed";
  return "in_progress";
}

export function computeProgressPct(plan: number, delivered: number): number {
  if (plan <= 0) return delivered > 0 ? 100 : 0;
  return Math.round((delivered / plan) * 1000) / 10;
}

export function computeTruckStatus(trips: DeliveryTrip[]): DeliveryStatus {
  if (trips.length === 0) return "waiting";
  if (trips.some((t) => t.status === "in_progress")) return "in_progress";
  if (trips.every((t) => t.status === "completed")) return "completed";
  if (trips.every((t) => t.status === "waiting")) return "waiting";
  return "in_progress";
}

export function computeDailySummary(
  plan: DailyPlan,
  trucks: Truck[],
  trips: DeliveryTrip[],
): DailySummary {
  const tdPlan = plan.tdPlan;
  const tbPlan = plan.tbPlan;
  const totalPlan = tdPlan + tbPlan;

  let tdDelivered = 0;
  let tbDelivered = 0;
  const tripStatusCounts = { completed: 0, in_progress: 0, waiting: 0 };
  const tripsByTruck = new Map<number, DeliveryTrip[]>();

  for (const trip of trips) {
    tdDelivered += trip.tdQty;
    tbDelivered += trip.tbQty;
    tripStatusCounts[trip.status] += 1;
    const list = tripsByTruck.get(trip.truckId) ?? [];
    list.push(trip);
    tripsByTruck.set(trip.truckId, list);
  }

  const totalDelivered = tdDelivered + tbDelivered;
  const tdGap = tdPlan - tdDelivered;
  const tbGap = tbPlan - tbDelivered;
  const totalGap = totalPlan - totalDelivered;

  const tdStatus = computePartStatus(tdPlan, tdDelivered);
  const tbStatus = computePartStatus(tbPlan, tbDelivered);

  let overallStatus: DeliveryStatus;
  if (totalDelivered <= 0) {
    overallStatus = tripStatusCounts.in_progress > 0 ? "in_progress" : "waiting";
  } else if (totalPlan <= 0) {
    overallStatus = tripStatusCounts.in_progress > 0 ? "in_progress" : "completed";
  } else if (tdDelivered >= tdPlan && tbDelivered >= tbPlan) {
    overallStatus = "completed";
  } else {
    overallStatus = "in_progress";
  }

  const truckStatusCounts = {
    completed: 0,
    in_progress: 0,
    waiting: 0,
    total: trucks.length,
  };

  const truckSummaries: TruckDailySummary[] = trucks.map((truck) => {
    const truckTrips = tripsByTruck.get(truck.id) ?? [];
    let tTd = 0;
    let tTb = 0;
    let completedTrips = 0;
    let inProgressTrips = 0;
    let waitingTrips = 0;
    for (const t of truckTrips) {
      tTd += t.tdQty;
      tTb += t.tbQty;
      if (t.status === "completed") completedTrips += 1;
      else if (t.status === "in_progress") inProgressTrips += 1;
      else waitingTrips += 1;
    }
    const status = computeTruckStatus(truckTrips);
    truckStatusCounts[status] += 1;
    return {
      truck,
      tripCount: truckTrips.length,
      tdDelivered: tTd,
      tbDelivered: tTb,
      totalDelivered: tTd + tTb,
      status,
      completedTrips,
      inProgressTrips,
      waitingTrips,
    };
  });

  return {
    tdPlan,
    tbPlan,
    totalPlan,
    tdDelivered,
    tbDelivered,
    totalDelivered,
    tdGap,
    tbGap,
    totalGap,
    tdProgressPct: computeProgressPct(tdPlan, tdDelivered),
    tbProgressPct: computeProgressPct(tbPlan, tbDelivered),
    totalProgressPct: computeProgressPct(totalPlan, totalDelivered),
    tdStatus,
    tbStatus,
    overallStatus,
    totalTrips: trips.length,
    tripStatusCounts,
    truckStatusCounts,
    truckSummaries,
  };
}
