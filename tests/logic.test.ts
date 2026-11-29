import assert from "node:assert/strict";
import test from "node:test";
import {
  attachRunningGaps,
  computeDailySummary,
  defaultTripStatus,
  nextTripStatus,
  validatePlanQuantities,
  validateTripQuantities,
} from "../src/lib/calculations";
import { SEEDED_TRUCKS } from "../src/lib/constants";
import { buildDailyCsv, escapeCsvCell } from "../src/lib/csv";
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

test("plan and Stock LG validation enforces non-negative bounded integers", () => {
  assert.deepEqual(validatePlanQuantities(1000, 268, 800, 176), {
    ok: true,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
  });
  assert.equal(validatePlanQuantities(-1, 100, 0, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100, -5, 0).ok, false);
  assert.equal(validatePlanQuantities(100, 100001, 0, 0).ok, false);
});

test("trip status defaults and quick toggle cycle", () => {
  assert.equal(defaultTripStatus(36, 36), "completed");
  assert.equal(defaultTripStatus(0, 0), "waiting");
  assert.equal(nextTripStatus("waiting"), "in_progress");
  assert.equal(nextTripStatus("in_progress"), "completed");
  assert.equal(nextTripStatus("completed"), "waiting");
});

test("Stock LG math matches user prompt (Plan 1000, Stock LG 800 => need 200) and Excel sheet exactly", () => {
  const trucks = SEEDED_TRUCKS.map((t) => ({ ...t }));

  // User prompt example: Plan 1000, Stock LG 800 => needs 200 to complete (Gap = -200)
  const beforeDelivery = computeDailySummary(
    {
      deliveryDate: "2026-11-30",
      tdPlan: 1000,
      tbPlan: 0,
      tdStockLg: 800,
      tbStockLg: 0,
      updatedAt: null,
    },
    trucks,
    [],
  );
  assert.equal(beforeDelivery.tdNetToDeliver, 200);
  assert.equal(beforeDelivery.tdGap, -200);
  assert.equal(beforeDelivery.tdProgressPct, 80);
  assert.equal(beforeDelivery.tdStatus, "waiting");

  // After delivering 200 => Gap = 0, completed!
  const after200 = computeDailySummary(
    {
      deliveryDate: "2026-11-30",
      tdPlan: 1000,
      tbPlan: 0,
      tdStockLg: 800,
      tbStockLg: 0,
      updatedAt: null,
    },
    trucks,
    [
      {
        id: 1,
        deliveryDate: "2026-11-30",
        tripNumber: 1,
        truckId: 1,
        driverName: "นายสุวิทย์",
        licensePlate: "72-5853",
        tdQty: 72,
        tbQty: 0,
        totalQty: 72,
        remainingCapacity: 0,
        runningGapTd: 0,
        runningGapTb: 0,
        departureTime: "07:30",
        status: "completed",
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
        tdQty: 72,
        tbQty: 0,
        totalQty: 72,
        remainingCapacity: 0,
        runningGapTd: 0,
        runningGapTb: 0,
        departureTime: "08:00",
        status: "completed",
        note: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 3,
        deliveryDate: "2026-11-30",
        tripNumber: 3,
        truckId: 3,
        driverName: "นายอดุลย์",
        licensePlate: "71-8474",
        tdQty: 56,
        tbQty: 0,
        totalQty: 56,
        remainingCapacity: 16,
        runningGapTd: 0,
        runningGapTb: 0,
        departureTime: "08:30",
        status: "completed",
        note: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  );
  assert.equal(after200.tdDelivered, 200);
  assert.equal(after200.tdGap, 0);
  assert.equal(after200.tdStatus, "completed");
  assert.equal(after200.overallStatus, "completed");

  // Excel screenshot exact numbers:
  // TD: Plan 3510, Stock LG 99; TB: Plan 268, Stock LG 176
  // Trips: 1: TB 72, 2: TB 72, 3: TD 72, 4: TD 72, 5: TD 72, 6: TB 72, 7: TB 72, 8: TD 72, 9: TD 72, 10: TD 72
  const excelPlan = {
    deliveryDate: "2026-11-30",
    tdPlan: 3510,
    tbPlan: 268,
    tdStockLg: 99,
    tbStockLg: 176,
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

test("repository seeds all 11 exact vendor trucks and handles Stock LG + multi-date CRUD", async () => {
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

  // Set plan + Stock LG for dateA: TD Plan 1000, Stock LG 800 (need 200); TB Plan 268, Stock LG 176 (need 92)
  const afterPlan = await upsertDailyPlan({
    date: dateA,
    tdPlan: 1000,
    tbPlan: 268,
    tdStockLg: 800,
    tbStockLg: 176,
  });
  assert.equal(afterPlan.plan.tdStockLg, 800);
  assert.equal(afterPlan.plan.tbStockLg, 176);
  assert.equal(afterPlan.summary.tdNetToDeliver, 200);
  assert.equal(afterPlan.summary.tbNetToDeliver, 92);
  assert.equal(afterPlan.summary.tdGap, -200);
  assert.equal(afterPlan.summary.tbGap, -92);
  assert.equal(afterPlan.summary.totalGap, -292);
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

  // Trip 1: Truck #1 delivers 72 TD at 07:30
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
  assert.equal(t1.data.trips[0].runningGapTd, -128);
  assert.equal(t1.data.trips[0].runningGapTb, -92);

  // Trip 2: Same Truck #1 delivers 0 TD + 72 TB in_progress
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
  assert.equal(t2.data.trips[1].runningGapTd, -128);
  assert.equal(t2.data.trips[1].runningGapTb, -20);

  // Edit trip 2 to completed and 20 TD + 52 TB
  const edited = await updateTrip(t2.createdTripId, {
    status: "completed",
    tdQty: 20,
    tbQty: 52,
  });
  assert.equal(edited.summary.tdGap, -108);
  assert.equal(edited.summary.tbGap, -40);

  // CSV export checks (BOM, Stock LG, Gap TD/TB, formula neutralization)
  const csv = buildDailyCsv(edited);
  assert.ok(csv.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
  assert.ok(csv.includes("Stock LG"));
  assert.ok(csv.includes("Gap TD"));
  assert.ok(csv.includes("Gap TB"));
  assert.ok(csv.includes("AJQ75298110"));
  assert.ok(csv.includes("AJQ75298114"));
  assert.ok(csv.includes('"มี Small part, รอบเช้า"'));
  assert.ok(csv.includes("'=FORMULA_TEST"));

  // Delete trip 1 and verify sequential renumbering (remaining becomes #1)
  const afterDel = await deleteTrip(t1.createdTripId);
  assert.equal(afterDel.trips.length, 1);
  assert.equal(afterDel.trips[0].tripNumber, 1);

  // Historical date B stays completely isolated
  const histPlan = await upsertDailyPlan({
    date: dateB,
    tdPlan: 72,
    tbPlan: 72,
    tdStockLg: 10,
    tbStockLg: 20,
  });
  assert.equal(histPlan.trips.length, 0);
  assert.equal(histPlan.summary.tdGap, -62);
  assert.equal(histPlan.summary.tbGap, -52);

  assert.equal(escapeCsvCell('a,"b"\nc'), '"a,""b""\nc"');
});
