import {
  formatBangkokDateTime,
  formatSignedGap,
  formatThaiDate,
} from "./calculations";
import { PARTS, STATUS_META } from "./constants";
import type { DailyDataResponse, DeliveryStatus } from "./types";

const FONT_STACK =
  '"Noto Sans Thai", "IBM Plex Sans Thai", "Sarabun", system-ui, -apple-system, sans-serif';

const STATUS_STYLE: Record<
  DeliveryStatus,
  { bg: string; text: string; border: string; dot: string }
> = {
  completed: {
    bg: "#dcfce7",
    text: "#065f46",
    border: "#86efac",
    dot: "#10b981",
  },
  in_progress: {
    bg: "#fef3c7",
    text: "#92400e",
    border: "#fcd34d",
    dot: "#f59e0b",
  },
  waiting: {
    bg: "#fee2e2",
    text: "#991b1b",
    border: "#fca5a5",
    dot: "#ef4444",
  },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStatusPill(
  ctx: CanvasRenderingContext2D,
  status: DeliveryStatus,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSize = 13,
) {
  const palette = STATUS_STYLE[status];
  const label = STATUS_META[status].label;

  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  const dotR = 4.5;
  ctx.beginPath();
  ctx.arc(x + 14, y + h / 2, dotR, 0, Math.PI * 2);
  ctx.fillStyle = palette.dot;
  ctx.fill();

  ctx.fillStyle = palette.text;
  ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 24, y + h / 2 + 0.5);
}

function formatNum(n: number): string {
  return n.toLocaleString("en-US");
}

