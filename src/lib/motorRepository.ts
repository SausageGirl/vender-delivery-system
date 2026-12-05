import {
  isValidIsoDate,
  pcsToCarts,
  sanitizeDepartureTime,
  sanitizeNote,
  validateMotorBeginStock,
  validateMotorInboundQty,
  computeMotorDailySummary,
} from "./calculations";
import { MAX_MOTOR_ENTRIES_PER_DAY } from "./constants";
import { sql, withTransaction, type QueryFn } from "./db";
import { DomainError } from "./repository";
import type {
  MotorDailyDataResponse,
  MotorDailyPlan,
  MotorInboundEntry,
} from "./types";

interface MotorPlanRow {
  delivery_date: string;
  begin_stock: number;
  updated_at: string | Date;
}

interface MotorEntryRow {
  id: number;
  delivery_date: string;
  entry_number: number;
  qty_pcs: number;
  arrival_time: string;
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

function mapMotorEntry(row: MotorEntryRow): MotorInboundEntry {
  const qtyPcs = Number(row.qty_pcs);
  return {
    id: Number(row.id),
    deliveryDate: row.delivery_date,
    roundNumber: Number(row.entry_number),
    qtyPcs,
    qtyCarts: pcsToCarts(qtyPcs),
    arrivalTime: row.arrival_time ?? "",
    note: row.note ?? "",
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

async function fetchMotorDailyWithQuery(
  query: QueryFn,
  date: string,
): Promise<MotorDailyDataResponse> {
  if (!isValidIsoDate(date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }

  const [planRows, entryRows, historyRows] = await Promise.all([
    query<MotorPlanRow>(
      `SELECT delivery_date, begin_stock, updated_at
       FROM motor_daily_plans
       WHERE delivery_date = $1`,
      [date],
    ),
    query<MotorEntryRow>(
      `SELECT id, delivery_date, entry_number, qty_pcs,
              arrival_time, note, created_at, updated_at
       FROM motor_inbound_entries
       WHERE delivery_date = $1
       ORDER BY entry_number ASC, id ASC`,
      [date],
    ),
    query<DateRow>(
      `SELECT delivery_date FROM (
         SELECT delivery_date FROM motor_daily_plans
         UNION
         SELECT delivery_date FROM motor_inbound_entries
       ) dates
       ORDER BY delivery_date DESC
       LIMIT 60`,
    ),
  ]);

  const plan: MotorDailyPlan = planRows[0]
    ? {
        deliveryDate: planRows[0].delivery_date,
        beginStock: Number(planRows[0].begin_stock ?? 0),
        updatedAt: toIsoString(planRows[0].updated_at),
      }
    : {
        deliveryDate: date,
        beginStock: 0,
        updatedAt: null,
      };

  const entries = entryRows.map(mapMotorEntry);
  const summary = computeMotorDailySummary(
    plan.beginStock,
    entries.map((e) => e.qtyPcs),
  );
  const historyDates = historyRows.map((r) => r.delivery_date);

  return {
    date,
    plan,
    entries,
    summary,
    historyDates,
    serverTime: new Date().toISOString(),
  };
}

export async function getMotorDailyData(date: string): Promise<MotorDailyDataResponse> {
  return fetchMotorDailyWithQuery(sql, date);
}

export async function upsertMotorDailyPlan(input: {
  date: unknown;
  beginStock: unknown;
}): Promise<MotorDailyDataResponse> {
  if (typeof input.date !== "string" || !isValidIsoDate(input.date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }
  const validated = validateMotorBeginStock(input.beginStock);
  if (!validated.ok) {
    throw new DomainError(validated.error, 400);
  }

  return withTransaction(async (query) => {
    await query(
      `INSERT INTO motor_daily_plans (delivery_date, begin_stock, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (delivery_date)
       DO UPDATE SET begin_stock = EXCLUDED.begin_stock,
                     updated_at = NOW()`,
      [input.date, validated.beginStock],
    );
    return fetchMotorDailyWithQuery(query, input.date as string);
  });
}

export async function createMotorInbound(input: {
  date: unknown;
  qtyPcs: unknown;
  arrivalTime?: unknown;
  note?: unknown;
}): Promise<{ createdEntryId: number; data: MotorDailyDataResponse }> {
  if (typeof input.date !== "string" || !isValidIsoDate(input.date)) {
    throw new DomainError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
  }

  const qtyCheck = validateMotorInboundQty(input.qtyPcs);
  if (!qtyCheck.ok) {
    throw new DomainError(qtyCheck.error, 400);
  }

  const note = sanitizeNote(input.note);
  const arrivalTime = sanitizeDepartureTime(input.arrivalTime);
  const dateStr = input.date;

  return withTransaction(async (query) => {
    const statsRows = await query<{ cnt: string | number; max_num: string | number }>(
      `SELECT COUNT(*) AS cnt, COALESCE(MAX(entry_number), 0) AS max_num
       FROM motor_inbound_entries
       WHERE delivery_date = $1`,
      [dateStr],
    );
    const currentCount = Number(statsRows[0]?.cnt ?? 0);
    if (currentCount >= MAX_MOTOR_ENTRIES_PER_DAY) {
      throw new DomainError(
        `ไม่สามารถบันทึกเกิน ${MAX_MOTOR_ENTRIES_PER_DAY} รอบต่อวันได้`,
        400,
      );
    }
    const nextRoundNumber = Number(statsRows[0]?.max_num ?? 0) + 1;

    // truck_id left NULL on purpose — Motor v1 tracks rounds only, not plates/drivers
    const inserted = await query<{ id: number }>(
      `INSERT INTO motor_inbound_entries
         (delivery_date, entry_number, qty_pcs, truck_id, arrival_time, note, created_at, updated_at)
       VALUES ($1, $2, $3, NULL, $4, $5, NOW(), NOW())
       RETURNING id`,
      [dateStr, nextRoundNumber, qtyCheck.qtyPcs, arrivalTime, note],
    );

    const data = await fetchMotorDailyWithQuery(query, dateStr);
    return { createdEntryId: Number(inserted[0].id), data };
  });
}

export async function updateMotorInbound(
  entryId: number,
  input: {
    qtyPcs?: unknown;
    arrivalTime?: unknown;
    note?: unknown;
  },
): Promise<MotorDailyDataResponse> {
  if (!Number.isInteger(entryId) || entryId <= 0) {
    throw new DomainError("รหัสรอบส่งงานไม่ถูกต้อง", 400);
  }

  return withTransaction(async (query) => {
    const existingRows = await query<{
      id: number;
      delivery_date: string;
      qty_pcs: number;
      arrival_time: string;
      note: string;
    }>(
      `SELECT id, delivery_date, qty_pcs, arrival_time, note
       FROM motor_inbound_entries
       WHERE id = $1`,
      [entryId],
    );
    const existing = existingRows[0];
    if (!existing) {
      throw new DomainError("ไม่พบรอบส่งงานที่ต้องการแก้ไข", 404);
    }

    const nextQty =
      input.qtyPcs !== undefined ? input.qtyPcs : Number(existing.qty_pcs);
    const qtyCheck = validateMotorInboundQty(nextQty);
    if (!qtyCheck.ok) {
      throw new DomainError(qtyCheck.error, 400);
    }

    const nextNote =
      input.note !== undefined ? sanitizeNote(input.note) : existing.note;
    const nextArrivalTime =
      input.arrivalTime !== undefined
        ? sanitizeDepartureTime(input.arrivalTime)
        : (existing.arrival_time ?? "");

    await query(
      `UPDATE motor_inbound_entries
       SET qty_pcs = $1,
           arrival_time = $2,
           note = $3,
           truck_id = NULL,
           updated_at = NOW()
       WHERE id = $4`,
      [qtyCheck.qtyPcs, nextArrivalTime, nextNote, entryId],
    );

    return fetchMotorDailyWithQuery(query, existing.delivery_date);
  });
}

export async function deleteMotorInbound(
  entryId: number,
): Promise<MotorDailyDataResponse> {
  if (!Number.isInteger(entryId) || entryId <= 0) {
    throw new DomainError("รหัสรอบส่งงานไม่ถูกต้อง", 400);
  }

  return withTransaction(async (query) => {
    const existingRows = await query<{ id: number; delivery_date: string }>(
      "SELECT id, delivery_date FROM motor_inbound_entries WHERE id = $1",
      [entryId],
    );
    const existing = existingRows[0];
    if (!existing) {
      throw new DomainError("ไม่พบรอบส่งงานที่ต้องการลบ", 404);
    }

    await query("DELETE FROM motor_inbound_entries WHERE id = $1", [entryId]);

    const remaining = await query<{ id: number }>(
      `SELECT id
       FROM motor_inbound_entries
       WHERE delivery_date = $1
       ORDER BY entry_number ASC, id ASC`,
      [existing.delivery_date],
    );
    for (let i = 0; i < remaining.length; i += 1) {
      await query(
        "UPDATE motor_inbound_entries SET entry_number = $1 WHERE id = $2",
        [i + 1, remaining[i].id],
      );
    }

    return fetchMotorDailyWithQuery(query, existing.delivery_date);
  });
}
