import assert from "node:assert/strict";
import test from "node:test";
import {
  computeDailySummary,
  defaultTripStatus,
  nextTripStatus,
  validatePlanQuantities,
  validateTripQuantities,
} from "../src/lib/calculations";
import { SEEDED_TRUCKS, TRUCK_CAPACITY } from "../src/lib/constants";
import { buildDailyCsv, escapeCsvCell } from "../src/lib/csv";
import {
  createTrip,
  deleteTrip,
  DomainError,
  getDailyData,
  updateTrip,
  upsertDailyPlan,
} from "../src/lib/repository";

test("capacity validation strictly enforces TD >= 0, TB >= 0, TD + TB <= 72", () => {
  assert.deepEqual(validateTripQuantities(72, 0), { ok: true, tdQty: 72, tbQty: 0 });
  assert.deepEqual(validateTripQuantities(0, 72), { ok: true, tdQty: 0, tbQty: 72 });
  assert.deepEqual(validateTripQuantities(36, 36), { ok: true, tdQty: 36, tbQty: 36 });
  assert.deepEqual(validateTripQuantities(0, 0), { ok: true, tdQty: 0, tbQty: 0 });

  const over = validateTripQuantities(40, 33);
  assert.equal(over.ok, false);

  const negTd = validateTripQuantities(-1, 10);
  assert.equal(negTd.ok, false);

  const negTb = validateTripQuantities(10, -5);
  assert.equal(negTb.ok, false);

  const floatVal = validateTripQuantities(10.5, 10);
  assert.equal(floatVal.ok, false);

  assert.equal(TRUCK_CAPACITY, 72);
});

test("plan validation enforces non-negative bounded integers", () => {
  assert.deepEqual(validatePlanQuantities(500, 300), {
    ok: true,
    tdPlan: 500,
    tbPlan: 300,
  });
  assert.equal(validatePlanQuantities(-1, 100).ok, false);
  assert.equal(validatePlanQuantities(100, 100001).ok, false);
});

test("trip status defaults and quick toggle cycle", () => {
  assert.equal(defaultTripStatus(36, 36), "completed");
  assert.equal(defaultTripStatus(0, 0), "waiting");
  assert.equal(nextTripStatus("waiting"), "in_progress");
  assert.equal(nextTripStatus("in_progress"), "completed");
  assert.equal(nextTripStatus("completed"), "waiting");
});