export async function renderLineSummaryCanvas(
  canvas: HTMLCanvasElement,
  data: DailyDataResponse,
): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const logicalWidth = 640;
  // Extra height: taller split KPIs + Motor row in part table
  const logicalHeight = 860;
  const scale = 2;

  canvas.width = logicalWidth * scale;
  canvas.height = logicalHeight * scale;
  canvas.style.width = `${logicalWidth}px`;
  canvas.style.height = `${logicalHeight}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  const { summary, date } = data;
  const pad = 24;
  const innerW = logicalWidth - pad * 2;

  // Outer card background
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Main white surface with rounded corners
  roundRect(ctx, 12, 12, logicalWidth - 24, logicalHeight - 24, 20);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Header band (deep slate navy)
  ctx.save();
  roundRect(ctx, 12, 12, logicalWidth - 24, 134, 20);
  ctx.clip();
  const headerGrad = ctx.createLinearGradient(12, 12, logicalWidth - 12, 146);
  headerGrad.addColorStop(0, "#0f172a");
  headerGrad.addColorStop(1, "#1e293b");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(12, 12, logicalWidth - 24, 134);

  // Subtle top accent stripe by overall status
  ctx.fillStyle = STATUS_STYLE[summary.overallStatus].dot;
  ctx.fillRect(12, 12, logicalWidth - 24, 5);
  ctx.restore();

  // Flatten bottom corners of header band
  ctx.fillStyle = "#162135";
  ctx.fillRect(12, 126, logicalWidth - 24, 20);

  // Header title & date
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 11px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Delivery part for D1 Dryer Line", pad + 4, 30);

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 22px ${FONT_STACK}`;
  ctx.fillText("สรุปยอดส่งงานประจำวัน", pad + 4, 50);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = `600 14px ${FONT_STACK}`;
  ctx.fillText(formatThaiDate(date, "long"), pad + 4, 86);

  ctx.fillStyle = "#94a3b8";
  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.fillText(`วันที่ (ISO): ${date} • รวม Stock LG และหัก NG งานเสีย`, pad + 4, 110);

  // Overall status badge top-right
  drawStatusPill(
    ctx,
    summary.overallStatus,
    logicalWidth - pad - 100,
    48,
    96,
    36,
    15,
  );

  // Progress % label under badge
  ctx.fillStyle = "#cbd5e1";
  ctx.font = `700 13.5px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(
    `ความคืบหน้า ${summary.totalProgressPct}%`,
    logicalWidth - pad - 4,
    94,
  );

  // Section 1: 6 KPI boxes (Total Plan, Stock LG, NG, ต้องส่งเพิ่ม, ส่งแล้ว, Gap)
  const kpiY = 164;
  const kpiGap = 6;
  const kpiW = (innerW - kpiGap * 5) / 6;
  const kpiH = 118;
  const tubNet = summary.tdNetToDeliver + summary.tbNetToDeliver;
  const tubDel = summary.tdDelivered + summary.tbDelivered;
  const tubGap = summary.tdGap + summary.tbGap;

  const kpis: Array<{
    label: string;
    lines: Array<{ text: string; color: string; bold?: boolean }>;
    bg: string;
    border: string;
  }> = [
    {
      label: "Total Plan",
      lines: [
        { text: `Tub ${formatNum(summary.tdPlan + summary.tbPlan)}`, color: "#334155" },
        { text: `Motor ${formatNum(summary.motorPlan)}`, color: "#0f766e" },
        { text: `รวม ${formatNum(summary.totalPlan)}`, color: "#0f172a", bold: true },
      ],
      bg: "#f8fafc",
      border: "#e2e8f0",
    },
    {
      label: "Stock LG",
      lines: [
        { text: `Tub ${formatNum(summary.tdStockLg + summary.tbStockLg)}`, color: "#5b21b6" },
        { text: `Motor ${formatNum(summary.motorStockLg)}`, color: "#0f766e" },
        { text: `รวม ${formatNum(summary.totalStockLg)}`, color: "#6d28d9", bold: true },
      ],
      bg: "#f5f3ff",
      border: "#ddd6fe",
    },
    {
      label: "NG",
      lines: [
        {
          text: `Tub ${summary.tdNg + summary.tbNg > 0 ? `-${formatNum(summary.tdNg + summary.tbNg)}` : "0"}`,
          color: "#c2410c",
        },
        {
          text: `Motor ${summary.motorNg > 0 ? `-${formatNum(summary.motorNg)}` : "0"}`,
          color: "#0f766e",
        },
        {
          text: `รวม ${summary.totalNg > 0 ? `-${formatNum(summary.totalNg)}` : "0"}`,
          color: "#c2410c",
          bold: true,
        },
      ],
      bg: "#fff7ed",
      border: "#fed7aa",
    },
    {
      label: "ต้องส่งเพิ่ม",
      lines: [
        { text: `Tub/Drum ${formatNum(tubNet)}`, color: "#92400e" },
        { text: `Motor ${formatNum(summary.motorNetToDeliver)}`, color: "#0f766e" },
        { text: `รวม ${formatNum(summary.totalNetToDeliver)}`, color: "#b45309", bold: true },
      ],
      bg: "#fffbeb",
      border: "#fde68a",
    },
    {
      label: "ส่งแล้ว",
      lines: [
        { text: `Tub/Drum ${formatNum(tubDel)}`, color: "#1e40af" },
        { text: `Motor ${formatNum(summary.motorDelivered)}`, color: "#0f766e" },
        { text: `รวม ${formatNum(summary.totalDelivered)}`, color: "#1d4ed8", bold: true },
      ],
      bg: "#eff6ff",
      border: "#bfdbfe",
    },
    {
      label: "Gap คงเหลือ",
      lines: [
        {
          text: `Tub/Drum ${formatSignedGap(tubGap)}`,
          color: tubGap >= 0 ? "#047857" : "#b91c1c",
        },
        {
          text: `Motor ${formatSignedGap(summary.motorGap)}`,
          color: summary.motorGap >= 0 ? "#047857" : "#b91c1c",
        },
        {
          text: `รวม ${formatSignedGap(summary.totalGap)}`,
          color:
            summary.totalGap >= 0 && summary.totalPlan > 0 ? "#047857" : "#b91c1c",
          bold: true,
        },
      ],
      bg: summary.totalGap >= 0 && summary.totalPlan > 0 ? "#ecfdf5" : "#fef2f2",
      border: summary.totalGap >= 0 && summary.totalPlan > 0 ? "#a7f3d0" : "#fecaca",
    },
  ];

  kpis.forEach((k, i) => {
    const x = pad + i * (kpiW + kpiGap);
    roundRect(ctx, x, kpiY, kpiW, kpiH, 11);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = k.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = `700 10.5px ${FONT_STACK}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(k.label, x + 7, kpiY + 10);

    k.lines.forEach((line, li) => {
      ctx.fillStyle = line.color;
      ctx.font = `${line.bold ? "800" : "600"} ${line.bold ? 13 : 10.5}px ${FONT_STACK}`;
      ctx.fillText(line.text, x + 7, kpiY + 30 + li * 22);
    });
  });

  // Overall progress bar
  const barY = kpiY + kpiH + 14;
  roundRect(ctx, pad, barY, innerW, 12, 6);
  ctx.fillStyle = "#e2e8f0";
  ctx.fill();

  const clampedPct = Math.max(0, Math.min(100, summary.totalProgressPct));
  if (clampedPct > 0) {
    const fillW = Math.max(12, (innerW * clampedPct) / 100);
    roundRect(ctx, pad, barY, fillW, 12, 6);
    ctx.fillStyle = STATUS_STYLE[summary.overallStatus].dot;
    ctx.fill();
  }

  // Section 2: TD / TB Plan + Stock LG + NG + ต้องส่งเพิ่ม + Delivered + Gap Table
  const tableY = barY + 28;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 13.5px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    "สรุปยอดแยกตามรุ่น (Gap = Stock LG + ส่งแล้ว − NG − Total Plan)",
    pad,
    tableY,
  );

  const tblTop = tableY + 26;
  const tblH = 246; // header 38 + 4 rows × 52 (TD, TB, Motor, Total)
  roundRect(ctx, pad, tblTop, innerW, tblH, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Table header row
  ctx.save();
  roundRect(ctx, pad, tblTop, innerW, 38, 12);
  ctx.clip();
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(pad, tblTop, innerW, 38);
  ctx.restore();
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(pad + 1, tblTop + 26, innerW - 2, 12);

  const colPartX = pad + 10;
  const colPlanX = pad + 160;
  const colStockX = pad + 220;
  const colNgX = pad + 276;
  const colNeedX = pad + 344;
  const colActX = pad + 408;
  const colGapX = pad + 486;
  const colStatusX = pad + 502;

  ctx.fillStyle = "#475569";
  ctx.font = `700 11px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("รุ่น / Part No.", colPartX, tblTop + 19);
  ctx.textAlign = "right";
  ctx.fillText("Plan", colPlanX, tblTop + 19);
  ctx.fillText("Stock LG", colStockX, tblTop + 19);
  ctx.fillStyle = "#c2410c";
  ctx.fillText("NG (−)", colNgX, tblTop + 19);
  ctx.fillStyle = "#475569";
  ctx.fillText("ต้องส่งเพิ่ม", colNeedX, tblTop + 19);
  ctx.fillText("ส่งแล้ว", colActX, tblTop + 19);
  ctx.fillText("Gap", colGapX, tblTop + 19);
  ctx.textAlign = "center";
  ctx.fillText("สถานะ", colStatusX + 39, tblTop + 19);

  const rows: Array<{
    title: string;
    subtitle: string;
    plan: number;
    stockLg: number;
    ng: number;
    needed: number;
    delivered: number;
    gap: number;
    status: DeliveryStatus;
    isTotal?: boolean;
  }> = [
    {
      title: PARTS.TD.label,
      subtitle: PARTS.TD.code,
      plan: summary.tdPlan,
      stockLg: summary.tdStockLg,
      ng: summary.tdNg,
      needed: summary.tdNetToDeliver,
      delivered: summary.tdDelivered,
      gap: summary.tdGap,
      status: summary.tdStatus,
    },
    {
      title: PARTS.TB.label,
      subtitle: PARTS.TB.code,
      plan: summary.tbPlan,
      stockLg: summary.tbStockLg,
      ng: summary.tbNg,
      needed: summary.tbNetToDeliver,
      delivered: summary.tbDelivered,
      gap: summary.tbGap,
      status: summary.tbStatus,
    },
    {
      title: "Motor",
      subtitle: PARTS.MOTOR.code,
      plan: summary.motorPlan,
      stockLg: summary.motorStockLg,
      ng: summary.motorNg,
      needed: summary.motorNetToDeliver,
      delivered: summary.motorDelivered,
      gap: summary.motorGap,
      status: summary.motorStatus,
    },
    {
      title: "รวมทั้งหมด",
      subtitle: "TD + TB + Motor",
      plan: summary.totalPlan,
      stockLg: summary.totalStockLg,
      ng: summary.totalNg,
      needed: summary.totalNetToDeliver,
      delivered: summary.totalDelivered,
      gap: summary.totalGap,
      status: summary.overallStatus,
      isTotal: true,
    },
  ];

  rows.forEach((row, idx) => {
    const rTop = tblTop + 38 + idx * 52;
    if (row.isTotal) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(pad + 1, rTop, innerW - 2, 51);
    }
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, rTop);
    ctx.lineTo(pad + innerW, rTop);
    ctx.stroke();

    const midY = rTop + 26;
    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillText(row.title, colPartX, rTop + 18);

    ctx.fillStyle = "#64748b";
    ctx.font = `500 10px ${FONT_STACK}`;
    ctx.fillText(row.subtitle, colPartX, rTop + 36);

    ctx.textAlign = "right";
    ctx.fillStyle = "#334155";
    ctx.font = `${row.isTotal ? 700 : 600} 13px ${FONT_STACK}`;
    ctx.fillText(formatNum(row.plan), colPlanX, midY);

    ctx.fillStyle = "#6d28d9";
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillText(formatNum(row.stockLg), colStockX, midY);

    ctx.fillStyle = "#c2410c";
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillText(row.ng > 0 ? `-${formatNum(row.ng)}` : "0", colNgX, midY);

    ctx.fillStyle = "#334155";
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillText(formatNum(row.needed), colNeedX, midY);

    ctx.fillStyle = "#1d4ed8";
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillText(formatNum(row.delivered), colActX, midY);

    ctx.fillStyle =
      row.gap >= 0 && row.plan > 0
        ? "#059669"
        : row.gap < 0
          ? "#b91c1c"
          : "#334155";
    ctx.font = `800 13px ${FONT_STACK}`;
    ctx.fillText(formatSignedGap(row.gap), colGapX, midY);

    drawStatusPill(ctx, row.status, colStatusX + 2, rTop + 13, 74, 26, 11);
  });

  // Section 3: Trips & Truck Status Breakdown
  const fleetY = tblTop + tblH + 22;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `สรุปจำนวนเที่ยว และสถานะรถขนส่ง (${summary.truckStatusCounts.total} คัน)`,
    pad,
    fleetY,
  );

  const cardsY = fleetY + 26;
  const cardH = 84;
  const cardGap = 10;
  const cardW = (innerW - cardGap * 3) / 4;

  const statBoxes = [
    {
      label: "จำนวนเที่ยว",
      value: `${summary.totalTrips}`,
      unit: "เที่ยว",
      bg: "#f8fafc",
      border: "#cbd5e1",
      accent: "#334155",
      valColor: "#0f172a",
    },
    {
      label: "ส่งจบ",
      value: `${summary.truckStatusCounts.completed}`,
      unit: "คัน",
      bg: "#ecfdf5",
      border: "#86efac",
      accent: "#059669",
      valColor: "#065f46",
    },
    {
      label: "ส่งอยู่",
      value: `${summary.truckStatusCounts.in_progress}`,
      unit: "คัน",
      bg: "#fffbeb",
      border: "#fcd34d",
      accent: "#d97706",
      valColor: "#92400e",
    },
    {
      label: "รอส่ง",
      value: `${summary.truckStatusCounts.waiting}`,
      unit: "คัน",
      bg: "#fef2f2",
      border: "#fca5a5",
      accent: "#dc2626",
      valColor: "#991b1b",
    },
  ];

  statBoxes.forEach((box, idx) => {
    const bx = pad + idx * (cardW + cardGap);
    roundRect(ctx, bx, cardsY, cardW, cardH, 12);
    ctx.fillStyle = box.bg;
    ctx.fill();
    ctx.strokeStyle = box.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + 14, cardsY + 18, 4, 0, Math.PI * 2);
    ctx.fillStyle = box.accent;
    ctx.fill();

    ctx.fillStyle = box.valColor;
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(box.label, bx + 24, cardsY + 18);

    ctx.fillStyle = box.valColor;
    ctx.font = `800 28px ${FONT_STACK}`;
    ctx.textBaseline = "top";
    ctx.fillText(box.value, bx + 14, cardsY + 38);

    const vw = ctx.measureText(box.value).width;
    ctx.fillStyle = "#64748b";
    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.fillText(box.unit, bx + 18 + vw, cardsY + 51);
  });

  // Compact active trucks summary strip
  const activeY = cardsY + cardH + 16;
  const activeTrucks = summary.truckSummaries.filter((t) => t.tripCount > 0);
  roundRect(ctx, pad, activeY, innerW, 56, 10);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#475569";
  ctx.font = `700 11px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `รถที่ออกวิ่งแล้ววันนี้ (${activeTrucks.length}/${summary.truckStatusCounts.total} คัน):`,
    pad + 12,
    activeY + 10,
  );

  const truckSummaryLine =
    activeTrucks.length === 0
      ? "ยังไม่มีรถบันทึกเที่ยวส่งในวันนี้"
      : activeTrucks
          .slice(0, 6)
          .map(
            (t) =>
              `${t.truck.licensePlate} (${t.tripCount} เที่ยว: ${t.totalDelivered} ชิ้น)`,
          )
          .join(" • ") +
        (activeTrucks.length > 6 ? ` และอีก ${activeTrucks.length - 6} คัน` : "");

  ctx.fillStyle = "#0f172a";
  ctx.font = `500 11.5px ${FONT_STACK}`;
  let displayLine = truckSummaryLine;
  while (
    ctx.measureText(displayLine).width > innerW - 24 &&
    displayLine.length > 10
  ) {
    displayLine = `${displayLine.slice(0, -4)}...`;
  }
  ctx.fillText(displayLine, pad + 12, activeY + 31);

  // Footer
  const footerY = logicalHeight - 40;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, footerY - 10);
  ctx.lineTo(logicalWidth - pad, footerY - 10);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = `500 11px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Delivery part for D1 Dryer Line", pad, footerY);

  ctx.textAlign = "right";
  ctx.fillText(
    `อัปเดต: ${formatBangkokDateTime(data.serverTime)}`,
    logicalWidth - pad,
    footerY,
  );

  ctx.restore();
}
