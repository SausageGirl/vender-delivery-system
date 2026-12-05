export type DeliveryStatus = "waiting" | "in_progress" | "completed";

/** UI / truck fleet lane: Tub-Drum vs Motor */
export type DeliveryLane = "tub" | "motor";

/** Durable trip path stored on delivery_trips.lane */
export type TripLane = "tub_drum" | "motor";

export interface Truck {
  id: number;
  driverName: string;
  licensePlate: string;
  capacity: number;
  displayOrder: number;
  lane: DeliveryLane;
}

export interface DailyPlan {
  deliveryDate: string;
  tdPlan: number;
  tbPlan: number;
  tdStockLg: number;
  tbStockLg: number;
  tdNg: number;
  tbNg: number;
  /** Motor New Motech Total Plan */
  motorPlan: number;
  /** Motor Begin stock (Stock LG equivalent) */
  motorStockLg: number;
  motorNg: number;
  updatedAt: string | null;
}

export interface DeliveryTrip {
  id: number;
  deliveryDate: string;
  tripNumber: number;
  /** null = ไม่ระบุรถ (Motor-only / unspecified truck) */
  truckId: number | null;
  driverName: string;
  licensePlate: string;
  /** Durable tab path — never infer display isolation from qty alone */
  lane: TripLane;
  tdQty: number;
  tbQty: number;
  motorQty: number;
  totalQty: number;
  remainingCapacity: number;
  runningGapTd: number;
  runningGapTb: number;
  runningGapMotor: number;
  departureTime: string;
  status: DeliveryStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface TruckDailySummary {
  truck: Truck;
  tripCount: number;
  tdDelivered: number;
  tbDelivered: number;
  motorDelivered: number;
  totalDelivered: number;
  status: DeliveryStatus;
  completedTrips: number;
  inProgressTrips: number;
  waitingTrips: number;
}

export interface DailySummary {
  tdPlan: number;
  tbPlan: number;
  motorPlan: number;
  totalPlan: number;
  tdStockLg: number;
  tbStockLg: number;
  motorStockLg: number;
  totalStockLg: number;
  tdNg: number;
  tbNg: number;
  motorNg: number;
  totalNg: number;
  /** ต้องส่งเพิ่ม: max(0, Total Plan − Stock LG − NG) */
  tdNetToDeliver: number;
  tbNetToDeliver: number;
  motorNetToDeliver: number;
  totalNetToDeliver: number;
  tdDelivered: number;
  tbDelivered: number;
  motorDelivered: number;
  totalDelivered: number;
  /** Signed Gap: Stock LG + Delivered − NG − Total Plan */
  tdGap: number;
  tbGap: number;
  motorGap: number;
  totalGap: number;
  tdProgressPct: number;
  tbProgressPct: number;
  motorProgressPct: number;
  totalProgressPct: number;
  tdStatus: DeliveryStatus;
  tbStatus: DeliveryStatus;
  motorStatus: DeliveryStatus;
  overallStatus: DeliveryStatus;
  totalTrips: number;
  tripStatusCounts: {
    completed: number;
    in_progress: number;
    waiting: number;
  };
  truckStatusCounts: {
    completed: number;
    in_progress: number;
    waiting: number;
    total: number;
  };
  truckSummaries: TruckDailySummary[];
  motorCartsDelivered: number;
  motorOverCartHint: boolean;
}

export interface DailyDataResponse {
  date: string;
  plan: DailyPlan;
  trucks: Truck[];
  trips: DeliveryTrip[];
  summary: DailySummary;
  historyDates: string[];
  serverTime: string;
}
