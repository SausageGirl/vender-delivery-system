import { attachRunningGaps, computeDailySummary } from "./calculations";
import type {
  DailyDataResponse,
  DailyPlan,
  DeliveryLane,
  DeliveryTrip,
  Truck,
} from "./types";

export function isDeliveryLane(value: unknown): value is DeliveryLane {
  return value === "tub" || value === "motor";
}

export function laneLabel(lane: DeliveryLane): string {
  return lane === "tub" ? "Tub / Drum" : "Motor";
}

export function isTubTrip(trip: DeliveryTrip): boolean {
  return trip.motorQty === 0;
}

export function isMotorTrip(trip: DeliveryTrip): boolean {
  return trip.motorQty > 0;
}

export function tripBelongsToLane(
  trip: DeliveryTrip,
  lane: DeliveryLane,
): boolean {
  return lane === "tub" ? isTubTrip(trip) : isMotorTrip(trip);
}

export function filterTrucksByLane(
  trucks: Truck[],
  lane: DeliveryLane,
): Truck[] {
  return trucks.filter((t) => t.lane === lane);
}

/** Zero out the inactive lane's plan fields so KPI totals stay lane-scoped. */
export function planForLane(plan: DailyPlan, lane: DeliveryLane): DailyPlan {
  if (lane === "tub") {
    return {
      ...plan,
      motorPlan: 0,
      motorStockLg: 0,
      motorNg: 0,
    };
  }
  return {
    ...plan,
    tdPlan: 0,
    tbPlan: 0,
    tdStockLg: 0,
    tbStockLg: 0,
    tdNg: 0,
    tbNg: 0,
  };
}

/**
 * Scope daily data to one tab: filtered fleet + trips, recomputed summary.
 * Plan object keeps full values for editing; summary uses lane-zeroed plan.
 */
export function scopeDailyData(
  data: DailyDataResponse,
  lane: DeliveryLane,
): DailyDataResponse {
  const trucks = filterTrucksByLane(data.trucks, lane);
  const rawTrips = data.trips
    .filter((t) => tripBelongsToLane(t, lane))
    .map((t) => ({
      ...t,
      runningGapTd: 0,
      runningGapTb: 0,
      runningGapMotor: 0,
    }));
  const scopedPlan = planForLane(data.plan, lane);
  const trips = attachRunningGaps(scopedPlan, rawTrips);
  const summary = computeDailySummary(scopedPlan, trucks, trips);
  return {
    ...data,
    trucks,
    trips,
    summary,
  };
}
