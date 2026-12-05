export const TRUCK_CAPACITY = 72;
export const MAX_PLAN_QTY = 100000;
export const MAX_TRIPS_PER_DAY = 500;
export const MAX_NOTE_LENGTH = 300;
export const MAX_MOTOR_ENTRIES_PER_DAY = 500;

/** Pieces per รถคาท for Motor New Motech */
export const MOTOR_PCS_PER_CART = 40;
/** Soft capacity hint: ~8–9 รถคาท per delivery truck (UI warning only) */
export const MOTOR_CARTS_PER_TRUCK_HINT = 9;

export const PARTS = {
  TD: {
    code: "AJQ75298110",
    label: "TD",
    fullLabel: "TD (AJQ75298110)",
  },
  TB: {
    code: "AJQ75298114",
    label: "TB",
    fullLabel: "TB (AJQ75298114)",
  },
  MOTOR: {
    code: "EAU39302545",
    label: "Motor New Motech",
    fullLabel: "Motor New Motech (EAU39302545)",
    shortLabel: "Motor",
  },
} as const;

export const STATUS_META = {
  completed: {
    key: "completed",
    label: "ส่งจบ",
    shortLabel: "ส่งจบ",
    description: "ส่งครบตามแผน / ปิดเที่ยวแล้ว",
  },
  in_progress: {
    key: "in_progress",
    label: "ส่งอยู่",
    shortLabel: "ส่งอยู่",
    description: "กำลังดำเนินการส่ง",
  },
  waiting: {
    key: "waiting",
    label: "รอส่ง",
    shortLabel: "รอส่ง",
    description: "ยังไม่เริ่มส่ง",
  },
} as const;

export const SEEDED_TRUCKS = [
  { id: 1, driverName: "นายสุวิทย์", licensePlate: "72-5853", capacity: 72, displayOrder: 1 },
  { id: 2, driverName: "นายสุมิตร", licensePlate: "72-4615", capacity: 72, displayOrder: 2 },
  { id: 3, driverName: "นายอดุลย์", licensePlate: "71-8474", capacity: 72, displayOrder: 3 },
  { id: 4, driverName: "นายแทน", licensePlate: "71-8508", capacity: 72, displayOrder: 4 },
  { id: 5, driverName: "นายเฉลิมพงษ์", licensePlate: "72-5430", capacity: 72, displayOrder: 5 },
  { id: 6, driverName: "นายประยงค์", licensePlate: "70-5821", capacity: 72, displayOrder: 6 },
  { id: 7, driverName: "นายธีรภัทร", licensePlate: "72-0213", capacity: 72, displayOrder: 7 },
  { id: 8, driverName: "นายสมคิด", licensePlate: "72-9097", capacity: 72, displayOrder: 8 },
  { id: 9, driverName: "นายสุพจน์", licensePlate: "72-9016", capacity: 72, displayOrder: 9 },
  { id: 10, driverName: "นายประกฤษฏิ์", licensePlate: "72-0042", capacity: 72, displayOrder: 10 },
  { id: 11, driverName: "นายสุนันต์", licensePlate: "72-5313", capacity: 72, displayOrder: 11 },
  { id: 12, driverName: "ไม่ระบุ", licensePlate: "68-6593", capacity: 72, displayOrder: 12 },
  { id: 13, driverName: "ไม่ระบุ", licensePlate: "70-5036", capacity: 72, displayOrder: 13 },
  { id: 14, driverName: "ไม่ระบุ", licensePlate: "83-4662", capacity: 72, displayOrder: 14 },
] as const;

export const BANGKOK_TIMEZONE = "Asia/Bangkok";
