import assert from "node:assert/strict";
import test from "node:test";
import {
  attachRunningGaps,
  buildCsvExportFilename,
  buildLineSummaryFilename,
  buildPrintReportTitle,
  cartsToPcs,
  computeDailySummary,
  computeMotorDailySummary,
  defaultTripStatus,
  formatBangkokCompactHHmm,
  formatCarts,
  nextTripStatus,
  pcsToCarts,
  validateMotorBeginStock,
  validateMotorInboundQty,
  validatePlanQuantities,
  validateTripQuantities,
} from "../src/lib/calculations";
import {
  MOTOR_CARTS_PER_TRUCK_HINT,
  MOTOR_PCS_PER_CART,
  PARTS,
  SEEDED_TRUCKS,
} from "../src/lib/constants";
import { buildDailyCsv, escapeCsvCell } from "../src/lib/csv";
import { buildMotorDailyCsv } from "../src/lib/motorCsv";
import {
  createMotorInbound,
  deleteMotorInbound,
  getMotorDailyData,
  updateMotorInbound,
  upsertMotorDailyPlan,
} from "../src/lib/motorRepository";
import {
  createTrip,
  deleteTrip,
  DomainError,
  getDailyData,
  updateTrip,
  upsertDailyPlan,
} from "../src/lib/repository";

test("trip quantity validation allows free non-negative integers per round without a 72 cap", () => {
  assert.deepEqual(validateTripQuantities(72, 0), { ok: true, tdQty: 72, tbQty: 0 });
  assert.deepEqual(validateTripQuantities(0, 72), { ok: true, tdQty: 0, tbQty: 72 });
  assert.deepEqual(validateTripQuantities(36, 36), { ok: true, tdQty: 36, tbQty: 36 });
  assert.deepEqual(validateTripQuantities(0, 0), { ok: true, tdQty: 0, tbQty: 0 });
  assert.deepEqual(validateTripQuantities(150, 80), { ok: true, tdQty: 150, tbQty: 80 });
  assert.deepEqual(validateTripQuantities(200, 0), { ok: true, tdQty: 200, tbQty: 0 });

  assert.equal(validateTripQuantities(-1, 10).ok, false);
  assert.equal(validateTripQuantities(10, -5).ok, false);
  assert.equal(validateTripQuantities(10.5, 10).ok, false);
});

test("plan, Stock LG, and NG validation enforces non-negative bounded integers", () => {
  assert.deepEqual(validatePlanQuantities(1000, 268, 800, 176, 50, 12), {
    ok: true,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
    tdNg: 50,
    tbNg: 12,
  });
  assert.deepEqual(validatePlanQuantities(1000, 268, 800, 176), {
    ok: true,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
    tdNg: 0,
    tbNg: 0,
  });
  assert.equal(validatePlanQuantities(-1, 100, 0, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, -5, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, -1, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, 0, -3).ok, false);
  assert.equal(validatePlanQuantities(100, 100001, 0, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, 100001, 0).ok, false);
});

test("trip status defaults and quick toggle cycle", () => {
  assert.equal(defaultTripStatus(36, 36), "completed");
  assert.equal(defaultTripStatus(0, 0), "waiting");
  assert.equal(nextTripStatus("waiting"), "in_progress");
  assert.equal(nextTripStatus("in_progress"), "completed");
  assert.equal(nextTripStatus("completed"), "waiting");
});

