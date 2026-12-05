import {
  APP_TITLE,
  BANGKOK_TIMEZONE,
  MAX_NOTE_LENGTH,
  MAX_PLAN_QTY,
  MOTOR_CARTS_PER_TRUCK_HINT,
  MOTOR_PCS_PER_CART,
} from "./constants";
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

export function getCurrentBangkokHHMM(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BANGKOK_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const rawHour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const hour = rawHour === "24" ? "00" : rawHour.padStart(2, "0");
  const minute = (parts.find((p) => p.type === "minute")?.value ?? "00").padStart(2, "0");
  return `${hour}:${minute}`;
}

export function formatBangkokCompactHHmm(now: Date = new Date()): string {
  return getCurrentBangkokHHMM(now).replace(":", "");
}

export function buildPrintReportTitle(
  reportDate: string,
  now: Date = new Date(),
): string {
  return `${APP_TITLE}_${reportDate}_${formatBangkokCompactHHmm(now)}`;
}

export function buildCsvExportFilename(
  reportDate: string,
  now: Date = new Date(),
): string {
  return `Delivery-Report_${reportDate}_${formatBangkokCompactHHmm(now)}.csv`;
}

export function buildLineSummaryFilename(
  reportDate: string,
  now: Date = new Date(),
): string {
  return `Delivery-LINE-Summary_${reportDate}_${formatBangkokCompactHHmm(now)}.png`;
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

export function defaultTripStatus(
  tdQty: number,
  tbQty: number,
  motorQty = 0,
): DeliveryStatus {
  return tdQty + tbQty + motorQty > 0 ? "completed" : "waiting";
}

export function validateTripQuantities(
  tdQty: unknown,
  tbQty: unknown,
  motorQty: unknown = 0,
):
  | { ok: true; tdQty: number; tbQty: number; motorQty: number }
  | { ok: false; error: string } {
  if (
    typeof tdQty !== "number" ||
    !Number.isInteger(tdQty) ||
    tdQty < 0 ||
    tdQty > MAX_PLAN_QTY
  ) {
    return {
      ok: false,
      error: `จำนวน TD (AJQ75298110) ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
    };
  }
  if (
    typeof tbQty !== "number" ||
    !Number.isInteger(tbQty) ||
    tbQty < 0 ||
    tbQty > MAX_PLAN_QTY
  ) {
    return {
      ok: false,
      error: `จำนวน TB (AJQ75298114) ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
    };
  }
  if (
    typeof motorQty !== "number" ||
    !Number.isInteger(motorQty) ||
    motorQty < 0 ||
    motorQty > MAX_PLAN_QTY
  ) {
    return {
      ok: false,
      error: `จำนวน Motor (EAU39302545) ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
    };
  }
  return { ok: true, tdQty, tbQty, motorQty };
}

export function validatePlanQuantities(
  tdPlan: unknown,
  tbPlan: unknown,
  tdStockLg: unknown = 0,
  tbStockLg: unknown = 0,
  tdNg: unknown = 0,
  tbNg: unknown = 0,
  motorPlan: unknown = 0,
  motorStockLg: unknown = 0,
  motorNg: unknown = 0,
):
  | {
      ok: true;
      tdPlan: number;
      tbPlan: number;
      tdStockLg: number;
      tbStockLg: number;
      tdNg: number;
      tbNg: number;
      motorPlan: number;
      motorStockLg: number;
      motorNg: number;
    }
  | { ok: false; error: string } {
  const fields: Array<{ label: string; value: unknown }> = [
    { label: "แผน TD", value: tdPlan },
    { label: "แผน TB", value: tbPlan },
    { label: "Stock LG (TD)", value: tdStockLg },
    { label: "Stock LG (TB)", value: tbStockLg },
    { label: "NG งานเสีย (TD)", value: tdNg },
    { label: "NG งานเสีย (TB)", value: tbNg },
    { label: "แผน Motor", value: motorPlan },
    { label: "Begin stock / Stock LG (Motor)", value: motorStockLg },
    { label: "NG งานเสีย (Motor)", value: motorNg },
  ];
  for (const field of fields) {
    if (
      typeof field.value !== "number" ||
      !Number.isInteger(field.value) ||
      field.value < 0 ||
      field.value > MAX_PLAN_QTY
    ) {
      return {
        ok: false,
        error: `${field.label} ต้องเป็นจำนวนเต็มระหว่าง 0 ถึง ${MAX_PLAN_QTY.toLocaleString()}`,
      };
    }
  }
  return {
    ok: true,
    tdPlan: tdPlan as number,
    tbPlan: tbPlan as number,
    tdStockLg: tdStockLg as number,
    tbStockLg: tbStockLg as number,
    tdNg: tdNg as number,
    tbNg: tbNg as number,
    motorPlan: motorPlan as number,
    motorStockLg: motorStockLg as number,
    motorNg: motorNg as number,
  };
}

export function sanitizeNote(note: unknown): string {
  if (typeof note !== "string") return "";
  return note.trim().slice(0, MAX_NOTE_LENGTH);
}

export function sanitizeDepartureTime(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (trimmed === "") return "";
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return "";
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function computePartStatus(
  plan: number,
  stockLg: number,
  ng: number,
  delivered: number,
): DeliveryStatus {
  const effectiveGood = stockLg + delivered - ng;
  if (plan > 0 && effectiveGood >= plan) return "completed";
  if (delivered <= 0) return "waiting";
  if (plan <= 0 && delivered > 0) return "completed";
  return "in_progress";
}

export function computeProgressPct(
  plan: number,
  stockLg: number,
  ng: number,
  delivered: number,
): number {
  const effectiveGood = Math.max(0, stockLg + delivered - ng);
  if (plan <= 0) return effectiveGood > 0 ? 100 : 0;
  return Math.round((effectiveGood / plan) * 1000) / 10;
}

export function computeTruckStatus(trips: DeliveryTrip[]): DeliveryStatus {
  if (trips.length === 0) return "waiting";
  if (trips.some((t) => t.status === "in_progress")) return "in_progress";
  if (trips.every((t) => t.status === "completed")) return "completed";
  if (trips.every((t) => t.status === "waiting")) return "waiting";
  return "in_progress";
}

export function attachRunningGaps(
  plan: DailyPlan,
  trips: DeliveryTrip[],
): DeliveryTrip[] {
  let runningGapTd = plan.tdStockLg - plan.tdNg - plan.tdPlan;
  let runningGapTb = plan.tbStockLg - plan.tbNg - plan.tbPlan;
  let runningGapMotor = plan.motorStockLg - plan.motorNg - plan.motorPlan;
  return trips.map((trip) => {
    runningGapTd += trip.tdQty;
    runningGapTb += trip.tbQty;
    runningGapMotor += trip.motorQty;
    return {
      ...trip,
      runningGapTd,
      runningGapTb,
      runningGapMotor,
    };
  });
}

export function formatSignedGap(gap: number): string {
  if (gap > 0) return `+${gap.toLocaleString("en-US")}`;
  return gap.toLocaleString("en-US");
}

/** Convert Motor pieces to รถคาท (1 cart = 40 pcs). */
export function pcsToCarts(pcs: number): number {
  if (!Number.isFinite(pcs)) return 0;
  return Math.round((pcs / MOTOR_PCS_PER_CART) * 1000) / 1000;
}

/** Convert รถคาท to pieces. */
export function cartsToPcs(carts: number): number {
  if (!Number.isFinite(carts)) return 0;
  return Math.round(carts * MOTOR_PCS_PER_CART);
}

export function formatCarts(carts: number): string {
  if (Number.isInteger(carts)) return carts.toLocaleString("en-US");
  return carts.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

export function computeDailySummary(
  plan: DailyPlan,
  trucks: Truck[],
  trips: DeliveryTrip[],
): DailySummary {
  const tdPlan = plan.tdPlan;
  const tbPlan = plan.tbPlan;
  const motorPlan = plan.motorPlan;
  const totalPlan = tdPlan + tbPlan + motorPlan;

  const tdStockLg = plan.tdStockLg;
  const tbStockLg = plan.tbStockLg;
  const motorStockLg = plan.motorStockLg;
  const totalStockLg = tdStockLg + tbStockLg + motorStockLg;

  const tdNg = plan.tdNg;
  const tbNg = plan.tbNg;
  const motorNg = plan.motorNg;
  const totalNg = tdNg + tbNg + motorNg;

  // ต้องส่งเพิ่ม = max(0, Total Plan − Stock LG − NG)
  const tdNetToDeliver = Math.max(0, tdPlan - tdStockLg - tdNg);
  const tbNetToDeliver = Math.max(0, tbPlan - tbStockLg - tbNg);
  const motorNetToDeliver = Math.max(0, motorPlan - motorStockLg - motorNg);
  const totalNetToDeliver = tdNetToDeliver + tbNetToDeliver + motorNetToDeliver;

  let tdDelivered = 0;
  let tbDelivered = 0;
  let motorDelivered = 0;
  const tripStatusCounts = { completed: 0, in_progress: 0, waiting: 0 };
  const tripsByTruck = new Map<number, DeliveryTrip[]>();

  for (const trip of trips) {
    tdDelivered += trip.tdQty;
    tbDelivered += trip.tbQty;
    motorDelivered += trip.motorQty;
    tripStatusCounts[trip.status] += 1;
    if (trip.truckId !== null) {
      const list = tripsByTruck.get(trip.truckId) ?? [];
      list.push(trip);
      tripsByTruck.set(trip.truckId, list);
    }
  }

  const totalDelivered = tdDelivered + tbDelivered + motorDelivered;
  const motorCartsDelivered = pcsToCarts(motorDelivered);

  const tdGap = tdStockLg + tdDelivered - tdNg - tdPlan;
  const tbGap = tbStockLg + tbDelivered - tbNg - tbPlan;
  const motorGap = motorStockLg + motorDelivered - motorNg - motorPlan;
  const totalGap = totalStockLg + totalDelivered - totalNg - totalPlan;

  const tdStatus = computePartStatus(tdPlan, tdStockLg, tdNg, tdDelivered);
  const tbStatus = computePartStatus(tbPlan, tbStockLg, tbNg, tbDelivered);
  const motorStatus = computePartStatus(
    motorPlan,
    motorStockLg,
    motorNg,
    motorDelivered,
  );

  let overallStatus: DeliveryStatus;
  if (totalPlan > 0 && tdGap >= 0 && tbGap >= 0 && motorGap >= 0) {
    overallStatus = "completed";
  } else if (totalDelivered <= 0) {
    overallStatus = tripStatusCounts.in_progress > 0 ? "in_progress" : "waiting";
  } else if (totalPlan <= 0) {
    overallStatus = tripStatusCounts.in_progress > 0 ? "in_progress" : "completed";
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
    let tMotor = 0;
    let completedTrips = 0;
    let inProgressTrips = 0;
    let waitingTrips = 0;
    for (const t of truckTrips) {
      tTd += t.tdQty;
      tTb += t.tbQty;
      tMotor += t.motorQty;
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
      motorDelivered: tMotor,
      totalDelivered: tTd + tTb + tMotor,
      status,
      completedTrips,
      inProgressTrips,
      waitingTrips,
    };
  });

  return {
    tdPlan,
    tbPlan,
    motorPlan,
    totalPlan,
    tdStockLg,
    tbStockLg,
    motorStockLg,
    totalStockLg,
    tdNg,
    tbNg,
    motorNg,
    totalNg,
    tdNetToDeliver,
    tbNetToDeliver,
    motorNetToDeliver,
    totalNetToDeliver,
    tdDelivered,
    tbDelivered,
    motorDelivered,
    totalDelivered,
    tdGap,
    tbGap,
    motorGap,
    totalGap,
    tdProgressPct: computeProgressPct(tdPlan, tdStockLg, tdNg, tdDelivered),
    tbProgressPct: computeProgressPct(tbPlan, tbStockLg, tbNg, tbDelivered),
    motorProgressPct: computeProgressPct(
      motorPlan,
      motorStockLg,
      motorNg,
      motorDelivered,
    ),
    totalProgressPct: computeProgressPct(
      totalPlan,
      totalStockLg,
      totalNg,
      totalDelivered,
    ),
    tdStatus,
    tbStatus,
    motorStatus,
    overallStatus,
    totalTrips: trips.length,
    tripStatusCounts,
    truckStatusCounts,
    truckSummaries,
    motorCartsDelivered,
    motorOverCartHint: motorCartsDelivered > MOTOR_CARTS_PER_TRUCK_HINT,
  };
}
