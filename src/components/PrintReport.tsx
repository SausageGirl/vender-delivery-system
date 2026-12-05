"use client";

import {
  formatBangkokDateTime,
  formatBangkokTime,
  formatSignedGap,
  formatThaiDate,
} from "@/lib/calculations";
import { PARTS, STATUS_META } from "@/lib/constants";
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
            Delivery part for D1 Dryer Line
          </p>
          <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Daily delivery report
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
      <div className="grid grid-cols-6 gap-2 mb-4 print-avoid-break">
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">Total Plan</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {summary.totalPlan.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">Stock LG</p>
          <p className="text-lg font-extrabold tabular-nums text-violet-700 mt-0.5">
            {summary.totalStockLg.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-orange-700 font-semibold">NG (งานเสีย)</p>
          <p className="text-lg font-extrabold tabular-nums text-orange-700 mt-0.5">
            {summary.totalNg > 0 ? `-${summary.totalNg.toLocaleString()}` : "0"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-amber-800 font-semibold">ต้องส่งเพิ่ม</p>
          <p className="mt-0.5 text-[10px] font-bold tabular-nums text-slate-700">
            Tub/Drum {(summary.tdNetToDeliver + summary.tbNetToDeliver).toLocaleString()}
          </p>
          <p className="text-[10px] font-bold tabular-nums text-teal-700">
            Motor {summary.motorNetToDeliver.toLocaleString()}
          </p>
          <p className="text-sm font-extrabold tabular-nums text-amber-800 mt-0.5">
            รวม {summary.totalNetToDeliver.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">
            ส่งแล้ว ({summary.totalTrips} เที่ยว)
          </p>
          <p className="mt-0.5 text-[10px] font-bold tabular-nums text-slate-700">
            Tub/Drum {(summary.tdDelivered + summary.tbDelivered).toLocaleString()}
          </p>
          <p className="text-[10px] font-bold tabular-nums text-teal-700">
            Motor {summary.motorDelivered.toLocaleString()}
          </p>
          <p className="text-sm font-extrabold tabular-nums text-blue-700 mt-0.5">
            รวม {summary.totalDelivered.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">Gap คงเหลือ</p>
          <p
            className={`mt-0.5 text-[10px] font-bold tabular-nums ${
              summary.tdGap + summary.tbGap >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            Tub/Drum {formatSignedGap(summary.tdGap + summary.tbGap)}
          </p>
          <p
            className={`text-[10px] font-bold tabular-nums ${
              summary.motorGap >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            Motor {formatSignedGap(summary.motorGap)}
          </p>
          <p
            className={`text-sm font-extrabold tabular-nums mt-0.5 ${
              summary.totalGap >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            รวม {formatSignedGap(summary.totalGap)}
          </p>
        </div>
      </div>

      {/* Part Summary Table */}
      <div className="mb-5 print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          1. สรุปยอดแยกตามรุ่น (Total Plan, Stock LG, NG งานเสีย และ Gap)
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                Part No.
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">
                รุ่น
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                Total Plan
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                Stock LG
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right text-orange-700">
                NG (−)
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                ต้องส่งเพิ่ม
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                ส่งแล้วจำนวน
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                Gap
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">
                สถานะ
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr>
              <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold">
                {PARTS.TD.code}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                {PARTS.TD.label}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.tdPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-violet-700">
                {summary.tdStockLg.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-orange-700">
                {summary.tdNg > 0 ? `-${summary.tdNg.toLocaleString()}` : "0"}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.tdNetToDeliver.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                {summary.tdDelivered.toLocaleString()}
              </td>
              <td
                className={`border border-slate-300 px-2 py-1.5 text-right font-bold ${
                  summary.tdGap >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatSignedGap(summary.tdGap)}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {STATUS_META[summary.tdStatus].label}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold">
                {PARTS.TB.code}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                {PARTS.TB.label}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.tbPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-violet-700">
                {summary.tbStockLg.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-orange-700">
                {summary.tbNg > 0 ? `-${summary.tbNg.toLocaleString()}` : "0"}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.tbNetToDeliver.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                {summary.tbDelivered.toLocaleString()}
              </td>
              <td
                className={`border border-slate-300 px-2 py-1.5 text-right font-bold ${
                  summary.tbGap >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatSignedGap(summary.tbGap)}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {STATUS_META[summary.tbStatus].label}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold">
                {PARTS.MOTOR.code}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                Motor
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.motorPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-violet-700">
                {summary.motorStockLg.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold text-orange-700">
                {summary.motorNg > 0 ? `-${summary.motorNg.toLocaleString()}` : "0"}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.motorNetToDeliver.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                {summary.motorDelivered.toLocaleString()}
              </td>
              <td
                className={`border border-slate-300 px-2 py-1.5 text-right font-bold ${
                  summary.motorGap >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatSignedGap(summary.motorGap)}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {STATUS_META[summary.motorStatus].label}
              </td>
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td className="border border-slate-300 px-2 py-1.5" colSpan={2}>
                รวมทั้งหมด (TD + TB + Motor)
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.totalPlan.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right text-violet-700">
                {summary.totalStockLg.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right text-orange-700">
                {summary.totalNg > 0 ? `-${summary.totalNg.toLocaleString()}` : "0"}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.totalNetToDeliver.toLocaleString()}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">
                {summary.totalDelivered.toLocaleString()}
              </td>
              <td
                className={`border border-slate-300 px-2 py-1.5 text-right ${
                  summary.totalGap >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatSignedGap(summary.totalGap)}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {STATUS_META[summary.overallStatus].label}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Trip Log */}
      <div className="mb-5">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          2. บันทึกรอบรถส่งงาน ({trips.length} เที่ยว)
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                เที่ยว
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-left">
                ทะเบียนรถ / ผู้ขับ
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                TD
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                TB
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                รวม
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                Gap TD
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                Gap TB
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                เวลาออก
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                สถานะ
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-left">
                หมายเหตุ
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {trips.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="border border-slate-300 px-2 py-3 text-center text-slate-500"
                >
                  ยังไม่มีรายการบันทึกการส่งในวันนี้
                </td>
              </tr>
            ) : (
              trips.map((trip) => (
                <tr key={trip.id}>
                  <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">
                    {trip.tripNumber}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 font-semibold">
                    {trip.driverName} {trip.licensePlate}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 text-right">
                    {trip.tdQty || ""}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 text-right">
                    {trip.tbQty || ""}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 text-right font-semibold">
                    {trip.totalQty}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1 text-right font-bold ${
                      trip.runningGapTd >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatSignedGap(trip.runningGapTd)}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1 text-right font-bold ${
                      trip.runningGapTb >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatSignedGap(trip.runningGapTb)}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 text-center">
                    {trip.departureTime || formatBangkokTime(trip.createdAt).slice(0, 5)}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 text-center">
                    {STATUS_META[trip.status].label}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1">
                    {trip.note || "-"}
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