test("repository seeds all 11 exact vendor trucks and handles multi-date CRUD + Gap math", async () => {
  // Ensure local PGlite is used during test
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
  assert.equal(initial.summary.overallStatus, "waiting");
  assert.equal(initial.summary.truckStatusCounts.waiting, 11);

  // Set plan for dateA: TD 200, TB 100 (Total 300)
  const afterPlan = await upsertDailyPlan({ date: dateA, tdPlan: 200, tbPlan: 100 });
  assert.equal(afterPlan.summary.tdPlan, 200);
  assert.equal(afterPlan.summary.tbPlan, 100);
  assert.equal(afterPlan.summary.totalPlan, 300);
  assert.equal(afterPlan.summary.tdGap, 200);
  assert.equal(afterPlan.summary.tbGap, 100);
  assert.equal(afterPlan.summary.totalGap, 300);
  assert.equal(afterPlan.summary.overallStatus, "waiting");

  // Reject over-capacity trip at backend layer
  await assert.rejects(
    () =>
      createTrip({
        date: dateA,
        truckId: 1,
        tdQty: 50,
        tbQty: 23,
      }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );

  // Trip 1: Truck #1 (72-5853 นายสุวิทย์) delivers 72 TD
  const t1 = await createTrip({
    date: dateA,
    truckId: 1,
    tdQty: 72,
    tbQty: 0,
    note: "รอบเช้า, สาย A",
  });
  assert.equal(t1.data.trips.length, 1);
  assert.equal(t1.data.trips[0].tripNumber, 1);
  assert.equal(t1.data.trips[0].status, "completed");
  assert.equal(t1.data.summary.tdDelivered, 72);
  assert.equal(t1.data.summary.tdGap, 128);
  assert.equal(t1.data.summary.totalGap, 228);
  assert.equal(t1.data.summary.overallStatus, "in_progress");
  assert.equal(t1.data.summary.truckStatusCounts.completed, 1);
  assert.equal(t1.data.summary.truckStatusCounts.waiting, 10);

  // Trip 2: Same Truck #1 delivers second trip (36 TD + 36 TB = 72) in_progress
  const t2 = await createTrip({
    date: dateA,
    truckId: 1,
    tdQty: 36,
    tbQty: 36,
    status: "in_progress",
    note: "=FORMULA_TEST",
  });
  assert.equal(t2.data.trips.length, 2);
  assert.equal(t2.data.trips[1].tripNumber, 2);
  assert.equal(t2.data.summary.tdDelivered, 108);
  assert.equal(t2.data.summary.tbDelivered, 36);
  assert.equal(t2.data.summary.tdGap, 92);
  assert.equal(t2.data.summary.tbGap, 64);
  assert.equal(t2.data.summary.totalGap, 156);
  // Truck #1 has 1 completed + 1 in_progress => truck status is in_progress
  assert.equal(t2.data.summary.truckStatusCounts.in_progress, 1);
  assert.equal(t2.data.summary.truckStatusCounts.completed, 0);
  assert.equal(t2.data.summary.truckStatusCounts.waiting, 10);

  // Trip 3: Truck #2 delivers 50 TD + 20 TB = 70 (remaining 2)
  const t3 = await createTrip({
    date: dateA,
    truckId: 2,
    tdQty: 50,
    tbQty: 20,
    status: "completed",
  });
  assert.equal(t3.data.trips[2].tripNumber, 3);
  assert.equal(t3.data.trips[2].remainingCapacity, 2);
  assert.equal(t3.data.summary.truckStatusCounts.completed, 1);
  assert.equal(t3.data.summary.truckStatusCounts.in_progress, 1);
  assert.equal(t3.data.summary.truckStatusCounts.waiting, 9);

  // Edit trip 2 to completed and update qty; reject > 72 on edit
  await assert.rejects(
    () => updateTrip(t2.createdTripId, { tdQty: 60, tbQty: 20 }),
    (err: unknown) => err instanceof DomainError && err.statusCode === 400,
  );
  const edited = await updateTrip(t2.createdTripId, {
    status: "completed",
    tdQty: 40,
    tbQty: 32,
  });
  assert.equal(edited.summary.tdDelivered, 72 + 40 + 50);
  assert.equal(edited.summary.tbDelivered, 0 + 32 + 20);
  assert.equal(edited.summary.truckStatusCounts.completed, 2);
  assert.equal(edited.summary.truckStatusCounts.in_progress, 0);
  assert.equal(edited.summary.truckStatusCounts.waiting, 9);

  // CSV export checks (BOM, Thai labels, part codes, escaping, formula neutralization)
  const csv = buildDailyCsv(edited);
  assert.ok(csv.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
  assert.ok(csv.includes("AJQ75298110"));
  assert.ok(csv.includes("AJQ75298114"));
  assert.ok(csv.includes('"รอบเช้า, สาย A"'));
  assert.ok(csv.includes("'=FORMULA_TEST"));
  assert.ok(csv.includes("72-5853"));
  assert.ok(csv.includes("72-5313"));

  // Delete trip 2 and verify sequential renumbering (1, 2)
  const afterDel = await deleteTrip(t2.createdTripId);
  assert.equal(afterDel.trips.length, 2);
  assert.deepEqual(
    afterDel.trips.map((t) => t.tripNumber),
    [1, 2],
  );

  // Historical date B stays completely isolated
  const histPlan = await upsertDailyPlan({ date: dateB, tdPlan: 72, tbPlan: 72 });
  assert.equal(histPlan.trips.length, 0);
  assert.equal(histPlan.summary.totalPlan, 144);
  assert.ok(histPlan.historyDates.includes(dateA));
  assert.ok(histPlan.historyDates.includes(dateB));

  // Verify completed overall status when both TD and TB reach plan
  const completeSummary = computeDailySummary(
    { deliveryDate: dateB, tdPlan: 72, tbPlan: 72, updatedAt: null },
    initial.trucks,
    [
      {
        id: 100,
        deliveryDate: dateB,
        tripNumber: 1,
        truckId: 1,
        driverName: "นายสุวิทย์",
        licensePlate: "72-5853",
        tdQty: 72,
        tbQty: 0,
        totalQty: 72,
        remainingCapacity: 0,
        status: "completed",
        note: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 101,
        deliveryDate: dateB,
        tripNumber: 2,
        truckId: 2,
        driverName: "นายสุมิตร",
        licensePlate: "72-4615",
        tdQty: 0,
        tbQty: 72,
        totalQty: 72,
        remainingCapacity: 0,
        status: "completed",
        note: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  );
  assert.equal(completeSummary.tdGap, 0);
  assert.equal(completeSummary.tbGap, 0);
  assert.equal(completeSummary.totalGap, 0);
  assert.equal(completeSummary.overallStatus, "completed");
  assert.equal(completeSummary.tdStatus, "completed");
  assert.equal(completeSummary.tbStatus, "completed");

  assert.equal(escapeCsvCell('a,"b"\nc'), '"a,""b""\nc"');
});
