import { formatBangkokTime, formatThaiDate } from "./calculations";
import { PARTS, STATUS_META, TRUCK_CAPACITY } from "./constants";
import type { DailyDataResponse } from "./types";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number | null | undefined, protectFormula = false): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (protectFormula && FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowToCsv(cells: Array<{ v: string | number; text?: boolean }>): string {
  return cells.map((c) => escapeCsvCell(c.v, Boolean(c.text))).join(",");
}

export function buildDailyCsv(data: DailyDataResponse): string {
  const { date, summary, trips } = data;
  const lines: string[] = [];

  lines.push(
    rowToCsv([
      { v: "รายงานสรุปการส่งถังประจำวัน (Delivery Tub / Drum Tracking System)" },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "วันที่ส่งงาน" },
      { v: `${formatThaiDate(date, "long")} (${date})` },
      { v: "สถานะภาพรวม" },
      { v: STATUS_META[summary.overallStatus].label },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "จำนวนเที่ยวทั้งหมด" },
      { v: summary.totalTrips },
      { v: "สถานะรถขนส่ง (11 คัน)" },
      {
        v: `ส่งจบ ${summary.truckStatusCounts.completed} / ส่งอยู่ ${summary.truckStatusCounts.in_progress} / รอส่ง ${summary.truckStatusCounts.waiting}`,
      },
    ]),
  );
  lines.push("");

  lines.push(rowToCsv([{ v: "ตารางสรุปแผนและยอดส่งจริง" }]));
  lines.push(
    rowToCsv([
      { v: "ประเภทชิ้นงาน" },
      { v: "Part Number" },
      { v: "Total Plan (ชิ้น)" },
      { v: "ยอดส่งจริง (ชิ้น)" },
      { v: "Gap คงเหลือ (ชิ้น)" },
      { v: "ความคืบหน้า (%)" },
      { v: "สถานะ" },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: PARTS.TD.label },
      { v: PARTS.TD.code },
      { v: summary.tdPlan },
      { v: summary.tdDelivered },
      { v: summary.tdGap },
      { v: `${summary.tdProgressPct}%` },
      { v: STATUS_META[summary.tdStatus].label },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: PARTS.TB.label },
      { v: PARTS.TB.code },
      { v: summary.tbPlan },
      { v: summary.tbDelivered },
      { v: summary.tbGap },
      { v: `${summary.tbProgressPct}%` },
      { v: STATUS_META[summary.tbStatus].label },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "รวมทั้งหมด" },
      { v: "TD + TB" },
      { v: summary.totalPlan },
      { v: summary.totalDelivered },
      { v: summary.totalGap },
      { v: `${summary.totalProgressPct}%` },
      { v: STATUS_META[summary.overallStatus].label },
    ]),
  );
  lines.push("");

  lines.push(rowToCsv([{ v: "รายละเอียดการส่งรายเที่ยว" }]));
  lines.push(
    rowToCsv([
      { v: "เที่ยวที่" },
      { v: "ทะเบียนรถ" },
      { v: "ชื่อพนักงานขับรถ" },
      { v: `TD (${PARTS.TD.code})` },
      { v: `TB (${PARTS.TB.code})` },
      { v: "รวมต่อเที่ยว (ชิ้น)" },
      { v: `ความจุคงเหลือ (จาก ${TRUCK_CAPACITY})` },
      { v: "สถานะเที่ยว" },
      { v: "หมายเหตุ" },
      { v: "เวลาบันทึก (ICT)" },
    ]),
  );

  if (trips.length === 0) {
    lines.push(rowToCsv([{ v: "ยังไม่มีรายการบันทึกการส่งในวันนี้" }]));
  } else {
    for (const trip of trips) {
      lines.push(
        rowToCsv([
          { v: trip.tripNumber },
          { v: trip.licensePlate, text: true },
          { v: trip.driverName, text: true },
          { v: trip.tdQty },
          { v: trip.tbQty },
          { v: trip.totalQty },
          { v: trip.remainingCapacity },
          { v: STATUS_META[trip.status].label },
          { v: trip.note, text: true },
          { v: formatBangkokTime(trip.createdAt) },
        ]),
      );
    }
  }
  lines.push("");

  lines.push(rowToCsv([{ v: "สรุปรายคันรถขนส่ง (11 คัน)" }]));
  lines.push(
    rowToCsv([
      { v: "ลำดับ" },
      { v: "ทะเบียนรถ" },
      { v: "ชื่อพนักงานขับรถ" },
      { v: "จำนวนเที่ยว" },
      { v: `TD (${PARTS.TD.code})` },
      { v: `TB (${PARTS.TB.code})` },
      { v: "รวมส่งจริง (ชิ้น)" },
      { v: "สถานะรถ" },
    ]),
  );
  for (const item of summary.truckSummaries) {
    lines.push(
      rowToCsv([
        { v: item.truck.displayOrder },
        { v: item.truck.licensePlate, text: true },
        { v: item.truck.driverName, text: true },
        { v: item.tripCount },
        { v: item.tdDelivered },
        { v: item.tbDelivered },
        { v: item.totalDelivered },
        { v: STATUS_META[item.status].label },
      ]),
    );
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
