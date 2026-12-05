"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, PlusCircle, Truck as TruckIcon } from "lucide-react";
import { defaultTripStatus, getCurrentBangkokHHMM } from "@/lib/calculations";
import {
  MOTOR_QTY_SUGGESTIONS,
  PARTS,
  STATUS_META,
} from "@/lib/constants";
import type { DeliveryLane, DeliveryStatus, TruckDailySummary } from "@/lib/types";

interface TripFormCardProps {
  lane: DeliveryLane;
  nextTripNumber: number;
  truckSummaries: TruckDailySummary[];
  selectedTruckId: number | null;
  onSelectTruckId: (truckId: number | null) => void;
  focusSignal: number;
  submitting: boolean;
  onSubmit: (payload: {
    truckId: number | null;
    tdQty: number;
    tbQty: number;
    motorQty: number;
    departureTime: string;
    status: DeliveryStatus;
    note: string;
  }) => Promise<boolean>;
}

const STATUSES: DeliveryStatus[] = ["waiting", "in_progress", "completed"];

export function TripFormCard({
  lane,
  nextTripNumber,
  truckSummaries,
  selectedTruckId,
  onSelectTruckId,
  focusSignal,
  submitting,
  onSubmit,
}: TripFormCardProps) {
  const isMotor = lane === "motor";
  const [tdInput, setTdInput] = useState<string>("");
  const [tbInput, setTbInput] = useState<string>("");
  const [motorInput, setMotorInput] = useState<string>("");
  const [departureTime, setDepartureTime] = useState<string>(() =>
    getCurrentBangkokHHMM(),
  );
  const [status, setStatus] = useState<DeliveryStatus>("completed");
  const [statusTouched, setStatusTouched] = useState<boolean>(false);
  const [note, setNote] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSignal > 0) {
      qtyInputRef.current?.focus();
    }
  }, [focusSignal]);

  useEffect(() => {
    setTdInput("");
    setTbInput("");
    setMotorInput("");
    setNote("");
    setFormError(null);
    setStatusTouched(false);
    setStatus("completed");
    setDepartureTime(getCurrentBangkokHHMM());
  }, [lane]);

  const tdQty = isMotor
    ? 0
    : tdInput.trim() === ""
      ? 0
      : Number.parseInt(tdInput, 10);
  const tbQty = isMotor
    ? 0
    : tbInput.trim() === ""
      ? 0
      : Number.parseInt(tbInput, 10);
  const motorQty = isMotor
    ? motorInput.trim() === ""
      ? 0
      : Number.parseInt(motorInput, 10)
    : 0;
  const invalidNumbers = isMotor
    ? Number.isNaN(motorQty) || motorQty < 0
    : Number.isNaN(tdQty) || Number.isNaN(tbQty) || tdQty < 0 || tbQty < 0;
  const totalQty = invalidNumbers ? 0 : tdQty + tbQty + motorQty;
  const unspecifiedTruck = selectedTruckId === null;

  useEffect(() => {
    if (!statusTouched && !invalidNumbers) {
      setStatus(defaultTripStatus(tdQty, tbQty, motorQty));
    }
  }, [tdQty, tbQty, motorQty, invalidNumbers, statusTouched]);

  const applyTubPreset = (td: number, tb: number) => {
    setTdInput(td === 0 ? "" : String(td));
    setTbInput(tb === 0 ? "" : String(tb));
    setStatusTouched(false);
    setStatus(defaultTripStatus(td, tb, 0));
    setFormError(null);
    if (selectedTruckId === null) {
      onSelectTruckId(truckSummaries[0]?.truck.id ?? 1);
    }
  };

  const applyMotorPreset = (qty: number) => {
    setMotorInput(qty === 0 ? "" : String(qty));
    setStatusTouched(false);
    setStatus(defaultTripStatus(0, 0, qty));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidNumbers) {
      setFormError(
        isMotor
          ? "กรุณากรอกจำนวน Motor เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป"
          : "กรุณากรอกจำนวน TD / TB เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป",
      );
      return;
    }
    if (isMotor) {
      if (motorQty <= 0) {
        setFormError("กรุณากรอกจำนวน Motor (ชิ้น)");
        return;
      }
    } else {
      if (tdQty + tbQty <= 0) {
        setFormError("กรุณากรอกจำนวนอย่างน้อยหนึ่งรายการ (TD หรือ TB)");
        return;
      }
      if (selectedTruckId === null) {
        setFormError("กรุณาเลือกรถขนส่ง Tub/Drum");
        return;
      }
    }
    setFormError(null);
    const ok = await onSubmit({
      truckId: selectedTruckId,
      tdQty,
      tbQty,
      motorQty,
      departureTime,
      status,
      note,
    });
    if (ok) {
      setTdInput("");
      setTbInput("");
      setMotorInput("");
      setNote("");
      setDepartureTime(getCurrentBangkokHHMM());
      setStatusTouched(false);
      setStatus("completed");
    }
  };

  const submitLabel = submitting
    ? "กำลังบันทึก..."
    : `บันทึกเที่ยวที่ ${nextTripNumber}`;
  const submitClass = `flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold text-white shadow-md transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
    isMotor
      ? "bg-teal-600 hover:bg-teal-700"
      : "bg-blue-600 hover:bg-blue-700"
  }`;

  return (
    <section
      id="trip-entry-card"
      className="rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5 rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${
              isMotor ? "bg-teal-600" : "bg-blue-600"
            }`}
          >
            <TruckIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              บันทึกรอบส่ง — {isMotor ? "Motor" : "Tub/Drum"} (เที่ยวที่{" "}
              {nextTripNumber})
            </h2>
            <p className="text-xs text-slate-500">
              {isMotor
                ? "จำนวนชิ้น · ทะเบียน Motor หรือไม่ระบุรถ"
                : "TD / TB · ทะเบียนรถ Tub/Drum เท่านั้น"}
            </p>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${
            isMotor
              ? "bg-teal-50 border-teal-200 text-teal-700"
              : "bg-blue-50 border-blue-200 text-blue-700"
          }`}
        >
          เที่ยว #{nextTripNumber}
        </span>
      </div>

      <form
        id="trip-entry-form"
        onSubmit={handleSubmit}
        className="p-4 sm:p-5 space-y-4 pb-4 sm:pb-5"
      >
        <div>
          <label
            htmlFor="truck-select"
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            {isMotor
              ? "เลือกรถขนส่ง Motor หรือ ไม่ระบุรถ"
              : "เลือกรถขนส่ง (Tub/Drum)"}
          </label>
          <select
            id="truck-select"
            value={selectedTruckId === null ? "none" : String(selectedTruckId)}
            onChange={(e) => {
              const v = e.target.value;
              onSelectTruckId(v === "none" ? null : Number(v));
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            {isMotor && <option value="none">ไม่ระบุรถ</option>}
            {!isMotor && selectedTruckId === null && (
              <option value="none" disabled>
                — เลือกรถ —
              </option>
            )}
            {truckSummaries.map(({ truck, tripCount }) => (
              <option key={truck.id} value={truck.id}>
                {truck.driverName} {truck.licensePlate}
                {tripCount > 0 ? ` (วิ่งแล้ว ${tripCount} เที่ยว)` : ""}
              </option>
            ))}
          </select>

          <div className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto overscroll-contain sm:max-h-none">
            {isMotor && (
              <button
                type="button"
                onClick={() => onSelectTruckId(null)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  unspecifiedTruck
                    ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                    : "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-300 hover:bg-teal-100"
                }`}
              >
                ไม่ระบุรถ
              </button>
            )}
            {truckSummaries.map(({ truck, tripCount }) => {
              const isSelected = truck.id === selectedTruckId;
              return (
                <button
                  key={truck.id}
                  type="button"
                  onClick={() => onSelectTruckId(truck.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? isMotor
                        ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                        : "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span className="tabular-nums">{truck.licensePlate}</span>
                  {!isMotor && (
                    <span
                      className={
                        isSelected ? "text-blue-100" : "text-slate-500"
                      }
                    >
                      {truck.driverName.replace(/^นาย/, "")}
                    </span>
                  )}
                  {tripCount > 0 && (
                    <span
                      className={`ml-0.5 rounded px-1 text-[10px] tabular-nums ${
                        isSelected
                          ? isMotor
                            ? "bg-teal-500 text-white"
                            : "bg-blue-500 text-white"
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
          {isMotor && unspecifiedTruck && (
            <p className="mt-1.5 text-[11px] font-semibold text-teal-700">
              ไม่ระบุรถ — กรอกจำนวน Motor (ชิ้น) ในเที่ยวนี้
            </p>
          )}
          {!isMotor && (
            <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
              เฉพาะ 11 คัน Tub/Drum · ไม่มีทะเบียน Motor ในแท็บนี้
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-700">
              จำนวนที่ส่งในเที่ยวนี้ (ชิ้น)
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {isMotor ? (
                <>
                  {MOTOR_QTY_SUGGESTIONS.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => applyMotorPreset(qty)}
                      className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                    >
                      {qty}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyMotorPreset(0)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
                  >
                    ล้าง
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => applyTubPreset(72, 0)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    TD 72
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTubPreset(0, 72)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    TB 72
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTubPreset(36, 36)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    36/36
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTubPreset(0, 0)}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
                  >
                    ล้าง
                  </button>
                </>
              )}
            </div>
          </div>

          {isMotor ? (
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 focus-within:border-teal-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/15">
              <label
                htmlFor="motor-qty-input"
                className="block text-xs font-bold text-teal-800"
              >
                Motor{" "}
                <span className="font-mono text-[11px] font-medium text-teal-600">
                  {PARTS.MOTOR.code}
                </span>
              </label>
              <input
                ref={qtyInputRef}
                id="motor-qty-input"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={motorInput}
                onChange={(e) => {
                  setMotorInput(e.target.value);
                  setFormError(null);
                }}
                className="mt-1 w-full bg-transparent text-2xl font-extrabold tabular-nums text-teal-900 focus:outline-none"
              />
              <p className="mt-0.5 text-[10px] font-semibold text-teal-700">
                จำนวนชิ้น · แนะนำ 320 / 360 หรือพิมพ์เอง · ไม่นับรถคาท
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  ref={qtyInputRef}
                  id="td-qty-input"
                  type="number"
                  min={0}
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
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
            <span className="text-slate-700">
              รวมจำนวนเที่ยวนี้:{" "}
              <span className="text-sm font-extrabold text-slate-900">
                {totalQty.toLocaleString()} ชิ้น
              </span>
            </span>
            <span
              data-testid="trip-total-breakdown"
              className="text-slate-500 font-semibold"
            >
              {isMotor
                ? `Motor ${(invalidNumbers ? 0 : motorQty).toLocaleString()}`
                : `TD ${(invalidNumbers ? 0 : tdQty).toLocaleString()} • TB ${(invalidNumbers ? 0 : tbQty).toLocaleString()}`}
            </span>
          </div>
        </div>

        {/* Primary save — placed above status/time so it is never “below the fold” */}
        <button
          type="submit"
          data-testid="trip-submit-primary"
          disabled={submitting || invalidNumbers}
          className={submitClass}
        >
          <PlusCircle className="h-4 w-4" />
          <span>{submitLabel}</span>
        </button>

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

        {/* Footer save — second chance after status / time / note */}
        <button
          type="submit"
          data-testid="trip-submit-footer"
          disabled={submitting || invalidNumbers}
          className={submitClass}
        >
          <PlusCircle className="h-4 w-4" />
          <span>{submitLabel}</span>
        </button>
      </form>
    </section>
  );
}
