import { formatBangkokTime, formatThaiDate } from "./calculations";
import { PARTS, STATUS_META } from "./constants";
import { laneLabel, scopeDailyData } from "./lanes";
import type { DailyDataResponse, DeliveryLane } from "./types";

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

export function buildDailyCsv(
  data: DailyDataResponse,
  lane: DeliveryLane = "tub",
): string {
  const scoped = scopeDailyData(data, lane);
  const { date, summary, trips } = scoped;
  const isMotor = lane === "motor";
  const lines: string[] = [];

  lines.push(
    rowToCsv([
      { v: "Delivery part for D1 Dryer Line" },
      { v: laneLabel(lane) },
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
      { v: `สถานะรถขนส่ง (${summary.truckStatusCounts.total} คัน)` },
      {
        v: `ส่งจบ ${summary.truckStatusCounts.completed} / ส่งอยู่ ${summary.truckStatusCounts.in_progress} / รอส่ง ${summary.truckStatusCounts.waiting}`,
      },
    ]),
  );
  lines.push("");

  lines.push(
    rowToCsv([
      {
        v: isMotor
          ? "สรุปยอด Motor (Total Plan, Begin stock, NG และยอดส่งจริง)"
          : "สรุปยอด Tub/Drum (Total Plan, Stock LG, NG และยอดส่งจริง)",
      },
    ]),
  );
  lines.push(
    rowToCsv([
      { v: "Part No." },
      { v: "รุ่น" },
      { v: "Total Plan (ชิ้น)" },
      { v: isMotor ? "Begin stock (ชิ้น)" : "Stock LG (ชิ้น)" },
      { v: "NG งานเสีย (ชิ้น)" },
      {
        v: isMotor
          ? "ต้องส่งเพิ่ม (Plan - Stock - NG)"
          : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)",
      },
      { v: "ส่งแล้วจำนวน (ชิ้น)" },
      { v: "Gap (Stock + ส่งแล้ว - NG - Plan)" },
      { v: "ความคืบหน้า (%)" },
      { v: "สถานะ" },
    ]),
  );

  if (isMotor) {
    lines.push(
      rowToCsv([
        { v: PARTS.MOTOR.code },
        { v: PARTS.MOTOR.label },
        { v: summary.motorPlan },
        { v: summary.motorStockLg },
        { v: summary.motorNg },
        { v: summary.motorNetToDeliver },
        { v: summary.motorDelivered },
        { v: summary.motorGap },
        { v: `${summary.motorProgressPct}%` },
        { v: STATUS_META[summary.motorStatus].label },
      ]),
    );
  } else {
    lines.push(
      rowToCsv([
        { v: PARTS.TD.code },
        { v: PARTS.TD.label },
        { v: summary.tdPlan },
        { v: summary.tdStockLg },
        { v: summary.tdNg },
        { v: summary.tdNetToDeliver },
        { v: summary.tdDelivered },
        { v: summary.tdGap },
        { v: `${summary.tdProgressPct}%` },
        { v: STATUS_META[summary.tdStatus].label },
      ]),
    );
    lines.push(
      rowToCsv([
        { v: PARTS.TB.code },
        { v: PARTS.TB.label },
        { v: summary.tbPlan },
        { v: summary.tbStockLg },
        { v: summary.tbNg },
        { v: summary.tbNetToDeliver },
        { v: summary.tbDelivered },
        { v: summary.tbGap },
        { v: `${summary.tbProgressPct}%` },
        { v: STATUS_META[summary.tbStatus].label },
      ]),
    );
    lines.push(
      rowToCsv([
        { v: "TD + TB" },
        { v: "รวม Tub/Drum" },
        { v: summary.totalPlan },
        { v: summary.totalStockLg },
        { v: summary.totalNg },
        { v: summary.totalNetToDeliver },
        { v: summary.totalDelivered },
        { v: summary.totalGap },
        { v: `${summary.totalProgressPct}%` },
        { v: STATUS_META[summary.overallStatus].label },
      ]),
    );
  }
  lines.push("");

  lines.push(rowToCsv([{ v: `บันทึกรอบรถส่งงาน (${laneLabel(lane)})` }]));
  if (isMotor) {
    lines.push(
      rowToCsv([
        { v: "เที่ยวที่" },
        { v: "ทะเบียนรถ" },
        { v: "ชื่อพนักงานขับรถ" },
        { v: `Motor (${PARTS.MOTOR.code})` },
        { v: "รวมจำนวน /เที่ยว" },
        { v: "Gap Motor" },
        { v: "เวลารถออก" },
        { v: "สถานะเที่ยว" },
        { v: "หมายเหตุ" },
        { v: "เวลาบันทึก (ICT)" },
      ]),
    );
  } else {
    lines.push(
      rowToCsv([
        { v: "เที่ยวที่" },
        { v: "ทะเบียนรถ" },
        { v: "ชื่อพนักงานขับรถ" },
        { v: `TD (${PARTS.TD.code})` },
        { v: `TB (${PARTS.TB.code})` },
        { v: "รวมจำนวน /เที่ยว" },
        { v: "Gap TD" },
        { v: "Gap TB" },
        { v: "เวลารถออก" },
        { v: "สถานะเที่ยว" },
        { v: "หมายเหตุ" },
        { v: "เวลาบันทึก (ICT)" },
      ]),
    );
  }

  if (trips.length === 0) {
    lines.push(rowToCsv([{ v: "ยังไม่มีรายการบันทึกการส่งในวันนี้" }]));
  } else if (isMotor) {
    for (const trip of trips) {
      lines.push(
        rowToCsv([
          { v: trip.tripNumber },
          { v: trip.truckId === null ? "ไม่ระบุรถ" : trip.licensePlate, text: true },
          { v: trip.truckId === null ? "ไม่ระบุรถ" : trip.driverName, text: true },
          { v: trip.motorQty },
          { v: trip.totalQty },
          { v: trip.runningGapMotor },
          { v: trip.departureTime || formatBangkokTime(trip.createdAt).slice(0, 5), text: true },
          { v: STATUS_META[trip.status].label },
          { v: trip.note, text: true },
          { v: formatBangkokTime(trip.createdAt) },
        ]),
      );
    }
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
          { v: trip.runningGapTd },
          { v: trip.runningGapTb },
          { v: trip.departureTime || formatBangkokTime(trip.createdAt).slice(0, 5), text: true },
          { v: STATUS_META[trip.status].label },
          { v: trip.note, text: true },
          { v: formatBangkokTime(trip.createdAt) },
        ]),
      );
    }
  }
  lines.push("");

  lines.push(
    rowToCsv([{ v: `สรุปรายคันรถขนส่ง (${summary.truckStatusCounts.total} คัน · ${laneLabel(lane)})` }]),
  );
  if (isMotor) {
    lines.push(
      rowToCsv([
        { v: "ลำดับ" },
        { v: "ทะเบียนรถ" },
        { v: "ชื่อพนักงานขับรถ" },
        { v: "จำนวนเที่ยว" },
        { v: `Motor (${PARTS.MOTOR.code})` },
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
          { v: item.motorDelivered },
          { v: item.totalDelivered },
          { v: STATUS_META[item.status].label },
        ]),
      );
    }
  } else {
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
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
