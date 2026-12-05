import {
  attachRunningGaps,
  computeDailySummary,
  defaultTripStatus,
  isDeliveryStatus,
  isValidIsoDate,
  sanitizeDepartureTime,
  sanitizeNote,
  validatePlanQuantities,
  validateTripQuantities,
} from "./calculations";
import { MAX_TRIPS_PER_DAY, TRUCK_CAPACITY } from "./constants";
import { sql, withTransaction, type QueryFn } from "./db";
import {
  inferTripLaneFromQty,
  isTripLane,
  parseTripLane,
  tripLaneToUiLane,
} from "./lanes";
import type {
  DailyDataResponse,
  DailyPlan,
  DeliveryLane,
  DeliveryStatus,
  DeliveryTrip,
  TripLane,
  Truck,
} from "./types";

interface TruckRow {
  id: number;
  driver_name: string;
  license_plate: string;
  capacity: number;
  display_order: number;
  lane?: string | null;
}

interface PlanRow {
  delivery_date: string;
  td_plan: number;
  tb_plan: number;
  td_stock_lg: number;
  tb_stock_lg: number;
  td_ng: number;
  tb_ng: number;
  motor_plan: number;
  motor_stock_lg: number;
  motor_ng: number;
  updated_at: string | Date;
}

interface TripRow {
  id: number;
  delivery_date: string;
  trip_number: number;
  truck_id: number | null;
  driver_name: string | null;
  license_plate: string | null;
  lane?: string | null;
  td_qty: number;
  tb_qty: number;
  motor_qty: number;
  departure_time: string;
  status: string;
  note: string;
  created_at: string | Date;
  updated_at: string | Date;
}

interface DateRow {
  delivery_date: string;
}

