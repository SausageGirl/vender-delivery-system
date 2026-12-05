"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Save, X } from "lucide-react";
import { PARTS, STATUS_META } from "@/lib/constants";
import { isMotorTrip } from "@/lib/lanes";
import type { DeliveryStatus, DeliveryTrip, Truck } from "@/lib/types";

interface EditTripModalProps {
  trip: DeliveryTrip | null;
  trucks: Truck[];
  saving: boolean;
  onClose: () => void;
  onSave: (
    tripId: number,
    payload: {
      truckId: number | null;
      tdQty: number;
      tbQty: number;
      motorQty: number;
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
  const [truckId, setTruckId] = useState<number | null>(1);
  const [tdInput, setTdInput] = useState<string>("0");
  const [tbInput, setTbInput] = useState<string>("0");
  const [motorInput, setMotorInput] = useState<string>("0");
  const [departureTime, setDepartureTime] = useState<string>("");
  const [status, setStatus] = useState<DeliveryStatus>("completed");
  const [note, setNote] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!trip) return;
    setTruckId(trip.truckId);
    setTdInput(String(trip.tdQty));
    setTbInput(String(trip.tbQty));
    setMotorInput(String(trip.motorQty));
    setDepartureTime(trip.departureTime || "");
    setStatus(trip.status);
    setNote(trip.note);
    setLocalError(null);
  }, [trip]);

  if (!trip) return null;

  const isMotor = isMotorTrip(trip);
  const laneTrucks = trucks.filter((t) =>
    isMotor ? t.lane === "motor" : t.lane === "tub",
  );

  const tdQty = isMotor
    ? 0
    : tdInput === ""
      ? 0
      : Number.parseInt(tdInput, 10);
  const tbQty = isMotor
    ? 0
    : tbInput === ""
      ? 0
      : Number.parseInt(tbInput, 10);
  const motorQty = isMotor
    ? motorInput === ""
      ? 0
      : Number.parseInt(motorInput, 10)
    : 0;
  const isInvalidNum = isMotor
    ? Number.isNaN(motorQty) || motorQty < 0
    : Number.isNaN(tdQty) || Number.isNaN(tbQty) || tdQty < 0 || tbQty < 0;
  const total = isInvalidNum ? 0 : tdQty + tbQty + motorQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalidNum) {
      setLocalError("กรุณากรอกจำนวนเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (!isMotor && tdQty + tbQty > 0 && truckId === null) {
      setLocalError("เที่ยว Tub/Drum ต้องเลือกรถขนส่ง");
      return;
    }
    if (isMotor && motorQty <= 0) {
      setLocalError("กรุณากรอกจำนวน Motor");
      return;
    }
    setLocalError(null);
    await onSave(trip.id, {
      truckId,
      tdQty,
      tbQty,
      motorQty,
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
              {isMotor ? "Motor" : "Tub / Drum"} • วันที่ {trip.deliveryDate}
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
              {isMotor ? "รถขนส่ง Motor / ไม่ระบุรถ" : "รถขนส่ง Tub/Drum"}
            </label>
            <select
              value={truckId === null ? "none" : String(truckId)}
              onChange={(e) =>
                setTruckId(e.target.value === "none" ? null : Number(e.target.value))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {isMotor && <option value="none">ไม่ระบุรถ</option>}
              {laneTrucks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.driverName} {t.licensePlate}
                </option>
              ))}
            </select>
          </div>

          {isMotor ? (
            <div>
              <label className="block text-xs font-semibold text-teal-800 mb-1">
                Motor ({PARTS.MOTOR.code}) — ชิ้น
              </label>
              <input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={motorInput}
                onChange={(e) => setMotorInput(e.target.value)}
                className="w-full rounded-lg border border-teal-300 bg-teal-50/40 px-3 py-2 text-base font-bold tabular-nums text-teal-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <p className="mt-0.5 text-[10px] text-teal-700">
                จำนวนชิ้นเท่านั้น · ไม่นับรถคาท
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {PARTS.TD.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={tdInput}
                  onChange={(e) => setTdInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {PARTS.TB.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={tbInput}
                  onChange={(e) => setTbInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums text-slate-700">
            รวมเที่ยวนี้: {total.toLocaleString()} ชิ้น
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เวลารถออก
              </label>
              <input
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                สถานะ
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DeliveryStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              หมายเหตุ
            </label>
            <input
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {localError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {localError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? "กำลังบันทึก..." : "บันทึก"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
