import { formatCarts, formatThaiDate, pcsToCarts } from "./calculations";
import { MOTOR_CARTS_PER_TRUCK_HINT, MOTOR_PCS_PER_CART, PARTS } from "./constants";
import { escapeCsvCell } from "./csv";
import type { MotorDailyDataResponse } from "./types";

function rowToCsv(cells: Array<{ v: string | number; text?: boolean }>): string {
  return cells.map((c) => escapeCsvCell(c.v, Boolean(c.text))).join(",");
}

export function buildMotorCsvFilename(
  reportDate: string,
  compactHHmm: string,
): string {
  return `Motor-Report_${reportDate}_${compactHHmm}.csv`;
}

export function buildMotorDailyCsv(data: MotorDailyDataResponse): string {
  const { date, summary, entries, plan } = data;
  const lines: string[] = [];

  lines.push(
    rowToCsv([
      {
        v: `รายงาน Motor New Motech | ${PARTS.MOTOR.code} | 1 รถคาท = ${MOTOR_PCS_PER_CART} ชิ้น | หน่วยบันทึก = 1 คันรถ (รอบส่งงาน)`,
      },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "วันที่" },
      { v: `${formatThaiDate(date, "long")} (${date})` },
      { v: "คำใบ้ความจุ" },
      { v: `≈ 8–${MOTOR_CARTS_PER_TRUCK_HINT} รถคาท / คันรถส่งงาน (ไม่บล็อก)` },
    ]),
  );
  lines.push("");

  lines.push(rowToCsv([{ v: "สรุปยอดประจำวัน" }]));
  lines.push(
    rowToCsv([
      { v: "รายการ" },
      { v: "ชิ้น" },
      { v: "รถคาท" },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "Begin stock" },
      { v: summary.beginStock },
      { v: formatCarts(summary.beginStockCarts) },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "ยอดส่งงานเข้า (รวมทุกรอบ)" },
      { v: summary.totalIn },
      { v: formatCarts(summary.totalInCarts) },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "สรุปยอดส่งงานวันนี้ (= รวมยอดส่งงานเข้า)" },
      { v: summary.deliverySummary },
      { v: formatCarts(summary.deliverySummaryCarts) },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "Ending / on-hand (= Begin + In)" },
      { v: summary.endStock },
      { v: formatCarts(summary.endStockCarts) },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "จำนวนรอบ (คันรถ)" },
      { v: summary.entryCount },
      { v: "" },
    ]),
  );
  if (summary.overCartCapacityHint) {
    lines.push(
      rowToCsv([
        {
          v: `หมายเหตุ: รวมยอดส่งงานเข้าเกินคำใบ้ ${MOTOR_CARTS_PER_TRUCK_HINT} รถคาท / คัน`,
        },
      ]),
    );
  }
  lines.push("");

  lines.push(rowToCsv([{ v: "รายการยอดส่งงานเข้า (รอบละ 1 คันรถ)" }]));
  lines.push(
    rowToCsv([
      { v: "รอบที่" },
      { v: "เวลาส่งงาน" },
      { v: "ชิ้น" },
      { v: "รถคาท" },
      { v: "หมายเหตุ" },
    ]),
  );

  for (const entry of entries) {
    lines.push(
      rowToCsv([
        { v: entry.roundNumber },
        { v: entry.arrivalTime || "-" },
        { v: entry.qtyPcs },
        { v: formatCarts(entry.qtyCarts) },
        { v: entry.note || "", text: true },
      ]),
    );
  }

  if (entries.length === 0) {
    lines.push(rowToCsv([{ v: "(ยังไม่มีรอบส่งงานเข้า)" }]));
  }

  lines.push("");
  lines.push(
    rowToCsv([
      { v: "Begin stock ที่บันทึก" },
      { v: plan.beginStock },
      { v: formatCarts(pcsToCarts(plan.beginStock)) },
    ]),
  );

  return `\uFEFF${lines.join("\n")}`;
}