test("NG math: Plan 1000, Stock LG 800, NG 50 => ต้องส่งเพิ่ม 250, Gap -250 -> 0 after delivering 250", () => {
  const trucks = SEEDED_TRUCKS.map((t) => ({ ...t }));
  const planWithNg = {
    deliveryDate: "2026-11-30",
    tdPlan: 1000,
    tbPlan: 0,
    tdStockLg: 800,
    tbStockLg: 0,
    tdNg: 50,
    tbNg: 0,
    updatedAt: null,
  };

  // Before deliveries: effective good = 800 - 50 = 750, need 250, Gap = -250
  const before = computeDailySummary(planWithNg, trucks, []);
  assert.equal(before.tdNg, 50);
  assert.equal(before.totalNg, 50);
  assert.equal(before.tdNetToDeliver, 250);
  assert.equal(before.tdGap, -250);
  assert.equal(before.tdProgressPct, 75);
  assert.equal(before.tdStatus, "waiting");

  // Deliver 100 then 150 (= 250 total) => running gaps: -150 -> 0, daily Gap = 0, status = completed
  const rawTrips = [
    {
      id: 1,
      deliveryDate: "2026-11-30",
      tripNumber: 1,
      truckId: 1,
      driverName: "นายสุวิทย์",
      licensePlate: "72-5853",
      tdQty: 100,
      tbQty: 0,
      totalQty: 100,
      remainingCapacity: 0,
      runningGapTd: 0,
      runningGapTb: 0,
      departureTime: "07:30",
      status: "completed" as const,
      note: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 2,
      deliveryDate: "2026-11-30",
      tripNumber: 2,
      truckId: 2,
      driverName: "นายสุมิตร",
      licensePlate: "72-4615",
      tdQty: 150,
      tbQty: 0,
      totalQty: 150,
      remainingCapacity: 0,
      runningGapTd: 0,
      runningGapTb: 0,
      departureTime: "08:00",
      status: "completed" as const,
      note: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  const tripsWithRunning = attachRunningGaps(planWithNg, rawTrips);
  assert.equal(tripsWithRunning[0].runningGapTd, -150);
  assert.equal(tripsWithRunning[1].runningGapTd, 0);

  const after = computeDailySummary(planWithNg, trucks, tripsWithRunning);
  assert.equal(after.tdDelivered, 250);
  assert.equal(after.tdGap, 0);
  assert.equal(after.tdProgressPct, 100);
  assert.equal(after.tdStatus, "completed");
  assert.equal(after.overallStatus, "completed");

  // Edge case: NG > Stock LG before deliveries => progress clamped to 0%, netToDeliver = Plan - Stock + NG
  const ngExceedsStock = computeDailySummary(
    {
      deliveryDate: "2026-11-30",
      tdPlan: 100,
      tbPlan: 0,
      tdStockLg: 10,
      tbStockLg: 0,
      tdNg: 50,
      tbNg: 0,
      updatedAt: null,
    },
    trucks,
    [],
  );
  assert.equal(ngExceedsStock.tdNetToDeliver, 140);
  assert.equal(ngExceedsStock.tdGap, -140);
  assert.equal(ngExceedsStock.tdProgressPct, 0);
  assert.equal(ngExceedsStock.tdStatus, "waiting");
});

test("Stock LG math with NG=0 matches Excel sheet exactly", () => {
  const trucks = SEEDED_TRUCKS.map((t) => ({ ...t }));

  // Excel screenshot exact numbers (NG = 0):
  // TD: Plan 3510, Stock LG 99; TB: Plan 268, Stock LG 176
  const excelPlan = {
    deliveryDate: "2026-11-30",
    tdPlan: 3510,
    tbPlan: 268,
    tdStockLg: 99,
    tbStockLg: 176,
    tdNg: 0,
    tbNg: 0,
    updatedAt: null,
  };
  const excelSeq: Array<[number, number]> = [
    [0, 72],
    [0, 72],
    [72, 0],
    [72, 0],
    [72, 0],
    [0, 72],
    [0, 72],
    [72, 0],
    [72, 0],
    [72, 0],
  ];
  const rawTrips = excelSeq.map(([tdQty, tbQty], idx) => ({
    id: idx + 1,
    deliveryDate: "2026-11-30",
    tripNumber: idx + 1,
    truckId: 1,
    driverName: "นายสุมิตร",
    licensePlate: "72-4615",
    tdQty,
    tbQty,
    totalQty: tdQty + tbQty,
    remainingCapacity: 72 - (tdQty + tbQty),
    runningGapTd: 0,
    runningGapTb: 0,
    departureTime: "07:30",
    status: "completed" as const,
    note: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  const withRunning = attachRunningGaps(excelPlan, rawTrips);
  assert.equal(withRunning[0].runningGapTd, -3411);
  assert.equal(withRunning[0].runningGapTb, -20);
  assert.equal(withRunning[1].runningGapTb, 52);
  assert.equal(withRunning[2].runningGapTd, -3339);
  assert.equal(withRunning[9].runningGapTd, -2979);
  assert.equal(withRunning[9].runningGapTb, 196);

  const excelSummary = computeDailySummary(excelPlan, trucks, withRunning);
  assert.equal(excelSummary.tdDelivered, 432);
  assert.equal(excelSummary.tbDelivered, 288);
  assert.equal(excelSummary.tdGap, -2979);
  assert.equal(excelSummary.tbGap, 196);
  assert.equal(excelSummary.tdStatus, "in_progress");
  assert.equal(excelSummary.tbStatus, "completed");
  assert.equal(excelSummary.overallStatus, "in_progress");
});

test("repository persists Stock LG + NG per date, running gaps, free qty, and CSV column order", async () => {
  delete process.env.DATABASE_URL;

  const dateA = "2026-11-29";
  const dateB = "2026-11-28";

  const initial = await getDailyData(dateA);
  assert.equal(initial.trucks.length, 11);
  for (let i = 0; i < SEEDED_TRUCKS.length; i += 1) {
    assert.equal(initial.trucks[i].driverName, SEEDED_TRUCKS[i].driverName);
    assert.equal(initial.trucks[i].licensePlate, SEEDED_TRUCKS[i].licensePlate);
    assert.equal(initial.trucks[i].capacity, 72);
  }

  // TD: Plan 1000, Stock LG 800, NG 50 => need 250, Gap -250
  // TB: Plan 268, Stock LG 176, NG 10 => need 102, Gap -102
  const afterPlan = await upsertDailyPlan({
    date: dateA,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
    tdNg: 50,
    tbNg: 10,
  });
  assert.equal(afterPlan.plan.tdStockLg, 800);
  assert.equal(afterPlan.plan.tbStockLg, 176);
  assert.equal(afterPlan.plan.tdNg, 50);
  assert.equal(afterPlan.plan.tbNg, 10);
  assert.equal(afterPlan.summary.tdNetToDeliver, 250);
  assert.equal(afterPlan.summary.tbNetToDeliver, 102);
  assert.equal(afterPlan.summary.tdGap, -250);
  assert.equal(afterPlan.summary.tbGap, -102);
  assert.equal(afterPlan.summary.totalGap, -352);
  assert.equal(afterPlan.summary.overallStatus, "waiting");

  // Reject negative quantity at backend layer
  await assert.rejects(
    () =>
      createTrip({
        date: dateA,
        truckId: 1,
        tdQty: -5,
        tbQty: 10,
      }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );

  // Allow free quantity > 72 per round at DB + backend layer
  const freeTrip = await createTrip({
    date: dateA,
    truckId: 2,
    tdQty: 100,
    tbQty: 50,
    departureTime: "07:10",
  });
  assert.equal(freeTrip.data.trips[0].totalQty, 150);
  await deleteTrip(freeTrip.createdTripId);

  // Trip 1: Truck #1 delivers 72 TD at 07:30 => runningGapTd = -250 + 72 = -178
  const t1 = await createTrip({
    date: dateA,
    truckId: 1,
    tdQty: 72,
    tbQty: 0,
    departureTime: "07:30",
    note: "มี Small part, รอบเช้า",
  });
  assert.equal(t1.data.trips[0].tripNumber, 1);
  assert.equal(t1.data.trips[0].departureTime, "07:30");
  assert.equal(t1.data.trips[0].runningGapTd, -178);
  assert.equal(t1.data.trips[0].runningGapTb, -102);

  // Trip 2: Same Truck #1 delivers 0 TD + 72 TB in_progress => runningGapTb = -102 + 72 = -30
  const t2 = await createTrip({
    date: dateA,
    truckId: 1,
    tdQty: 0,
    tbQty: 72,
    departureTime: "08:15",
    status: "in_progress",
    note: "=FORMULA_TEST",
  });
  assert.equal(t2.data.trips[1].tripNumber, 2);
  assert.equal(t2.data.trips[1].runningGapTd, -178);
  assert.equal(t2.data.trips[1].runningGapTb, -30);

  // Edit trip 2 to completed and 20 TD + 52 TB => tdGap = -158, tbGap = -50
  const edited = await updateTrip(t2.createdTripId, {
    status: "completed",
    tdQty: 20,
    tbQty: 52,
  });
  assert.equal(edited.summary.tdGap, -158);
  assert.equal(edited.summary.tbGap, -50);
  assert.equal(edited.trips[1].runningGapTd, edited.summary.tdGap);
  assert.equal(edited.trips[1].runningGapTb, edited.summary.tbGap);

  // CSV export checks (BOM, NG positioned between Stock LG and ต้องส่งเพิ่ม, formula neutralization)
  const csv = buildDailyCsv(edited);
  assert.ok(csv.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
  const stockIdx = csv.indexOf("Stock LG (ชิ้น)");
  const ngIdx = csv.indexOf("NG งานเสีย (ชิ้น)");
  const needIdx = csv.indexOf("ต้องส่งเพิ่ม (Plan - Stock LG + NG)");
  assert.ok(stockIdx > 0 && ngIdx > stockIdx && needIdx > ngIdx, "NG column must sit between Stock LG and ต้องส่งเพิ่ม");
  assert.ok(csv.includes("AJQ75298110,TD,1000,800,50,250,92,-158"));
  assert.ok(csv.includes("AJQ75298114,TB,268,176,10,102,52,-50"));
  assert.ok(csv.includes('"มี Small part, รอบเช้า"'));
  assert.ok(csv.includes("'=FORMULA_TEST"));

  // Delete trip 1 and verify sequential renumbering (remaining becomes #1)
  const afterDel = await deleteTrip(t1.createdTripId);
  assert.equal(afterDel.trips.length, 1);
  assert.equal(afterDel.trips[0].tripNumber, 1);

  // Historical date B stays completely isolated (and omitting tdNg/tbNg defaults to 0)
  const histPlan = await upsertDailyPlan({
    date: dateB,
    tdPlan: 72,
    tbPlan: 72,
    tdStockLg: 10,
    tbStockLg: 20,
  });
  assert.equal(histPlan.plan.tdNg, 0);
  assert.equal(histPlan.plan.tbNg, 0);
  assert.equal(histPlan.trips.length, 0);
  assert.equal(histPlan.summary.tdGap, -62);
  assert.equal(histPlan.summary.tbGap, -52);

  assert.equal(escapeCsvCell('a,"b"\nc'), '"a,""b""\nc"');
});

test("Motor New Motech pcs↔cart conversion and summary math", () => {
  assert.equal(MOTOR_PCS_PER_CART, 40);
  assert.equal(PARTS.MOTOR.code, "EAU39302545");
  assert.equal(pcsToCarts(40), 1);
  assert.equal(pcsToCarts(0), 0);
  assert.equal(pcsToCarts(100), 2.5);
  assert.equal(pcsToCarts(360), 9);
  assert.equal(cartsToPcs(1), 40);
  assert.equal(cartsToPcs(8.5), 340);
  assert.equal(formatCarts(2.5), "2.5");
  assert.equal(formatCarts(9), "9");

  assert.deepEqual(validateMotorBeginStock(120), { ok: true, beginStock: 120 });
  assert.equal(validateMotorBeginStock(-1).ok, false);
  assert.equal(validateMotorBeginStock(1.5).ok, false);
  assert.equal(validateMotorInboundQty(80).ok, true);
  assert.equal(validateMotorInboundQty(-5).ok, false);

  // Begin 80, inbound 120 + 200 = 320 → summary In = 320, End = 400
  const summary = computeMotorDailySummary(80, [120, 200]);
  assert.equal(summary.beginStock, 80);
  assert.equal(summary.beginStockCarts, 2);
  assert.equal(summary.totalIn, 320);
  assert.equal(summary.totalInCarts, 8);
  assert.equal(summary.deliverySummary, 320); // สรุปยอดส่งงาน = รวม In
  assert.equal(summary.endStock, 400); // Begin + In
  assert.equal(summary.endStockCarts, 10);
  assert.equal(summary.entryCount, 2);
  assert.equal(summary.overCartCapacityHint, false);

  // Soft capacity hint when total inbound carts > 9 (360 pcs = 9 carts is OK; 400 = 10 warns)
  const atHint = computeMotorDailySummary(0, [360]);
  assert.equal(atHint.totalInCarts, MOTOR_CARTS_PER_TRUCK_HINT);
  assert.equal(atHint.overCartCapacityHint, false);
  const overHint = computeMotorDailySummary(0, [400]);
  assert.equal(overHint.totalInCarts, 10);
  assert.equal(overHint.overCartCapacityHint, true);
});

test("Motor repository persists begin stock + round-based inbound (no plate/driver)", async () => {
  delete process.env.DATABASE_URL;

  const date = "2026-12-05";
  const initial = await getMotorDailyData(date);
  assert.equal(initial.plan.beginStock, 0);
  assert.equal(initial.entries.length, 0);
  assert.equal(initial.summary.endStock, 0);

  const afterBegin = await upsertMotorDailyPlan({ date, beginStock: 80 });
  assert.equal(afterBegin.plan.beginStock, 80);
  assert.equal(afterBegin.summary.beginStockCarts, 2);
  assert.equal(afterBegin.summary.endStock, 80);

  await assert.rejects(
    () => createMotorInbound({ date, qtyPcs: -10 }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );

  const e1 = await createMotorInbound({
    date,
    qtyPcs: 120,
    arrivalTime: "08:30",
    note: "รอบเช้า",
  });
  assert.equal(e1.data.entries.length, 1);
  assert.equal(e1.data.entries[0].roundNumber, 1);
  assert.equal(e1.data.entries[0].qtyPcs, 120);
  assert.equal(e1.data.entries[0].qtyCarts, 3);
  assert.equal(e1.data.entries[0].arrivalTime, "08:30");
  assert.equal(e1.data.summary.totalIn, 120);
  assert.equal(e1.data.summary.deliverySummary, 120);
  assert.equal(e1.data.summary.endStock, 200);

  const e2 = await createMotorInbound({
    date,
    qtyPcs: 280,
    arrivalTime: "13:00",
    note: "เกินคำใบ้ความจุ",
  });
  assert.equal(e2.data.entries[1].roundNumber, 2);
  assert.equal(e2.data.summary.totalIn, 400);
  assert.equal(e2.data.summary.totalInCarts, 10);
  assert.equal(e2.data.summary.overCartCapacityHint, true);
  assert.equal(e2.data.summary.endStock, 480);

  const edited = await updateMotorInbound(e2.createdEntryId, {
    qtyPcs: 200,
  });
  assert.equal(edited.summary.totalIn, 320);
  assert.equal(edited.summary.totalInCarts, 8);
  assert.equal(edited.summary.overCartCapacityHint, false);
  assert.equal(edited.summary.endStock, 400);
  assert.equal(edited.entries[1].roundNumber, 2);

  const csv = buildMotorDailyCsv(edited);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes(PARTS.MOTOR.code));
  assert.ok(csv.includes("Begin stock"));
  assert.ok(csv.includes("Ending / on-hand (= Begin + In)"));
  assert.ok(csv.includes("รอบที่"));
  assert.ok(csv.includes("เวลาส่งงาน"));
  assert.ok(!csv.includes("ทะเบียน"));
  assert.ok(csv.includes("รอบเช้า"));

  const afterDel = await deleteMotorInbound(e1.createdEntryId);
  assert.equal(afterDel.entries.length, 1);
  assert.equal(afterDel.entries[0].roundNumber, 1);
  assert.equal(afterDel.summary.totalIn, 200);
  assert.equal(afterDel.summary.endStock, 280);

  // Tub/Drum daily data remains independent
  const tub = await getDailyData(date);
  assert.equal(tub.trips.length, 0);
});

test("export filenames format Asia/Bangkok HHmm (UTC+7) including midnight rollover", () => {
  // 13:42:59 UTC => 20:42 in Asia/Bangkok (UTC+7), no seconds
  const eveningUtc = new Date("2026-11-29T13:42:59Z");
  assert.equal(formatBangkokCompactHHmm(eveningUtc), "2042");
  assert.equal(
    buildPrintReportTitle("2026-11-29", eveningUtc),
    "Delivery-Report_2026-11-29_2042",
  );
  assert.equal(
    buildCsvExportFilename("2026-11-29", eveningUtc),
    "Delivery-Report_2026-11-29_2042.csv",
  );
  assert.equal(
    buildLineSummaryFilename("2026-11-29", eveningUtc),
    "Delivery-LINE-Summary_2026-11-29_2042.png",
  );

  // Midnight rollover: 17:00 UTC => 00:00 Bangkok (must be 0000, not 2400)
  assert.equal(formatBangkokCompactHHmm(new Date("2026-11-29T17:00:00Z")), "0000");
  assert.equal(formatBangkokCompactHHmm(new Date("2026-11-29T17:05:45Z")), "0005");
  assert.equal(formatBangkokCompactHHmm(new Date("2026-11-29T16:59:59Z")), "2359");

  // Morning zero-padding & historical reportDate preserved while time uses current Bangkok time
  const morningUtc = new Date("2026-11-29T00:08:15Z"); // 07:08 Bangkok
  assert.equal(formatBangkokCompactHHmm(morningUtc), "0708");
  assert.equal(
    buildPrintReportTitle("2026-11-20", morningUtc),
    "Delivery-Report_2026-11-20_0708",
  );
  assert.equal(
    buildCsvExportFilename("2026-11-20", morningUtc),
    "Delivery-Report_2026-11-20_0708.csv",
  );
  assert.equal(
    buildLineSummaryFilename("2026-11-20", morningUtc),
    "Delivery-LINE-Summary_2026-11-20_0708.png",
  );
});
