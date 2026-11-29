export type DeliveryStatus = "waiting" | "in_progress" | "completed";

export interface Truck {
  id: number;
  driverName: string;
  licensePlate: string;
  capacity: number;
  displayOrder: number;
}

export interface DailyPlan {
  deliveryDate: string;
  tdPlan: number;
  tbPlan: number;
  tdStockLg: number;
  tbStockLg: number;
  tdNg: number;
  tbNg: number;
  updatedAt: string | null;
}

export interface DeliveryTrip {
  id: number;
  deliveryDate: string;
  tripNumber: number;
  truckId: number;
  driverName: string;
  licensePlate: string;
  tdQty: number;
  tbQty: number;
  totalQty: number;
  remainingCapacity: number;
  runningGapTd: number;
  runningGapTb: number;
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
  totalDelivered: number;
  status: DeliveryStatus;
  completedTrips: number;
  inProgressTrips: number;
  waitingTrips: number;
}

export interface DailySummary {
  tdPlan: number;
  tbPlan: number;
  totalPlan: number;
  tdStockLg: number;
  tbStockLg: number;
  totalStockLg: number;
  tdNg: number;
  tbNg: number;
  totalNg: number;
  tdNetToDeliver: number;
  tbNetToDeliver: number;
  totalNetToDeliver: number;
  tdDelivered: number;
  tbDelivered: number;
  totalDelivered: number;
  /** Signed Excel-style Gap: Stock LG + Delivered - NG - Total Plan (negative = still needed, >= 0 = completed/surplus) */
  tdGap: number;
  tbGap: number;
  totalGap: number;
  tdProgressPct: number;
  tbProgressPct: number;
  totalProgressPct: number;
  tdStatus: DeliveryStatus;
  tbStatus: DeliveryStatus;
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
