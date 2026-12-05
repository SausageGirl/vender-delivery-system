"use client";

import { formatSignedGap } from "@/lib/calculations";
import { PARTS } from "@/lib/constants";
import { scopeDailyData } from "@/lib/lanes";
import type { DailyDataResponse, DailySummary } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface MetricRow {
  key: string;
  label: string;
  sublabel: string;
  plan: number;
  delivered: number;
  needed: number;
  gap: number;
  progressPct: number;
  status: DailySummary["tdStatus"];
  accent: string;
}

function maxOf(...values: number[]): number {
  return Math.max(1, ...values.map((v) => Math.abs(v)));
}

function BarCluster({
  plan,
  delivered,
  needed,
  scaleMax,
}: {
  plan: number;
  delivered: number;
  needed: number;
  scaleMax: number;
}) {
  const bars = [
    { key: "plan", label: "Plan", value: plan, fill: "#0f172a", track: "#e2e8f0" },
    { key: "delivered", label: "ส่งแล้ว", value: delivered, fill: "#2563eb", track: "#dbeafe" },
    {
      key: "needed",
      label: "ต้องส่งเพิ่ม",
      value: needed,
      fill: "#d97706",
      track: "#fef3c7",
    },
  ] as const;

  return (
    <div className="space-y-2.5" role="img" aria-label="Plan vs ส่งแล้ว vs ต้องส่งเพิ่ม">
      {bars.map((bar) => {
        const widthPct = Math.min(100, (Math.abs(bar.value) / scaleMax) * 100);
        return (
          <div key={bar.key} className="grid grid-cols-[88px_1fr_64px] items-center gap-2">
            <span className="text-[11px] font-bold text-slate-600">{bar.label}</span>
            <div className="h-3.5 overflow-hidden rounded-full" style={{ background: bar.track }}>
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${widthPct}%`, background: bar.fill }}
              />
            </div>
            <span className="text-right text-xs font-extrabold tabular-nums text-slate-900">
              {bar.value.toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function GroupedColumnChart({
  rows,
  title,
}: {
  rows: MetricRow[];
  title: string;
}) {
  const scaleMax = maxOf(
    ...rows.flatMap((r) => [r.plan, r.delivered, r.needed]),
  );
  const chartH = 180;
  const chartPadTop = 16;
  const chartPadBottom = 36;
  const plotH = chartH - chartPadTop - chartPadBottom;
  const groupGap = 28;
  const barW = 18;
  const barGap = 6;
  const barsPerGroup = 3;
  const groupW = barsPerGroup * barW + (barsPerGroup - 1) * barGap;
  const width = Math.max(320, rows.length * (groupW + groupGap) + 40);

  const series = [
    { key: "plan", label: "Plan", color: "#0f172a", get: (r: MetricRow) => r.plan },
    {
      key: "delivered",
      label: "ส่งแล้ว",
      color: "#2563eb",
      get: (r: MetricRow) => r.delivered,
    },
    {
      key: "needed",
      label: "ต้องส่งเพิ่ม",
      color: "#d97706",
      get: (r: MetricRow) => r.needed,
    },
  ] as const;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${chartH}`}
        className="w-full min-w-[320px] h-auto"
        role="img"
        aria-label={title}
      >
        {[0.25, 0.5, 0.75, 1].map((t) => {
          const y = chartPadTop + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={24}
                x2={width - 8}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text
                x={20}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400"
                fontSize={9}
                fontWeight={600}
              >
                {Math.round(scaleMax * t).toLocaleString()}
              </text>
            </g>
          );
        })}

        {rows.map((row, gi) => {
          const gx = 36 + gi * (groupW + groupGap);
          return (
            <g key={row.key}>
              {series.map((s, bi) => {
                const value = s.get(row);
                const h = (Math.abs(value) / scaleMax) * plotH;
                const x = gx + bi * (barW + barGap);
                const y = chartPadTop + plotH - h;
                return (
                  <rect
                    key={s.key}
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(h, value > 0 ? 2 : 0)}
                    rx={4}
                    fill={s.color}
                  />
                );
              })}
              <text
                x={gx + groupW / 2}
                y={chartH - 14}
                textAnchor="middle"
                className="fill-slate-700"
                fontSize={11}
                fontWeight={800}
              >
                {row.label}
              </text>
              <text
                x={gx + groupW / 2}
                y={chartH - 2}
                textAnchor="middle"
                className="fill-slate-400"
                fontSize={9}
                fontWeight={600}
              >
                {row.sublabel}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ background: s.color }}
            />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function LaneSection({
  title,
  badgeClass,
  rows,
  laneGap,
  laneNeeded,
  laneDelivered,
  lanePlan,
  overallStatus,
  progressPct,
}: {
  title: string;
  badgeClass: string;
  rows: MetricRow[];
  lanePlan: number;
  laneDelivered: number;
  laneNeeded: number;
  laneGap: number;
  overallStatus: DailySummary["overallStatus"];
  progressPct: number;
}) {
  const scaleMax = maxOf(
    ...rows.flatMap((r) => [r.plan, r.delivered, r.needed]),
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
            >
              แยกเลน · ไม่รวมกับเลนอื่น
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Plan vs ส่งแล้ว vs ต้องส่งเพิ่ม · Gap แสดงสถานะคงเหลือของเลนนี้เท่านั้น
          </p>
        </div>
        <StatusBadge status={overallStatus} />
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5 border-b border-slate-100">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
          <p className="text-[10px] font-bold text-slate-500">Total Plan</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
            {lanePlan.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2.5">
          <p className="text-[10px] font-bold text-blue-700">ส่งแล้ว</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-blue-700">
            {laneDelivered.toLocaleString()}
          </p>
          <p className="text-[10px] font-semibold text-slate-500 tabular-nums">
            ความคืบหน้า {progressPct}%
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2.5">
          <p className="text-[10px] font-bold text-amber-800">ต้องส่งเพิ่ม</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-amber-900">
            {laneNeeded.toLocaleString()}
          </p>
        </div>
        <div
          className={`rounded-xl border px-3 py-2.5 ${
            laneGap >= 0
              ? "border-emerald-200 bg-emerald-50/50"
              : "border-rose-200 bg-rose-50/50"
          }`}
        >
          <p className="text-[10px] font-bold text-slate-600">Gap</p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              laneGap >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatSignedGap(laneGap)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-4 lg:grid-cols-2 sm:p-5">
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-3">
            กราฟแท่งเปรียบเทียบ (ชิ้น)
          </h3>
          <GroupedColumnChart rows={rows} title={title} />
        </div>
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-slate-700">
            รายละเอียดรายรุ่น / แถบความคืบหน้า
          </h3>
          {rows.map((row) => (
            <div
              key={row.key}
              className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5"
            >
              <div className="mb-2.5 flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {row.label}{" "}
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      {row.sublabel}
                    </span>
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    Gap {formatSignedGap(row.gap)} · ความคืบหน้า {row.progressPct}%
                  </p>
                </div>
                <StatusBadge status={row.status} size="sm" />
              </div>
              <BarCluster
                plan={row.plan}
                delivered={row.delivered}
                needed={row.needed}
                scaleMax={scaleMax}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface SummaryGraphsPanelProps {
  data: DailyDataResponse;
}

export function SummaryGraphsPanel({ data }: SummaryGraphsPanelProps) {
  const tub = scopeDailyData(data, "tub");
  const motor = scopeDailyData(data, "motor");
  const tubSummary = tub.summary;
  const motorSummary = motor.summary;

  const tubRows: MetricRow[] = [
    {
      key: "td",
      label: PARTS.TD.label,
      sublabel: PARTS.TD.code,
      plan: tubSummary.tdPlan,
      delivered: tubSummary.tdDelivered,
      needed: tubSummary.tdNetToDeliver,
      gap: tubSummary.tdGap,
      progressPct: tubSummary.tdProgressPct,
      status: tubSummary.tdStatus,
      accent: "indigo",
    },
    {
      key: "tb",
      label: PARTS.TB.label,
      sublabel: PARTS.TB.code,
      plan: tubSummary.tbPlan,
      delivered: tubSummary.tbDelivered,
      needed: tubSummary.tbNetToDeliver,
      gap: tubSummary.tbGap,
      progressPct: tubSummary.tbProgressPct,
      status: tubSummary.tbStatus,
      accent: "cyan",
    },
    {
      key: "tub-total",
      label: "รวม Tub/Drum",
      sublabel: "TD + TB",
      plan: tubSummary.tdPlan + tubSummary.tbPlan,
      delivered: tubSummary.tdDelivered + tubSummary.tbDelivered,
      needed: tubSummary.tdNetToDeliver + tubSummary.tbNetToDeliver,
      gap: tubSummary.tdGap + tubSummary.tbGap,
      progressPct: tubSummary.totalProgressPct,
      status: tubSummary.overallStatus,
      accent: "slate",
    },
  ];

  const motorRows: MetricRow[] = [
    {
      key: "motor",
      label: "Motor",
      sublabel: PARTS.MOTOR.code,
      plan: motorSummary.motorPlan,
      delivered: motorSummary.motorDelivered,
      needed: motorSummary.motorNetToDeliver,
      gap: motorSummary.motorGap,
      progressPct: motorSummary.motorProgressPct,
      status: motorSummary.motorStatus,
      accent: "teal",
    },
  ];

  return (
    <div className="space-y-5" aria-label="สรุปสถานะส่งงานกราฟทั้งสองเลน">
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 sm:p-5 shadow-xs">
        <h2 className="text-sm font-bold tracking-tight">
          สรุป / Summary — สถานะส่งงานวันนี้
        </h2>
        <p className="mt-1 text-xs text-slate-300 max-w-3xl">
          กราฟแยกเลนชัดเจน: Tub/Drum และ Motor ไม่รวมยอดข้ามเลน
          ดู Plan · ส่งแล้ว · ต้องส่งเพิ่ม · Gap ของวันที่{" "}
          <span className="font-semibold text-white tabular-nums">{data.date}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold">
          <span className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-1">
            Tub/Drum Plan {(tubSummary.tdPlan + tubSummary.tbPlan).toLocaleString()}
          </span>
          <span className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-1">
            Motor Plan {motorSummary.motorPlan.toLocaleString()}
          </span>
          <span className="rounded-lg bg-blue-500/20 border border-blue-300/30 px-2.5 py-1 text-blue-100">
            ส่งแล้ว Tub {(tubSummary.tdDelivered + tubSummary.tbDelivered).toLocaleString()}
            {" · "}
            Motor {motorSummary.motorDelivered.toLocaleString()}
          </span>
        </div>
      </section>

      <LaneSection
        title="1. Tub / Drum"
        badgeClass="bg-blue-50 text-blue-700 border border-blue-100"
        rows={tubRows}
        lanePlan={tubSummary.tdPlan + tubSummary.tbPlan}
        laneDelivered={tubSummary.tdDelivered + tubSummary.tbDelivered}
        laneNeeded={tubSummary.tdNetToDeliver + tubSummary.tbNetToDeliver}
        laneGap={tubSummary.tdGap + tubSummary.tbGap}
        overallStatus={tubSummary.overallStatus}
        progressPct={tubSummary.totalProgressPct}
      />

      <LaneSection
        title="2. Motor"
        badgeClass="bg-teal-50 text-teal-700 border border-teal-100"
        rows={motorRows}
        lanePlan={motorSummary.motorPlan}
        laneDelivered={motorSummary.motorDelivered}
        laneNeeded={motorSummary.motorNetToDeliver}
        laneGap={motorSummary.motorGap}
        overallStatus={motorSummary.motorStatus}
        progressPct={motorSummary.motorProgressPct}
      />
    </div>
  );
}
