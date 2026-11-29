"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, PlusCircle, Truck as TruckIcon } from "lucide-react";
import { defaultTripStatus, getCurrentBangkokHHMM } from "@/lib/calculations";
import { PARTS, STATUS_META, TRUCK_CAPACITY } from "@/lib/constants";
import type { DeliveryStatus, TruckDailySummary } from "@/lib/types";

interface TripFormCardProps {
  nextTripNumber: number;
  truckSummaries: TruckDailySummary[];
  selectedTruckId: number;
  onSelectTruckId: (truckId: number) => void;
  focusSignal: number;
  submitting: boolean;
  onSubmit: (payload: {
    truckId: number;
    tdQty: number;
    tbQty: number;
    departureTime: string;
    status: DeliveryStatus;
    note: string;
  }) => Promise<boolean>;
}

const STATUSES: DeliveryStatus[] = ["waiting", "in_progress", "completed"];

export function TripFormCard({
  nextTripNumber,
  truckSummaries,
  selectedTruckId,
  onSelectTruckId,
  focusSignal,
  submitting,
  onSubmit,
}: TripFormCardProps) {
  const [tdInput, setTdInput] = useState<string>("");
  const [tbInput, setTbInput] = useState<string>("");
  const [departureTime, setDepartureTime] = useState<string>(() =>
    getCurrentBangkokHHMM(),
  );
  const [status, setStatus] = useState<DeliveryStatus>("completed");
  const [statusTouched, setStatusTouched] = useState<boolean>(false);
  const [note, setNote] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const tdInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSignal > 0) {
      tdInputRef.current?.focus();
    }
  }, [focusSignal]);

  const tdQty = tdInput.trim() === "" ? 0 : Number.parseInt(tdInput, 10);
  const tbQty = tbInput.trim() === "" ? 0 : Number.parseInt(tbInput, 10);
  const invalidNumbers =
    Number.isNaN(tdQty) || Number.isNaN(tbQty) || tdQty < 0 || tbQty < 0;
  const totalQty = invalidNumbers ? 0 : tdQty + tbQty;
  const remaining = TRUCK_CAPACITY - totalQty;
  const overCapacity = !invalidNumbers && totalQty > TRUCK_CAPACITY;

  useEffect(() => {
    if (!statusTouched && !invalidNumbers) {
      setStatus(defaultTripStatus(tdQty, tbQty));
    }
  }, [tdQty, tbQty, invalidNumbers, statusTouched]);

  const applyPreset = (td: number, tb: number) => {
    setTdInput(td === 0 ? "" : String(td));
    setTbInput(tb === 0 ? "" : String(tb));
    setStatusTouched(false);
    setStatus(defaultTripStatus(td, tb));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidNumbers) {
      setFormError("กรุณากรอกจำนวน TD และ TB เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (overCapacity) {
      setFormError(
        `ยอดรวมต่อเที่ยว (${totalQty} ชิ้น) เกินความจุรถสูงสุด ${TRUCK_CAPACITY} ชิ้น`,
      );
      return;
    }
    setFormError(null);
    const ok = await onSubmit({
      truckId: selectedTruckId,
      tdQty,
      tbQty,
      departureTime,
      status,
      note,
    });
    if (ok) {
      setTdInput("");
      setTbInput("");
      setNote("");
      setDepartureTime(getCurrentBangkokHHMM());
      setStatusTouched(false);
      setStatus("completed");
    }
  };

  return (
    <section
      id="trip-entry-card"
      className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <TruckIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              บันทึกรอบรถส่งงาน (เที่ยวที่ {nextTripNumber})
            </h2>
            <p className="text-xs text-slate-500">
              แต่ละเที่ยวส่งรวม TD + TB ได้ไม่เกิน {TRUCK_CAPACITY} ชิ้น
            </p>
          </div>
        </div>
        <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-blue-700 tabular-nums">
          เที่ยว #{nextTripNumber}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
        {/* Fast Truck Selector */}
        <div>
          <label
            htmlFor="truck-select"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            เลือกรถขนส่ง (11 คัน — เลือกซ้ำหลายเที่ยวได้)
          </label>
          <select
            id="truck-select"
            value={selectedTruckId}
            onChange={(e) => onSelectTruckId(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            {truckSummaries.map(({ truck, tripCount }) => (
              <option key={truck.id} value={truck.id}>
                {truck.driverName} {truck.licensePlate}
                {tripCount > 0 ? ` (วิ่งแล้ว ${tripCount} เที่ยว)` : ""}
              </option>
            ))}
          </select>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {truckSummaries.map(({ truck, tripCount }) => {
              const isSelected = truck.id === selectedTruckId;
              return (
                <button
                  key={truck.id}
                  type="button"
                  onClick={() => onSelectTruckId(truck.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span className="tabular-nums">{truck.licensePlate}</span>
                  <span className={isSelected ? "text-blue-100" : "text-slate-500"}>
                    {truck.driverName.replace(/^นาย/, "")}
                  </span>
                  {tripCount > 0 && (
                    <span
                      className={`ml-0.5 rounded px-1 text-[10px] tabular-nums ${
                        isSelected
                          ? "bg-blue-500 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {tripCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* TD / TB Quantity Inputs */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-700">
              จำนวนที่ส่งในเที่ยวนี้ (ชิ้น)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => applyPreset(72, 0)}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                TD 72
              </button>
              <button
                type="button"
                onClick={() => applyPreset(0, 72)}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                TB 72
              </button>
              <button
                type="button"
                onClick={() => applyPreset(36, 36)}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                36/36
              </button>
              <button
                type="button"
                onClick={() => applyPreset(0, 0)}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                ล้าง
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
              <label
                htmlFor="td-qty-input"
                className="block text-xs font-bold text-slate-700"
              >
                {PARTS.TD.label}{" "}
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  {PARTS.TD.code}
                </span>
              </label>
              <input
                ref={tdInputRef}
                id="td-qty-input"
                type="number"
                min={0}
                max={TRUCK_CAPACITY}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={tdInput}
                onChange={(e) => {
                  setTdInput(e.target.value);
                  setFormError(null);
                }}
                className="mt-1 w-full bg-transparent text-2xl font-extrabold tabular-nums text-slate-900 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
              <label
                htmlFor="tb-qty-input"
                className="block text-xs font-bold text-slate-700"
              >
                {PARTS.TB.label}{" "}
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  {PARTS.TB.code}
                </span>
              </label>
              <input
                id="tb-qty-input"
                type="number"
                min={0}
                max={TRUCK_CAPACITY}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={tbInput}
                onChange={(e) => {
                  setTbInput(e.target.value);
                  setFormError(null);
                }}
                className="mt-1 w-full bg-transparent text-2xl font-extrabold tabular-nums text-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Live Remaining Capacity Meter */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
            overCapacity
              ? "border-rose-300 bg-rose-50"
              : totalQty === TRUCK_CAPACITY
                ? "border-emerald-300 bg-emerald-50/70"
                : "border-slate-200 bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold tabular-nums">
            <span className={overCapacity ? "text-rose-800" : "text-slate-700"}>
              บรรทุกรวม: {totalQty} / {TRUCK_CAPACITY} ชิ้น
            </span>
            <span
              data-testid="capacity-remaining"
              className={
                overCapacity
                  ? "text-rose-700"
                  : remaining === 0
                    ? "text-emerald-700"
                    : "text-blue-700"
              }
            >
              {overCapacity
                ? `เกินความจุ ${Math.abs(remaining)} ชิ้น!`
                : `เหลือความจุ ${remaining} ชิ้น`}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-150 ${
                overCapacity
                  ? "bg-rose-500"
                  : totalQty === TRUCK_CAPACITY
                    ? "bg-emerald-500"
                    : "bg-blue-600"
              }`}
              style={{
                width: `${Math.min(100, (totalQty / TRUCK_CAPACITY) * 100)}%`,
              }}
            />
          </div>
        </div>

        {/* Trip Status Selector */}
        <div>
          <span className="block text-xs font-bold text-slate-700 mb-1.5">
            สถานะเที่ยวรถ
          </span>
          <div className="grid grid-cols-3 gap-2">
            {STATUSES.map((st) => {
              const active = status === st;
              const style =
                st === "completed"
                  ? active
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100"
                  : st === "in_progress"
                    ? active
                      ? "border-amber-500 bg-amber-500 text-white"
                      : "border-amber-200 bg-amber-50/60 text-amber-800 hover:bg-amber-100"
                    : active
                      ? "border-rose-600 bg-rose-600 text-white"
                      : "border-rose-200 bg-rose-50/60 text-rose-800 hover:bg-rose-100";
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatus(st);
                    setStatusTouched(true);
                  }}
                  className={`rounded-xl border py-2 text-xs font-bold transition-colors cursor-pointer ${style}`}
                >
                  {STATUS_META[st].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Departure Time + Note */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="departure-time-input"
              className="flex items-center gap-1 text-xs font-bold text-slate-700 mb-1"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>เวลารถออก</span>
            </label>
            <input
              id="departure-time-input"
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="trip-note-input"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              หมายเหตุ (ไม่บังคับ)
            </label>
            <input
              id="trip-note-input"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น มี Small part, รอบเช้า..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || overCapacity || invalidNumbers}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>
            {submitting
              ? "กำลังบันทึก..."
              : `บันทึกเที่ยวที่ ${nextTripNumber}`}
          </span>
        </button>
      </form>
    </section>
  );
}