function toIsoString(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapTruck(row: TruckRow): Truck {
  const lane: DeliveryLane = row.lane === "motor" ? "motor" : "tub";
  return {
    id: Number(row.id),
    driverName: row.driver_name,
    licensePlate: row.license_plate,
    capacity: Number(row.capacity),
    displayOrder: Number(row.display_order),
    lane,
  };
}

function mapTrip(row: TripRow): DeliveryTrip {
  const tdQty = Number(row.td_qty);
  const tbQty = Number(row.tb_qty);
  const motorQty = Number(row.motor_qty ?? 0);
  const totalQty = tdQty + tbQty + motorQty;
  const status: DeliveryStatus = isDeliveryStatus(row.status)
    ? row.status
    : "completed";
  const truckId =
    row.truck_id === null || row.truck_id === undefined
      ? null
      : Number(row.truck_id);
  const lane: TripLane = isTripLane(row.lane)
    ? row.lane
    : inferTripLaneFromQty(tdQty, tbQty, motorQty);
  return {
    id: Number(row.id),
    deliveryDate: row.delivery_date,
    tripNumber: Number(row.trip_number),
    truckId,
    driverName: truckId === null ? "ไม่ระบุรถ" : (row.driver_name ?? ""),
    licensePlate: truckId === null ? "ไม่ระบุรถ" : (row.license_plate ?? ""),
    lane,
    tdQty,
    tbQty,
    motorQty,
    totalQty,
    remainingCapacity: Math.max(0, TRUCK_CAPACITY - (tdQty + tbQty)),
    runningGapTd: 0,
    runningGapTb: 0,
    runningGapMotor: 0,
    departureTime: row.departure_time ?? "",
    status,
    note: row.note ?? "",
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function resolveTripLane(
  inputLane: unknown,
  tdQty: number,
  tbQty: number,
  motorQty: number,
): TripLane {
  if (isTripLane(inputLane)) return inputLane;
  if (inputLane === "tub") return "tub_drum";
  if (typeof inputLane === "string" && inputLane.trim() !== "") {
    return parseTripLane(inputLane);
  }
  return inferTripLaneFromQty(tdQty, tbQty, motorQty);
}

export class DomainError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function emptyPlan(date: string): DailyPlan {
  return {
    deliveryDate: date,
    tdPlan: 0,
    tbPlan: 0,
    tdStockLg: 0,
    tbStockLg: 0,
    tdNg: 0,
    tbNg: 0,
    motorPlan: 0,
    motorStockLg: 0,
    motorNg: 0,
    updatedAt: null,
  };
}

async function fetchDailyWithQuery(
  query: QueryFn,
  date: string,
): Promise<DailyDataResponse> {
  if (!isValidIsoDate(date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }

  const [truckRows, planRows, tripRows, historyRows] = await Promise.all([
    query<TruckRow>(
      `SELECT id, driver_name, license_plate, capacity, display_order,
              COALESCE(lane, 'tub') AS lane
       FROM trucks
       WHERE active = TRUE
       ORDER BY display_order ASC, id ASC`,
    ),
    query<PlanRow>(
      `SELECT delivery_date, td_plan, tb_plan, td_stock_lg, tb_stock_lg, td_ng, tb_ng,
              motor_plan, motor_stock_lg, motor_ng, updated_at
       FROM daily_plans
       WHERE delivery_date = $1`,
      [date],
    ),
    query<TripRow>(
      `SELECT t.id, t.delivery_date, t.trip_number, t.truck_id,
              tr.driver_name, tr.license_plate,
              COALESCE(t.lane, 'tub_drum') AS lane,
              t.td_qty, t.tb_qty, t.motor_qty, t.departure_time, t.status, t.note,
              t.created_at, t.updated_at
       FROM delivery_trips t
       LEFT JOIN trucks tr ON tr.id = t.truck_id
       WHERE t.delivery_date = $1
       ORDER BY t.trip_number ASC, t.id ASC`,
      [date],
    ),
    query<DateRow>(
      `SELECT delivery_date FROM (
         SELECT delivery_date FROM daily_plans
         UNION
         SELECT delivery_date FROM delivery_trips
       ) dates
       ORDER BY delivery_date DESC
       LIMIT 60`,
    ),
  ]);

  const trucks = truckRows.map(mapTruck);
  const plan: DailyPlan = planRows[0]
    ? {
        deliveryDate: planRows[0].delivery_date,
        tdPlan: Number(planRows[0].td_plan),
        tbPlan: Number(planRows[0].tb_plan),
        tdStockLg: Number(planRows[0].td_stock_lg ?? 0),
        tbStockLg: Number(planRows[0].tb_stock_lg ?? 0),
        tdNg: Number(planRows[0].td_ng ?? 0),
        tbNg: Number(planRows[0].tb_ng ?? 0),
        motorPlan: Number(planRows[0].motor_plan ?? 0),
        motorStockLg: Number(planRows[0].motor_stock_lg ?? 0),
        motorNg: Number(planRows[0].motor_ng ?? 0),
        updatedAt: toIsoString(planRows[0].updated_at),
      }
    : emptyPlan(date);
  const trips = attachRunningGaps(plan, tripRows.map(mapTrip));
  const summary = computeDailySummary(plan, trucks, trips);
  const historyDates = historyRows.map((r) => r.delivery_date);

  return {
    date,
    plan,
    trucks,
    trips,
    summary,
    historyDates,
    serverTime: new Date().toISOString(),
  };
}

export async function getDailyData(date: string): Promise<DailyDataResponse> {
  return fetchDailyWithQuery(sql, date);
}

export async function upsertDailyPlan(input: {
  date: unknown;
  tdPlan: unknown;
  tbPlan: unknown;
  tdStockLg?: unknown;
  tbStockLg?: unknown;
  tdNg?: unknown;
  tbNg?: unknown;
  motorPlan?: unknown;
  motorStockLg?: unknown;
  motorNg?: unknown;
}): Promise<DailyDataResponse> {
  if (typeof input.date !== "string" || !isValidIsoDate(input.date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }
  const validated = validatePlanQuantities(
    input.tdPlan,
    input.tbPlan,
    input.tdStockLg ?? 0,
    input.tbStockLg ?? 0,
    input.tdNg ?? 0,
    input.tbNg ?? 0,
    input.motorPlan ?? 0,
    input.motorStockLg ?? 0,
    input.motorNg ?? 0,
  );
  if (!validated.ok) {
    throw new DomainError(validated.error, 400);
  }

  return withTransaction(async (query) => {
    await query(
      `INSERT INTO daily_plans (
         delivery_date, td_plan, tb_plan, td_stock_lg, tb_stock_lg, td_ng, tb_ng,
         motor_plan, motor_stock_lg, motor_ng, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (delivery_date)
       DO UPDATE SET td_plan = EXCLUDED.td_plan,
                     tb_plan = EXCLUDED.tb_plan,
                     td_stock_lg = EXCLUDED.td_stock_lg,
                     tb_stock_lg = EXCLUDED.tb_stock_lg,
                     td_ng = EXCLUDED.td_ng,
                     tb_ng = EXCLUDED.tb_ng,
                     motor_plan = EXCLUDED.motor_plan,
                     motor_stock_lg = EXCLUDED.motor_stock_lg,
                     motor_ng = EXCLUDED.motor_ng,
                     updated_at = NOW()`,
      [
        input.date,
        validated.tdPlan,
        validated.tbPlan,
        validated.tdStockLg,
        validated.tbStockLg,
        validated.tdNg,
        validated.tbNg,
        validated.motorPlan,
        validated.motorStockLg,
        validated.motorNg,
      ],
    );
    return fetchDailyWithQuery(query, input.date as string);
  });
}

function resolveTruckId(
  truckId: unknown,
  tdQty: number,
  tbQty: number,
  motorQty: number,
  tripLane: TripLane,
): { ok: true; truckId: number | null } | { ok: false; error: string } {
  const tubQty = tdQty + tbQty;
  const wantsUnspecified =
    truckId === null || truckId === undefined || truckId === "" || truckId === 0;

  if (wantsUnspecified) {
    if (tripLane !== "motor") {
      return {
        ok: false,
        error: "เที่ยว Tub/Drum ต้องเลือกรถขนส่ง (ทะเบียน/คนขับ)",
      };
    }
    if (tubQty > 0) {
      return {
        ok: false,
        error: "เที่ยวที่มี TD/TB ต้องเลือกรถขนส่ง (ทะเบียน/คนขับ) — ไม่ระบุรถใช้ได้เฉพาะ Motor",
      };
    }
    if (motorQty <= 0) {
      return {
        ok: false,
        error: "กรุณาเลือกรถขนส่ง หรือกรอกจำนวน Motor เมื่อใช้ไม่ระบุรถ",
      };
    }
    return { ok: true, truckId: null };
  }

  if (typeof truckId !== "number" || !Number.isInteger(truckId) || truckId <= 0) {
    return { ok: false, error: "กรุณาเลือกรถขนส่งให้ถูกต้อง" };
  }
  return { ok: true, truckId };
}

export async function createTrip(input: {
  date: unknown;
  truckId?: unknown;
  lane?: unknown;
  tdQty: unknown;
  tbQty: unknown;
  motorQty?: unknown;
  departureTime?: unknown;
  status?: unknown;
  note?: unknown;
}): Promise<{ createdTripId: number; data: DailyDataResponse }> {
  if (typeof input.date !== "string" || !isValidIsoDate(input.date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }

  const qtyCheck = validateTripQuantities(
    input.tdQty,
    input.tbQty,
    input.motorQty ?? 0,
  );
  if (!qtyCheck.ok) {
    throw new DomainError(qtyCheck.error, 400);
  }

  const tripLane = resolveTripLane(
    input.lane,
    qtyCheck.tdQty,
    qtyCheck.tbQty,
    qtyCheck.motorQty,
  );

  const truckResolved = resolveTruckId(
    input.truckId,
    qtyCheck.tdQty,
    qtyCheck.tbQty,
    qtyCheck.motorQty,
    tripLane,
  );
  if (!truckResolved.ok) {
    throw new DomainError(truckResolved.error, 400);
  }

  let status: DeliveryStatus;
  if (input.status === undefined || input.status === null || input.status === "") {
    status = defaultTripStatus(
      qtyCheck.tdQty,
      qtyCheck.tbQty,
      qtyCheck.motorQty,
    );
  } else if (isDeliveryStatus(input.status)) {
    status = input.status;
  } else {
    throw new DomainError("สถานะเที่ยวรถไม่ถูกต้อง", 400);
  }

  const note = sanitizeNote(input.note);
  const departureTime = sanitizeDepartureTime(input.departureTime);
  const dateStr = input.date;
  const truckId = truckResolved.truckId;

  return withTransaction(async (query) => {
    if (truckId !== null) {
      const truckRows = await query<{ id: number; lane: string }>(
        `SELECT id, COALESCE(lane, 'tub') AS lane
         FROM trucks WHERE id = $1 AND active = TRUE`,
        [truckId],
      );
      if (truckRows.length === 0) {
        throw new DomainError("ไม่พบข้อมูลรถขนส่งที่เลือก", 404);
      }
      assertTruckMatchesTripLane(truckRows[0].lane, tripLane);
    }

    const statsRows = await query<{ cnt: string | number; max_num: string | number }>(
      `SELECT COUNT(*) AS cnt, COALESCE(MAX(trip_number), 0) AS max_num
       FROM delivery_trips
       WHERE delivery_date = $1
         AND COALESCE(lane, 'tub_drum') = $2`,
      [dateStr, tripLane],
    );
    const currentCount = Number(statsRows[0]?.cnt ?? 0);
    if (currentCount >= MAX_TRIPS_PER_DAY) {
      throw new DomainError(
        `ไม่สามารถบันทึกเกิน ${MAX_TRIPS_PER_DAY} เที่ยวต่อวันต่อพาสได้`,
        400,
      );
    }
    const nextTripNumber = Number(statsRows[0]?.max_num ?? 0) + 1;

    const inserted = await query<{ id: number }>(
      `INSERT INTO delivery_trips
         (delivery_date, trip_number, truck_id, lane, td_qty, tb_qty, motor_qty, departure_time, status, note, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING id`,
      [
        dateStr,
        nextTripNumber,
        truckId,
        tripLane,
        qtyCheck.tdQty,
        qtyCheck.tbQty,
        qtyCheck.motorQty,
        departureTime,
        status,
        note,
      ],
    );

    const data = await fetchDailyWithQuery(query, dateStr);
    return { createdTripId: Number(inserted[0].id), data };
  });
}

function assertTruckMatchesTripLane(
  truckLaneRaw: string,
  tripLane: TripLane,
): void {
  const truckLane: DeliveryLane =
    truckLaneRaw === "motor" ? "motor" : "tub";
  if (truckLane !== tripLaneToUiLane(tripLane)) {
    throw new DomainError(
      tripLane === "motor"
        ? "เที่ยว Motor ต้องใช้รถในฟลีท Motor เท่านั้น (หรือไม่ระบุรถ)"
        : "เที่ยว Tub/Drum ต้องใช้รถในฟลีท Tub/Drum เท่านั้น",
      400,
    );
  }
}

export async function updateTrip(
  tripId: number,
  input: {
    truckId?: unknown;
    tdQty?: unknown;
    tbQty?: unknown;
    motorQty?: unknown;
    departureTime?: unknown;
    status?: unknown;
    note?: unknown;
  },
): Promise<DailyDataResponse> {
  if (!Number.isInteger(tripId) || tripId <= 0) {
    throw new DomainError("รหัสเที่ยวรถไม่ถูกต้อง", 400);
  }

  return withTransaction(async (query) => {
    const existingRows = await query<{
      id: number;
      delivery_date: string;
      truck_id: number | null;
      lane: string | null;
      td_qty: number;
      tb_qty: number;
      motor_qty: number;
      departure_time: string;
      status: string;
      note: string;
    }>(
      `SELECT id, delivery_date, truck_id, COALESCE(lane, 'tub_drum') AS lane,
              td_qty, tb_qty, motor_qty, departure_time, status, note
       FROM delivery_trips
       WHERE id = $1`,
      [tripId],
    );
    const existing = existingRows[0];
    if (!existing) {
      throw new DomainError("ไม่พบรายการเที่ยวรถที่ต้องการแก้ไข", 404);
    }

    const nextTd =
      input.tdQty !== undefined ? input.tdQty : Number(existing.td_qty);
    const nextTb =
      input.tbQty !== undefined ? input.tbQty : Number(existing.tb_qty);
    const nextMotor =
      input.motorQty !== undefined
        ? input.motorQty
        : Number(existing.motor_qty ?? 0);
    const qtyCheck = validateTripQuantities(nextTd, nextTb, nextMotor);
    if (!qtyCheck.ok) {
      throw new DomainError(qtyCheck.error, 400);
    }

    // Lane is durable: edits keep the trip on its original tab path.
    const tripLane = resolveTripLane(
      existing.lane,
      qtyCheck.tdQty,
      qtyCheck.tbQty,
      qtyCheck.motorQty,
    );

    const truckInput =
      input.truckId !== undefined ? input.truckId : existing.truck_id;
    const truckResolved = resolveTruckId(
      truckInput,
      qtyCheck.tdQty,
      qtyCheck.tbQty,
      qtyCheck.motorQty,
      tripLane,
    );
    if (!truckResolved.ok) {
      throw new DomainError(truckResolved.error, 400);
    }
    const nextTruckId = truckResolved.truckId;

    if (nextTruckId !== null) {
      const truckCheck = await query<{ id: number; lane: string }>(
        `SELECT id, COALESCE(lane, 'tub') AS lane
         FROM trucks WHERE id = $1 AND active = TRUE`,
        [nextTruckId],
      );
      if (truckCheck.length === 0) {
        throw new DomainError("ไม่พบข้อมูลรถขนส่งที่เลือก", 404);
      }
      assertTruckMatchesTripLane(truckCheck[0].lane, tripLane);
    }

    let nextStatus: DeliveryStatus = isDeliveryStatus(existing.status)
      ? existing.status
      : "completed";
    if (input.status !== undefined) {
      if (!isDeliveryStatus(input.status)) {
        throw new DomainError("สถานะเที่ยวรถไม่ถูกต้อง", 400);
      }
      nextStatus = input.status;
    }

    const nextNote =
      input.note !== undefined ? sanitizeNote(input.note) : existing.note;
    const nextDepartureTime =
      input.departureTime !== undefined
        ? sanitizeDepartureTime(input.departureTime)
        : (existing.departure_time ?? "");

    await query(
      `UPDATE delivery_trips
       SET truck_id = $1,
           lane = $2,
           td_qty = $3,
           tb_qty = $4,
           motor_qty = $5,
           departure_time = $6,
           status = $7,
           note = $8,
           updated_at = NOW()
       WHERE id = $9`,
      [
        nextTruckId,
        tripLane,
        qtyCheck.tdQty,
        qtyCheck.tbQty,
        qtyCheck.motorQty,
        nextDepartureTime,
        nextStatus,
        nextNote,
        tripId,
      ],
    );

    return fetchDailyWithQuery(query, existing.delivery_date);
  });
}

export async function deleteTrip(tripId: number): Promise<DailyDataResponse> {
  if (!Number.isInteger(tripId) || tripId <= 0) {
    throw new DomainError("รหัสเที่ยวรถไม่ถูกต้อง", 400);
  }

  return withTransaction(async (query) => {
    const existingRows = await query<{
      id: number;
      delivery_date: string;
      lane: string;
    }>(
      `SELECT id, delivery_date, COALESCE(lane, 'tub_drum') AS lane
       FROM delivery_trips WHERE id = $1`,
      [tripId],
    );
    const existing = existingRows[0];
    if (!existing) {
      throw new DomainError("ไม่พบรายการเที่ยวรถที่ต้องการลบ", 404);
    }

    await query("DELETE FROM delivery_trips WHERE id = $1", [tripId]);

    // Renumber only within the same date + lane sequence.
    const remaining = await query<{ id: number }>(
      `SELECT id
       FROM delivery_trips
       WHERE delivery_date = $1
         AND COALESCE(lane, 'tub_drum') = $2
       ORDER BY trip_number ASC, id ASC`,
      [existing.delivery_date, existing.lane],
    );
    for (let i = 0; i < remaining.length; i += 1) {
      await query(
        "UPDATE delivery_trips SET trip_number = $1 WHERE id = $2",
        [i + 1, remaining[i].id],
      );
    }

    return fetchDailyWithQuery(query, existing.delivery_date);
  });
}
