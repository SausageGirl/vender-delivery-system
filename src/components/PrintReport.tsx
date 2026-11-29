"use client";

import {
  formatBangkokDateTime,
  formatBangkokTime,
  formatThaiDate,
} from "@/lib/calculations";
import { PARTS, STATUS_META, TRUCK_CAPACITY } from "@/lib/constants";
import type { DailyDataResponse } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface PrintReportProps {
  data: DailyDataResponse;
}

export function PrintReport({ data }: PrintReportProps) {
  const { date, summary, trips } = data;

  return (
    <div className="print-only hidden bg-white text-slate-900 p-2">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3 mb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Delivery Tub / Drum Tracking System
          </p>
          <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
            รายงานสรุปยอดส่งถังประจำวัน
          </h1>
          <p className="text-sm font-semibold text-slate-700 mt-1">
            วันที่ส่งงาน: {formatThaiDate(date, "long")} ({date})
          </p>
        </div>
        <div className="text-right">
          <StatusBadge status={summary.overallStatus} size="lg" />
          <p className="text-xs text-slate-500 mt-2">
            พิมพ์เมื่อ: {formatBangkokDateTime(data.serverTime)}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-4 gap-3 mb-4 print-avoid-break">
        <div className="rounded-lg border border-slate-300 p-2.5">
          <p className="text-xs text-slate-500 font-semibold">Total Plan</p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {summary.totalPlan.toLocaleString()} ชิ้น
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2.5">
          <p className="text-xs text-slate-500 font-semibold">ยอดส่งจริงรวม</p>
          <p className="text-xl font-extrabold tabular-nums text-blue-700 mt-0.5">
            {summary.totalDelivered.toLocaleString()} ชิ้น
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2.5">
          <p className="text-xs text-slate-500 font-semibold">Gap คงเหลือ</p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {summary.totalGap.toLocaleString()} ชิ้น
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2.5">
          <p className="text-xs text-slate-500 font-semibold">
            เที่ยวส่ง / สถานะรถ (11 คัน)
          </p>
          <p className="text-sm font-bold tabular-nums mt-1">
            {summary.totalTrips} เที่ยว
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            ส่งจบ {summary.truckStatusCounts.completed} • ส่งอยู่{" "}
            {summary.truckStatusCounts.in_progress} • รอส่ง{" "}
            {summary.truckStatusCounts.waiting}
          </p>
        </div>
      </div>

      {/* Part Summary Table */}
      <div className="mb-5 print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          1. สรุปแผนและยอดส่งจริงแยกตามรุ่นชิ้นงาน
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                ประเภท / Part No.
              </th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                Total Plan
              </th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                ส่งจริงรวม
              </th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                Gap คงเหลือ
              </th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                ความคืบหน้า
              </th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-center">
                สถานะ
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                {PARTS.TD.fullLabel}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.tdPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                {summary.tdDelivered.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                {summary.tdGap.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.tdProgressPct}%
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                {STATUS_META[summary.tdStatus].label}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                {PARTS.TB.fullLabel}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.tbPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                {summary.tbDelivered.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                {summary.tbGap.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.tbProgressPct}%
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                {STATUS_META[summary.tbStatus].label}
              </td>
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td className="border border-slate-300 px-2.5 py-1.5">
                รวมทั้งหมด (TD + TB)
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.totalPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.totalDelivered.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.totalGap.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                {summary.totalProgressPct}%
              </td>
              <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                {STATUS_META[summary.overallStatus].label}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Trip Log */}
      <div className="mb-5">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          2. รายละเอียดการส่งรายเที่ยว ({trips.length} เที่ยว)
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-center">
                เที่ยวที่
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                ทะเบียนรถ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                พนักงานขับรถ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                TD
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                TB
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                รวม / {TRUCK_CAPACITY}
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">
                สถานะ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                หมายเหตุ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">
                เวลา
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {trips.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="border border-slate-300 px-2 py-3 text-center text-slate-500"
                >
                  ยังไม่มีรายการบันทึกการส่งในวันนี้
                </td>
              </tr>
            ) : (
              trips.map((trip) => (
                <tr key={trip.id}>
                  <td className="border border-slate-300 px-2 py-1 text-center font-bold">
                    {trip.tripNumber}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 font-semibold">
                    {trip.licensePlate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1">
                    {trip.driverName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-right">
                    {trip.tdQty}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-right">
                    {trip.tbQty}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-semibold">
                    {trip.totalQty} / {TRUCK_CAPACITY}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-center">
                    {STATUS_META[trip.status].label}
                  </td>
                  <td className="border border-slate-300 px-2 py-1">
                    {trip.note || "-"}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-center">
                    {formatBangkokTime(trip.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 11 Trucks Summary */}
      <div className="print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          3. สรุปสถานะรถขนส่งทั้งหมด ({summary.truckStatusCounts.total} คัน)
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1 text-center">
                #
              </th>
              <th className="border border-slate-300 px-2 py-1 text-left">
                ทะเบียนรถ
              </th>
              <th className="border border-slate-300 px-2 py-1 text-left">
                พนักงานขับรถ
              </th>
              <th className="border border-slate-300 px-2 py-1 text-right">
                เที่ยว
              </th>
              <th className="border border-slate-300 px-2 py-1 text-right">
                TD
              </th>
              <th className="border border-slate-300 px-2 py-1 text-right">
                TB
              </th>
              <th className="border border-slate-300 px-2 py-1 text-right">
                รวม (ชิ้น)
              </th>
              <th className="border border-slate-300 px-2 py-1 text-center">
                สถานะรถ
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {summary.truckSummaries.map((item) => (
              <tr key={item.truck.id}>
                <td className="border border-slate-300 px-2 py-1 text-center">
                  {item.truck.displayOrder}
                </td>
                <td className="border border-slate-300 px-2 py-1 font-semibold">
                  {item.truck.licensePlate}
                </td>
                <td className="border border-slate-300 px-2 py-1">
                  {item.truck.driverName}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-right">
                  {item.tripCount}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-right">
                  {item.tdDelivered}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-right">
                  {item.tbDelivered}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-right font-semibold">
                  {item.totalDelivered}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-center">
                  {STATUS_META[item.status].label}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
