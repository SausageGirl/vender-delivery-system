"use client";

import {
  formatBangkokDateTime,
  formatBangkokTime,
  formatSignedGap,
  formatThaiDate,
} from "@/lib/calculations";
import { PARTS, STATUS_META } from "@/lib/constants";
import { laneLabel } from "@/lib/lanes";
import type { DailyDataResponse, DeliveryLane } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface PrintReportProps {
  data: DailyDataResponse;
  lane: DeliveryLane;
}

export function PrintReport({ data, lane }: PrintReportProps) {
  const { date, summary, trips } = data;
  const isMotor = lane === "motor";
  const stockLabel = isMotor ? "Begin stock" : "Stock LG";

  return (
    <div className="print-only hidden bg-white text-slate-900 p-2">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3 mb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Delivery part for D1 Dryer Line
          </p>
          <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Daily delivery report — {laneLabel(lane)}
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

      <div className="grid grid-cols-6 gap-2 mb-4 print-avoid-break">
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">Total Plan</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {summary.totalPlan.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">{stockLabel}</p>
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
          <p className="text-[11px] text-amber-800 font-semibold">
            {isMotor ? "ต้องส่งเพิ่ม" : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"}
          </p>
          <p className="text-lg font-extrabold tabular-nums text-amber-800 mt-0.5">
            {summary.totalNetToDeliver.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">
            ส่งแล้ว ({summary.totalTrips} เที่ยว)
          </p>
          <p className="text-lg font-extrabold tabular-nums text-blue-700 mt-0.5">
            {summary.totalDelivered.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 p-2">
          <p className="text-[11px] text-slate-500 font-semibold">Gap คงเหลือ</p>
          <p
            className={`text-lg font-extrabold tabular-nums mt-0.5 ${
              summary.totalGap >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatSignedGap(summary.totalGap)}
          </p>
        </div>
      </div>

      <div className="mb-5 print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          1. สรุปยอดแยกตามรุ่น ({laneLabel(lane)})
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Part No.</th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">รุ่น</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Total Plan</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">{stockLabel}</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right text-orange-700">NG (−)</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">
                {isMotor ? "ต้องส่งเพิ่ม" : "ต้องส่งเพิ่มสุทธิ (Plan-Stock LG-NG)"}
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">ส่งแล้วจำนวน</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Gap</th>
              <th className="border border-slate-300 px-2 py-1.5 text-center">สถานะ</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {isMotor ? (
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
            ) : (
              <>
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
                <tr className="bg-slate-50 font-bold">
                  <td className="border border-slate-300 px-2 py-1.5" colSpan={2}>
                    รวม Tub/Drum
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
              </>
            )}
          </tbody>
        </table>
      </div>

      <div className="mb-5">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          2. บันทึกรอบรถส่งงาน ({trips.length} เที่ยว · {laneLabel(lane)})
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">เที่ยว</th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-left">ทะเบียนรถ / ผู้ขับ</th>
              {isMotor ? (
                <th className="border border-slate-300 px-1.5 py-1.5 text-right">Motor</th>
              ) : (
                <>
                  <th className="border border-slate-300 px-1.5 py-1.5 text-right">TD</th>
                  <th className="border border-slate-300 px-1.5 py-1.5 text-right">TB</th>
                </>
              )}
              <th className="border border-slate-300 px-1.5 py-1.5 text-right">รวม</th>
              {isMotor ? (
                <th className="border border-slate-300 px-1.5 py-1.5 text-right">Gap Motor</th>
              ) : (
                <>
                  <th className="border border-slate-300 px-1.5 py-1.5 text-right">Gap TD</th>
                  <th className="border border-slate-300 px-1.5 py-1.5 text-right">Gap TB</th>
                </>
              )}
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">เวลาออก</th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">สถานะ</th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-left">หมายเหตุ</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {trips.length === 0 ? (
              <tr>
                <td
                  colSpan={isMotor ? 8 : 10}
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
                    {trip.truckId === null
                      ? "ไม่ระบุรถ"
                      : `${trip.driverName} ${trip.licensePlate}`}
                  </td>
                  {isMotor ? (
                    <td className="border border-slate-300 px-1.5 py-1 text-right">
                      {trip.motorQty || ""}
                    </td>
                  ) : (
                    <>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">
                        {trip.tdQty || ""}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">
                        {trip.tbQty || ""}
                      </td>
                    </>
                  )}
                  <td className="border border-slate-300 px-1.5 py-1 text-right font-semibold">
                    {trip.totalQty}
                  </td>
                  {isMotor ? (
                    <td
                      className={`border border-slate-300 px-1.5 py-1 text-right font-bold ${
                        trip.runningGapMotor >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {formatSignedGap(trip.runningGapMotor)}
                    </td>
                  ) : (
                    <>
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
                    </>
                  )}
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

      <div className="print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          3. สรุปสถานะรถขนส่ง ({summary.truckStatusCounts.total} คัน · {laneLabel(lane)})
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1 text-center">#</th>
              <th className="border border-slate-300 px-2 py-1 text-left">ทะเบียนรถ</th>
              <th className="border border-slate-300 px-2 py-1 text-left">พนักงานขับรถ</th>
              <th className="border border-slate-300 px-2 py-1 text-right">เที่ยว</th>
              {isMotor ? (
                <th className="border border-slate-300 px-2 py-1 text-right">Motor</th>
              ) : (
                <>
                  <th className="border border-slate-300 px-2 py-1 text-right">TD</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">TB</th>
                </>
              )}
              <th className="border border-slate-300 px-2 py-1 text-right">รวม (ชิ้น)</th>
              <th className="border border-slate-300 px-2 py-1 text-center">สถานะรถ</th>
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
                {isMotor ? (
                  <td className="border border-slate-300 px-2 py-1 text-right">
                    {item.motorDelivered}
                  </td>
                ) : (
                  <>
                    <td className="border border-slate-300 px-2 py-1 text-right">
                      {item.tdDelivered}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-right">
                      {item.tbDelivered}
                    </td>
                  </>
                )}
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
