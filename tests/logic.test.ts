import assert from "node:assert/strict";
import test from "node:test";
import {
  attachRunningGaps,
  buildCsvExportFilename,
  buildLineSummaryFilename,
  buildPrintReportTitle,
  cartsToPcs,
  computeDailySummary,
  defaultTripStatus,
  formatBangkokCompactHHmm,
  formatCarts,
  nextTripStatus,
  pcsToCarts,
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
import {
  inferTripLaneFromQty,
  scopeDailyData,
  uiLaneToTripLane,
} from "../src/lib/lanes";
import {
  createTrip,
  deleteTrip,
  DomainError,
  getDailyData,
  updateTrip,
  upsertDailyPlan,
} from "../src/lib/repository";

test("trip quantity validation allows free non-negative integers per round without a 72 cap", () => {
  assert.deepEqual(validateTripQuantities(72, 0), {
    ok: true,
    tdQty: 72,
    tbQty: 0,
    motorQty: 0,
  });
  assert.deepEqual(validateTripQuantities(0, 72, 40), {
    ok: true,
    tdQty: 0,
    tbQty: 72,
    motorQty: 40,
  });
  assert.deepEqual(validateTripQuantities(36, 36), {
    ok: true,
    tdQty: 36,
    tbQty: 36,
    motorQty: 0,
  });
  assert.deepEqual(validateTripQuantities(0, 0, 0), {
    ok: true,
    tdQty: 0,
    tbQty: 0,
    motorQty: 0,
  });
  assert.deepEqual(validateTripQuantities(150, 80, 20), {
    ok: true,
    tdQty: 150,
    tbQty: 80,
    motorQty: 20,
  });
  assert.deepEqual(validateTripQuantities(200, 0), {
    ok: true,
    tdQty: 200,
    tbQty: 0,
    motorQty: 0,
  });

  assert.equal(validateTripQuantities(-1, 10).ok, false);
  assert.equal(validateTripQuantities(10, -5).ok, false);
  assert.equal(validateTripQuantities(10.5, 10).ok, false);
  assert.equal(validateTripQuantities(0, 0, -1).ok, false);
});

test("plan, Stock LG, and NG validation enforces non-negative bounded integers", () => {
  assert.deepEqual(validatePlanQuantities(1000, 268, 800, 176, 50, 12, 400, 80, 0), {
    ok: true,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
    tdNg: 50,
    tbNg: 12,
    motorPlan: 400,
    motorStockLg: 80,
    motorNg: 0,
  });
  assert.deepEqual(validatePlanQuantities(1000, 268, 800, 176), {
    ok: true,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
    tdNg: 0,
    tbNg: 0,
    motorPlan: 0,
    motorStockLg: 0,
    motorNg: 0,
  });
  assert.equal(validatePlanQuantities(-1, 100, 0, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, -5, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, -1, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, 0, -3).ok, false);
  assert.equal(validatePlanQuantities(100, 100001, 0, 0, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, 100001, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, 0, 0, 0, 0, -1).ok, false);
});

test("trip status defaults and quick toggle cycle", () => {
  assert.equal(defaultTripStatus(36, 36), "completed");
  assert.equal(defaultTripStatus(0, 0), "waiting");
  assert.equal(defaultTripStatus(0, 0, 40), "completed");
  assert.equal(nextTripStatus("waiting"), "in_progress");
  assert.equal(nextTripStatus("in_progress"), "completed");
  assert.equal(nextTripStatus("completed"), "waiting");
});

test("NG math: Plan 1000, Stock LG 800, NG 50 => ต้องส่งเพิ่ม 250 (Plan−Stock+NG), Gap -250 -> 0 after delivering 250", () => {
  const trucks = SEEDED_TRUCKS.map((t) => ({ ...t }));
  const planWithNg = {
    deliveryDate: "2026-11-30",
    tdPlan: 1000,
    tbPlan: 0,
    tdStockLg: 800,
    tbStockLg: 0,
    tdNg: 50,
    tbNg: 0,
    motorPlan: 0,
    motorStockLg: 0,
    motorNg: 0,
    updatedAt: null,
  };

  // Before deliveries: ต้องส่งเพิ่ม = max(0, 1000−800+50) = 250; Gap = 800−50−1000 = -250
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
      lane: "tub_drum" as const,
      tdQty: 100,
      tbQty: 0,
      motorQty: 0,
      totalQty: 100,
      remainingCapacity: 0,
      runningGapTd: 0,
      runningGapTb: 0,
      runningGapMotor: 0,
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
      lane: "tub_drum" as const,
      tdQty: 150,
      tbQty: 0,
      motorQty: 0,
      totalQty: 150,
      remainingCapacity: 0,
      runningGapTd: 0,
      runningGapTb: 0,
      runningGapMotor: 0,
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

  // Edge case: NG > Stock LG => progress 0%; ต้องส่งเพิ่ม = max(0, Plan−Stock+NG); Gap = Stock−NG−Plan
  const ngExceedsStock = computeDailySummary(
    {
      deliveryDate: "2026-11-30",
      tdPlan: 100,
      tbPlan: 0,
      tdStockLg: 10,
      tbStockLg: 0,
      tdNg: 50,
      tbNg: 0,
      motorPlan: 0,
      motorStockLg: 0,
      motorNg: 0,
      updatedAt: null,
    },
    trucks,
    [],
  );
  assert.equal(ngExceedsStock.tdNetToDeliver, 140); // max(0, 100−10+50)
  assert.equal(ngExceedsStock.tdGap, -140); // 10−50−100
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
    motorPlan: 0,
    motorStockLg: 0,
    motorNg: 0,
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
    lane: "tub_drum" as const,
    tdQty,
    tbQty,
    motorQty: 0,
    totalQty: tdQty + tbQty,
    remainingCapacity: 72 - (tdQty + tbQty),
    runningGapTd: 0,
    runningGapTb: 0,
    runningGapMotor: 0,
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
  assert.equal(initial.trucks.length, SEEDED_TRUCKS.length);
  for (let i = 0; i < SEEDED_TRUCKS.length; i += 1) {
    assert.equal(initial.trucks[i].driverName, SEEDED_TRUCKS[i].driverName);
    assert.equal(initial.trucks[i].licensePlate, SEEDED_TRUCKS[i].licensePlate);
    assert.equal(initial.trucks[i].capacity, 72);
    assert.equal(initial.trucks[i].lane, SEEDED_TRUCKS[i].lane);
  }
  assert.equal(initial.trucks.filter((t) => t.lane === "tub").length, 11);
  assert.equal(initial.trucks.filter((t) => t.lane === "motor").length, 3);

  // TD: Plan 1000, Stock 800, NG 50 => need max(0,1000−800+50)=250, Gap -250
  // TB: Plan 268, Stock 176, NG 10 => need max(0,268−176+10)=102, Gap -102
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
    lane: "tub_drum",
    tdQty: 72,
    tbQty: 0,
    departureTime: "07:30",
    note: "มี Small part, รอบเช้า",
  });
  assert.equal(t1.data.trips[0].tripNumber, 1);
  assert.equal(t1.data.trips[0].lane, "tub_drum");
  assert.equal(t1.data.trips[0].departureTime, "07:30");
  assert.equal(t1.data.trips[0].runningGapTd, -178);
  assert.equal(t1.data.trips[0].runningGapTb, -102);

  // Trip 2: Same Truck #1 delivers 0 TD + 72 TB in_progress => runningGapTb = -102 + 72 = -30
  const t2 = await createTrip({
    date: dateA,
    truckId: 1,
    lane: "tub_drum",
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

  // CSV export checks (BOM, NG between Stock and ต้องส่งเพิ่ม, formula neutralization) — Tub tab
  const csv = buildDailyCsv(edited, "tub");
  assert.ok(csv.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
  assert.ok(csv.includes("Tub / Drum"));
  const stockIdx = csv.indexOf("Stock LG (ชิ้น)");
  const ngIdx = csv.indexOf("NG งานเสีย (ชิ้น)");
  const needIdx = csv.indexOf("ต้องส่งเพิ่มสุทธิ (Plan-Stock LG+NG)");
  assert.ok(stockIdx > 0 && ngIdx > stockIdx && needIdx > ngIdx, "NG column must sit between Stock LG and ต้องส่งเพิ่มสุทธิ");
  // Plan, Stock, NG, ต้องส่งเพิ่มสุทธิ (Plan-Stock LG+NG), ส่งแล้ว, Gap
  assert.ok(csv.includes("AJQ75298110,TD,1000,800,50,250,92,-158"));
  assert.ok(csv.includes("AJQ75298114,TB,268,176,10,102,52,-50"));
  assert.ok(!csv.includes(PARTS.MOTOR.code), "Tub CSV must not include Motor part row");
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

test("Motor New Motech pcs↔cart and unified Gap math (Stock LG = Begin stock)", () => {
  assert.equal(MOTOR_PCS_PER_CART, 40);
  assert.equal(PARTS.MOTOR.code, "EAU39302545");
  assert.equal(pcsToCarts(40), 1);
  assert.equal(pcsToCarts(100), 2.5);
  assert.equal(cartsToPcs(8.5), 340);
  assert.equal(formatCarts(2.5), "2.5");

  const trucks = SEEDED_TRUCKS.map((t) => ({ ...t }));
  const plan = {
    deliveryDate: "2026-12-05",
    tdPlan: 0,
    tbPlan: 0,
    tdStockLg: 0,
    tbStockLg: 0,
    tdNg: 0,
    tbNg: 0,
    motorPlan: 400,
    motorStockLg: 80,
    motorNg: 0,
    updatedAt: null,
  };
  const before = computeDailySummary(plan, trucks, []);
  // Motor: Plan 400, Stock LG 80, NG 0 => ต้องส่งเพิ่ม 320; Gap -320
  assert.equal(before.motorNetToDeliver, 320);
  assert.equal(before.motorGap, -320);
  assert.equal(before.motorStatus, "waiting");

  // Motor with NG: Plan−Stock+NG; Gap = Stock+delivered−NG−Plan
  const withNg = computeDailySummary({ ...plan, motorNg: 20 }, trucks, []);
  assert.equal(withNg.motorNetToDeliver, 340); // max(0, 400−80+20)
  assert.equal(withNg.motorGap, -340); // 80−20−400

  const trips = [
    {
      id: 1,
      deliveryDate: "2026-12-05",
      tripNumber: 1,
      truckId: null,
      driverName: "ไม่ระบุรถ",
      licensePlate: "ไม่ระบุรถ",
      lane: "motor" as const,
      tdQty: 0,
      tbQty: 0,
      motorQty: 120,
      totalQty: 120,
      remainingCapacity: 72,
      runningGapTd: 0,
      runningGapTb: 0,
      runningGapMotor: 0,
      departureTime: "08:30",
      status: "completed" as const,
      note: "รอบเช้า",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 2,
      deliveryDate: "2026-12-05",
      tripNumber: 2,
      truckId: null,
      driverName: "ไม่ระบุรถ",
      licensePlate: "ไม่ระบุรถ",
      lane: "motor" as const,
      tdQty: 0,
      tbQty: 0,
      motorQty: 200,
      totalQty: 200,
      remainingCapacity: 72,
      runningGapTd: 0,
      runningGapTb: 0,
      runningGapMotor: 0,
      departureTime: "13:00",
      status: "completed" as const,
      note: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  const withGaps = attachRunningGaps(plan, trips);
  assert.equal(withGaps[0].runningGapMotor, -200);
  assert.equal(withGaps[1].runningGapMotor, 0);

  const after = computeDailySummary(plan, trucks, withGaps);
  assert.equal(after.motorDelivered, 320);
  assert.equal(after.motorCartsDelivered, 8);
  assert.equal(after.motorGap, 0);
  assert.equal(after.motorStatus, "completed");
  assert.equal(after.motorOverCartHint, false);

  const over = computeDailySummary(
    { ...plan, motorPlan: 0, motorStockLg: 0 },
    trucks,
    [
      {
        ...trips[0],
        motorQty: 400,
        totalQty: 400,
      },
    ],
  );
  assert.equal(over.motorCartsDelivered, 10);
  assert.equal(over.motorOverCartHint, true);
  assert.ok(over.motorCartsDelivered > MOTOR_CARTS_PER_TRUCK_HINT);
});

test("Motor unified trips use ไม่ระบุรถ and appear in daily CSV", async () => {
  delete process.env.DATABASE_URL;

  const date = "2026-12-05";
  const afterPlan = await upsertDailyPlan({
    date,
    tdPlan: 0,
    tbPlan: 0,
    motorPlan: 400,
    motorStockLg: 80,
  });
  assert.equal(afterPlan.plan.motorStockLg, 80);
  assert.equal(afterPlan.summary.motorGap, -320);

  await assert.rejects(
    () =>
      createTrip({
        date,
        truckId: null,
        tdQty: 10,
        tbQty: 0,
        motorQty: 0,
      }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );

  const m1 = await createTrip({
    date,
    truckId: null,
    lane: "motor",
    tdQty: 0,
    tbQty: 0,
    motorQty: 120,
    departureTime: "08:30",
    note: "รอบเช้า",
  });
  assert.equal(m1.data.trips[0].truckId, null);
  assert.equal(m1.data.trips[0].lane, "motor");
  assert.equal(m1.data.trips[0].licensePlate, "ไม่ระบุรถ");
  assert.equal(m1.data.trips[0].motorQty, 120);
  assert.equal(m1.data.summary.motorDelivered, 120);
  assert.equal(m1.data.summary.motorCartsDelivered, 3);

  const m2 = await createTrip({
    date,
    truckId: null,
    lane: "motor",
    tdQty: 0,
    tbQty: 0,
    motorQty: 280,
    departureTime: "13:00",
  });
  assert.equal(m2.data.summary.motorDelivered, 400);
  assert.equal(m2.data.summary.motorOverCartHint, true);

  const edited = await updateTrip(m2.createdTripId, { motorQty: 200 });
  assert.equal(edited.summary.motorDelivered, 320);
  assert.equal(edited.summary.motorGap, 0);
  assert.equal(edited.summary.motorOverCartHint, false);

  const csv = buildDailyCsv(edited, "motor");
  assert.ok(csv.includes("D1 Line_Delivery Status"));
  assert.ok(csv.includes("Motor"));
  assert.ok(csv.includes(PARTS.MOTOR.code));
  assert.ok(!csv.includes(PARTS.TD.code), "Motor CSV must not include TD row");
  assert.ok(csv.includes("ไม่ระบุรถ"));
  assert.ok(csv.includes("รอบเช้า"));

  await assert.rejects(
    () =>
      createTrip({
        date,
        truckId: 1, // tub fleet
        tdQty: 0,
        tbQty: 0,
        motorQty: 40,
      }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );

  const afterDel = await deleteTrip(m1.createdTripId);
  assert.equal(afterDel.trips.length, 1);
  assert.equal(afterDel.trips[0].tripNumber, 1);
  assert.equal(afterDel.summary.motorDelivered, 200);

  const motorPlateTrip = await createTrip({
    date,
    truckId: 12,
    lane: "motor",
    tdQty: 0,
    tbQty: 0,
    motorQty: 320,
    departureTime: "15:00",
  });
  assert.equal(motorPlateTrip.data.trips.at(-1)?.licensePlate, "68-6593");
  assert.equal(motorPlateTrip.data.trips.at(-1)?.lane, "motor");
  assert.equal(motorPlateTrip.data.trips.at(-1)?.motorQty, 320);

  const scopedMotor = scopeDailyData(motorPlateTrip.data, "motor");
  assert.equal(scopedMotor.trucks.length, 3);
  assert.ok(scopedMotor.trips.every((t) => t.lane === "motor"));
  assert.equal(scopedMotor.summary.motorDelivered, 520);

  const scopedTub = scopeDailyData(motorPlateTrip.data, "tub");
  assert.equal(scopedTub.trucks.length, 11);
  assert.equal(scopedTub.trips.length, 0);
  assert.equal(scopedTub.summary.motorDelivered, 0);
});

test("trip.lane isolates Tub/Drum vs Motor summaries even when qty could confuse", async () => {
  delete process.env.DATABASE_URL;
  const date = "2026-12-07";

  assert.equal(uiLaneToTripLane("tub"), "tub_drum");
  assert.equal(uiLaneToTripLane("motor"), "motor");
  assert.equal(inferTripLaneFromQty(72, 0, 0), "tub_drum");
  assert.equal(inferTripLaneFromQty(0, 0, 320), "motor");
  assert.equal(inferTripLaneFromQty(10, 0, 40), "tub_drum");

  await upsertDailyPlan({
    date,
    tdPlan: 100,
    tbPlan: 50,
    tdStockLg: 0,
    tbStockLg: 0,
    motorPlan: 400,
    motorStockLg: 0,
  });

  const tub = await createTrip({
    date,
    truckId: 1,
    lane: "tub_drum",
    tdQty: 72,
    tbQty: 0,
    motorQty: 0,
    departureTime: "08:00",
  });
  assert.equal(tub.data.trips[0].lane, "tub_drum");
  assert.equal(tub.data.trips[0].tripNumber, 1);

  // Second tub trip advances tub sequence only
  const tub2 = await createTrip({
    date,
    truckId: 2,
    lane: "tub_drum",
    tdQty: 36,
    tbQty: 36,
    motorQty: 0,
    departureTime: "08:30",
  });
  assert.equal(tub2.data.trips[1].tripNumber, 2);

  const motor = await createTrip({
    date,
    truckId: null,
    lane: "motor",
    tdQty: 0,
    tbQty: 0,
    motorQty: 320,
    departureTime: "09:00",
  });
  assert.equal(motor.data.trips.length, 3);
  const motorTrip = motor.data.trips.find((t) => t.lane === "motor");
  assert.ok(motorTrip);
  assert.equal(motorTrip.lane, "motor");
  // Motor sequence starts at 1 even though Tub already has เที่ยวที่ 2
  assert.equal(motorTrip.tripNumber, 1);

  // Motor tab must not inherit Tub trip count/list/KPIs
  const motorView = scopeDailyData(motor.data, "motor");
  assert.equal(motorView.trips.length, 1);
  assert.equal(motorView.trips[0].tripNumber, 1);
  assert.equal(motorView.summary.totalTrips, 1);
  assert.equal(motorView.summary.tdDelivered, 0);
  assert.equal(motorView.summary.motorDelivered, 320);
  assert.equal(motorView.summary.truckStatusCounts.total, 3);

  const tubView = scopeDailyData(motor.data, "tub");
  assert.equal(tubView.trips.length, 2);
  assert.equal(tubView.trips[0].tripNumber, 1);
  assert.equal(tubView.trips[1].tripNumber, 2);
  assert.equal(tubView.summary.totalTrips, 2);
  assert.equal(tubView.summary.tdDelivered, 108);
  assert.equal(tubView.summary.motorDelivered, 0);
  assert.equal(tubView.summary.truckStatusCounts.total, 11);

  // Deleting a tub trip must not renumber the motor sequence
  const afterTubDel = await deleteTrip(tub.createdTripId);
  const motorAfterTubDel = afterTubDel.trips.find((t) => t.lane === "motor");
  assert.equal(motorAfterTubDel?.tripNumber, 1);
  assert.equal(
    afterTubDel.trips.filter((t) => t.lane === "tub_drum").length,
    1,
  );
  assert.equal(
    afterTubDel.trips.find((t) => t.lane === "tub_drum")?.tripNumber,
    1,
  );

  const latest = await getDailyData(date);
  const tubCsv = buildDailyCsv(latest, "tub");
  assert.ok(tubCsv.includes("Tub / Drum"));
  assert.ok(!tubCsv.includes("320"));
  assert.ok(tubCsv.includes("36"));

  const motorCsv = buildDailyCsv(latest, "motor");
  assert.ok(motorCsv.includes("Motor"));
  assert.ok(motorCsv.includes("320"));
  assert.ok(motorCsv.includes("\n1,")); // Motor เที่ยวที่ 1
});

test("Gap คงเหลือ and summary KPIs are fully path-scoped (tub_drum vs motor)", () => {
  // Deliberately different lane math so Gap must change when switching tabs.
  // Tub: Stock 100 + delivered 40 − NG 10 − Plan 200 = −70
  // Motor: Stock 50 + delivered 80 − NG 0 − Plan 100 = +30
  const now = new Date().toISOString();
  const data = {
    date: "2026-12-08",
    plan: {
      deliveryDate: "2026-12-08",
      tdPlan: 200,
      tbPlan: 0,
      tdStockLg: 100,
      tbStockLg: 0,
      tdNg: 10,
      tbNg: 0,
      motorPlan: 100,
      motorStockLg: 50,
      motorNg: 0,
      updatedAt: now,
    },
    trucks: [
      {
        id: 1,
        driverName: "Tub driver",
        licensePlate: "72-5853",
        capacity: 72,
        displayOrder: 1,
        lane: "tub" as const,
      },
      {
        id: 12,
        driverName: "ไม่ระบุ",
        licensePlate: "68-6593",
        capacity: 72,
        displayOrder: 12,
        lane: "motor" as const,
      },
    ],
    trips: [
      {
        id: 1,
        deliveryDate: "2026-12-08",
        tripNumber: 1,
        truckId: 1,
        driverName: "Tub driver",
        licensePlate: "72-5853",
        lane: "tub_drum" as const,
        tdQty: 40,
        tbQty: 0,
        // Poison qty: must not affect Tub Gap after scoping
        motorQty: 999,
        totalQty: 40,
        remainingCapacity: 32,
        runningGapTd: 0,
        runningGapTb: 0,
        runningGapMotor: 0,
        departureTime: "08:00",
        status: "completed" as const,
        note: "",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        deliveryDate: "2026-12-08",
        tripNumber: 1,
        truckId: null,
        driverName: "ไม่ระบุรถ",
        licensePlate: "ไม่ระบุรถ",
        lane: "motor" as const,
        // Poison qty: must not affect Motor Gap after scoping
        tdQty: 50,
        tbQty: 25,
        motorQty: 80,
        totalQty: 80,
        remainingCapacity: 0,
        runningGapTd: 0,
        runningGapTb: 0,
        runningGapMotor: 0,
        departureTime: "09:00",
        status: "completed" as const,
        note: "",
        createdAt: now,
        updatedAt: now,
      },
    ],
    summary: {
      tdPlan: 200,
      tbPlan: 0,
      motorPlan: 100,
      totalPlan: 300,
      tdStockLg: 100,
      tbStockLg: 0,
      motorStockLg: 50,
      totalStockLg: 150,
      tdNg: 10,
      tbNg: 0,
      motorNg: 0,
      totalNg: 10,
      tdNetToDeliver: 110,
      tbNetToDeliver: 0,
      motorNetToDeliver: 50,
      totalNetToDeliver: 160,
      tdDelivered: 90,
      tbDelivered: 25,
      motorDelivered: 1079,
      totalDelivered: 1194,
      tdGap: 0,
      tbGap: 0,
      motorGap: 0,
      totalGap: 0,
      tdProgressPct: 0,
      tbProgressPct: 0,
      motorProgressPct: 0,
      totalProgressPct: 0,
      tdStatus: "waiting" as const,
      tbStatus: "waiting" as const,
      motorStatus: "waiting" as const,
      overallStatus: "waiting" as const,
      totalTrips: 2,
      tripStatusCounts: { completed: 2, in_progress: 0, waiting: 0 },
      truckStatusCounts: { completed: 0, in_progress: 0, waiting: 2, total: 2 },
      truckSummaries: [],
      motorCartsDelivered: 0,
      motorOverCartHint: false,
    },
    historyDates: ["2026-12-08"],
    serverTime: now,
  };

  const tub = scopeDailyData(data, "tub");
  assert.equal(tub.summary.totalPlan, 200);
  assert.equal(tub.summary.totalStockLg, 100);
  assert.equal(tub.summary.totalNg, 10);
  assert.equal(tub.summary.totalNetToDeliver, 110); // max(0, 200-100+10)
  assert.equal(tub.summary.totalDelivered, 40); // motorQty 999 stripped
  assert.equal(tub.summary.motorDelivered, 0);
  assert.equal(tub.summary.totalGap, -70); // 100+40-10-200
  assert.equal(tub.summary.tdGap, -70);
  assert.equal(tub.summary.motorGap, 0);
  assert.equal(tub.trips.length, 1);
  assert.equal(tub.trips[0].motorQty, 0);
  assert.equal(tub.trips[0].runningGapTd, -70);

  const motor = scopeDailyData(data, "motor");
  assert.equal(motor.summary.totalPlan, 100);
  assert.equal(motor.summary.totalStockLg, 50);
  assert.equal(motor.summary.totalNg, 0);
  assert.equal(motor.summary.totalNetToDeliver, 50); // max(0, 100-50-0)
  assert.equal(motor.summary.totalDelivered, 80); // td/tb poison stripped
  assert.equal(motor.summary.tdDelivered, 0);
  assert.equal(motor.summary.tbDelivered, 0);
  assert.equal(motor.summary.motorDelivered, 80);
  assert.equal(motor.summary.totalGap, 30); // 50+80-0-100
  assert.equal(motor.summary.motorGap, 30);
  assert.equal(motor.summary.tdGap, 0);
  assert.equal(motor.trips.length, 1);
  assert.equal(motor.trips[0].tdQty, 0);
  assert.equal(motor.trips[0].tbQty, 0);
  assert.equal(motor.trips[0].runningGapMotor, 30);

  // Switching tabs must change Gap when lanes differ
  assert.notEqual(tub.summary.totalGap, motor.summary.totalGap);
  assert.notEqual(tub.summary.totalPlan, motor.summary.totalPlan);
  assert.notEqual(tub.summary.totalStockLg, motor.summary.totalStockLg);
  assert.notEqual(tub.summary.totalNetToDeliver, motor.summary.totalNetToDeliver);
  assert.notEqual(tub.summary.totalDelivered, motor.summary.totalDelivered);
});

test("export filenames format Asia/Bangkok HHmm (UTC+7) including midnight rollover", () => {
  // 13:42:59 UTC => 20:42 in Asia/Bangkok (UTC+7), no seconds
  const eveningUtc = new Date("2026-11-29T13:42:59Z");
  assert.equal(formatBangkokCompactHHmm(eveningUtc), "2042");
  assert.equal(
    buildPrintReportTitle("2026-11-29", eveningUtc),
    "D1 Line_Delivery Status_2026-11-29_2042",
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
    "D1 Line_Delivery Status_2026-11-20_0708",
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
