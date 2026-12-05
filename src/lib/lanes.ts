import { attachRunningGaps, computeDailySummary } from "./calculations";
import type {
  DailyDataResponse,
  DailyPlan,
  DeliveryLane,
  DeliveryTrip,
  TripLane,
  Truck,
} from "./types";

export function isDeliveryLane(value: unknown): value is DeliveryLane {
  return value === "tub" || value === "motor";
}

export function isTripLane(value: unknown): value is TripLane {
  return value === "tub_drum" || value === "motor";
}

/** Map UI / truck fleet tab → durable trip.lane value */
export function uiLaneToTripLane(lane: DeliveryLane): TripLane {
  return lane === "motor" ? "motor" : "tub_drum";
}

export function tripLaneToUiLane(lane: TripLane): DeliveryLane {
  return lane === "motor" ? "motor" : "tub";
}

export function parseTripLane(value: unknown): TripLane {
  if (value === "motor") return "motor";
  if (value === "tub_drum" || value === "tub") return "tub_drum";
  return "tub_drum";
}

/**
 * Infer trip lane from quantities (migration backfill / legacy fallback only).
 * Prefer explicit trip.lane once persisted.
 */
export function inferTripLaneFromQty(
  tdQty: number,
  tbQty: number,
  motorQty: number,
): TripLane {
  if (motorQty > 0 && tdQty === 0 && tbQty === 0) return "motor";
  return "tub_drum";
}

export function laneLabel(lane: DeliveryLane): string {
  return lane === "tub" ? "Tub / Drum" : "Motor";
}

export function isTubTrip(trip: DeliveryTrip): boolean {
  return trip.lane === "tub_drum";
}

export function isMotorTrip(trip: DeliveryTrip): boolean {
  return trip.lane === "motor";
}

export function tripBelongsToLane(
  trip: DeliveryTrip,
  lane: DeliveryLane,
): boolean {
  return trip.lane === uiLaneToTripLane(lane);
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
 * Drop opposite-path quantities so KPI totals cannot bleed across tabs
 * even if a trip row somehow carries mixed qty.
 */
export function tripsForLane(
  trips: DeliveryTrip[],
  lane: DeliveryLane,
): DeliveryTrip[] {
  return trips
    .filter((t) => tripBelongsToLane(t, lane))
    .map((t) => {
      if (lane === "motor") {
        return {
          ...t,
          tdQty: 0,
          tbQty: 0,
          totalQty: t.motorQty,
          remainingCapacity: 0,
          runningGapTd: 0,
          runningGapTb: 0,
          runningGapMotor: 0,
        };
      }
      return {
        ...t,
        motorQty: 0,
        totalQty: t.tdQty + t.tbQty,
        remainingCapacity: Math.max(0, t.remainingCapacity),
        runningGapTd: 0,
        runningGapTb: 0,
        runningGapMotor: 0,
      };
    });
}

/**
 * Scope daily data to one tab: filtered fleet + trips, recomputed summary.
 * Trips are filtered by durable trip.lane (not by qty inference).
 * Plan + delivered qty for the inactive path are zeroed before Gap / Needed / totals.
 */
export function scopeDailyData(
  data: DailyDataResponse,
  lane: DeliveryLane,
): DailyDataResponse {
  const trucks = filterTrucksByLane(data.trucks, lane);
  const rawTrips = tripsForLane(data.trips, lane);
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
