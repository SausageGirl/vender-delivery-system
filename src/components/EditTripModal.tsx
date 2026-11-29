"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Save, X } from "lucide-react";
import { PARTS, STATUS_META, TRUCK_CAPACITY } from "@/lib/constants";
import type { DeliveryStatus, DeliveryTrip, Truck } from "@/lib/types";

interface EditTripModalProps {
  trip: DeliveryTrip | null;
  trucks: Truck[];
  saving: boolean;
  onClose: () => void;
  onSave: (
    tripId: number,
    payload: {
      truckId: number;
      tdQty: number;
      tbQty: number;
      departureTime: string;
      status: DeliveryStatus;
      note: string;
    },
  ) => Promise<void>;
}

const STATUSES: DeliveryStatus[] = ["waiting", "in_progress", "completed"];

export function EditTripModal({
  trip,
  trucks,
  saving,
  onClose,
  onSave,
}: EditTripModalProps) {
  const [truckId, setTruckId] = useState<number>(1);
  const [tdInput, setTdInput] = useState<string>("0");
  const [tbInput, setTbInput] = useState<string>("0");
  const [departureTime, setDepartureTime] = useState<string>("");
  const [status, setStatus] = useState<DeliveryStatus>("completed");
  const [note, setNote] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!trip) return;
    setTruckId(trip.truckId);
    setTdInput(String(trip.tdQty));
    setTbInput(String(trip.tbQty));
    setDepartureTime(trip.departureTime || "");
    setStatus(trip.status);
    setNote(trip.note);
    setLocalError(null);
  }, [trip]);

  if (!trip) return null;

  const tdQty = tdInput === "" ? 0 : Number.parseInt(tdInput, 10);
  const tbQty = tbInput === "" ? 0 : Number.parseInt(tbInput, 10);
  const isInvalidNum =
    Number.isNaN(tdQty) || Number.isNaN(tbQty) || tdQty < 0 || tbQty < 0;
  const total = isInvalidNum ? 0 : tdQty + tbQty;
  const remaining = TRUCK_CAPACITY - total;
  const overCapacity = !isInvalidNum && total > TRUCK_CAPACITY;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalidNum) {
      setLocalError("กรุณากรอกจำนวนเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (overCapacity) {
      setLocalError(
        `ยอดรวมต่อเที่ยว (${total} ชิ้น) เกินความจุรถสูงสุด ${TRUCK_CAPACITY} ชิ้น`,
      );
      return;
    }
    setLocalError(null);
    await onSave(trip.id, {
      truckId,
      tdQty,
      tbQty,
      departureTime,
      status,
      note,
    });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`แก้ไขเที่ยวที่ ${trip.tripNumber}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              แก้ไขรายการเที่ยวที่ {trip.tripNumber}
            </h3>
            <p className="text-xs text-slate-500">
              วันที่ {trip.deliveryDate} • ความจุสูงสุด {TRUCK_CAPACITY} ชิ้น/เที่ยว
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รถขนส่ง (พนักงานขับรถ — ทะเบียน)
            </label>
            <select
              value={truckId}
              onChange={(e) => setTruckId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {trucks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.driverName} {t.licensePlate}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {PARTS.TD.label} ({PARTS.TD.code})
              </label>
              <input
                type="number"
                min={0}
                max={TRUCK_CAPACITY}
                step={1}
                inputMode="numeric"
                value={tdInput}
                onChange={(e) => setTdInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {PARTS.TB.label} ({PARTS.TB.code})
              </label>
              <input
                type="number"
                min={0}
                max={TRUCK_CAPACITY}
                step={1}
                inputMode="numeric"
                value={tbInput}
                onChange={(e) => setTbInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              overCapacity
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <div className="flex items-center justify-between font-semibold tabular-nums">
              <span>
                บรรทุกรวม: {total} / {TRUCK_CAPACITY} ชิ้น
              </span>
              <span className={overCapacity ? "text-rose-700" : "text-emerald-700"}>
                {overCapacity
                  ? `เกินความจุ ${Math.abs(remaining)} ชิ้น`
                  : `เหลือความจุ ${remaining} ชิ้น`}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all ${
                  overCapacity
                    ? "bg-rose-500"
                    : total === TRUCK_CAPACITY
                      ? "bg-emerald-500"
                      : "bg-blue-500"
                }`}
                style={{
                  width: `${Math.min(100, (total / TRUCK_CAPACITY) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              สถานะเที่ยวรถ
            </label>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((st) => {
                const active = status === st;
                const activeClasses =
                  st === "completed"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : st === "in_progress"
                      ? "border-amber-500 bg-amber-50 text-amber-800"
                      : "border-rose-500 bg-rose-50 text-rose-800";
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? activeClasses
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {STATUS_META[st].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เวลารถออก
              </label>
              <input
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                หมายเหตุ (ถ้ามี)
              </label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น มี Small part, ส่งด่วน..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {localError && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving || overCapacity || isInvalidNum}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
