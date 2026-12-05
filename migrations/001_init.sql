CREATE TABLE IF NOT EXISTS trucks (
  id INTEGER PRIMARY KEY,
  driver_name TEXT NOT NULL,
  license_plate TEXT NOT NULL UNIQUE,
  capacity INTEGER NOT NULL DEFAULT 72 CHECK (capacity > 0),
  display_order INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS daily_plans (
  delivery_date TEXT PRIMARY KEY CHECK (delivery_date ~ '^\d{4}-\d{2}-\d{2}$'),
  td_plan INTEGER NOT NULL DEFAULT 0 CHECK (td_plan >= 0),
  tb_plan INTEGER NOT NULL DEFAULT 0 CHECK (tb_plan >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS delivery_trips (
  id SERIAL PRIMARY KEY,
  delivery_date TEXT NOT NULL CHECK (delivery_date ~ '^\d{4}-\d{2}-\d{2}$'),
  trip_number INTEGER NOT NULL CHECK (trip_number >= 1),
  truck_id INTEGER NOT NULL REFERENCES trucks(id),
  td_qty INTEGER NOT NULL DEFAULT 0 CHECK (td_qty >= 0),
  tb_qty INTEGER NOT NULL DEFAULT 0 CHECK (tb_qty >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('waiting', 'in_progress', 'completed')),
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_delivery_trips_capacity CHECK (td_qty + tb_qty <= 72)
);

CREATE INDEX IF NOT EXISTS idx_delivery_trips_date_trip
  ON delivery_trips (delivery_date, trip_number, id);

CREATE INDEX IF NOT EXISTS idx_delivery_trips_date_truck
  ON delivery_trips (delivery_date, truck_id);

INSERT INTO trucks (id, driver_name, license_plate, capacity, display_order, active) VALUES
  (1, 'นายสุวิทย์', '72-5853', 72, 1, TRUE),
  (2, 'นายสุมิตร', '72-4615', 72, 2, TRUE),
  (3, 'นายอดุลย์', '71-8474', 72, 3, TRUE),
  (4, 'นายแทน', '71-8508', 72, 4, TRUE),
  (5, 'นายเฉลิมพงษ์', '72-5430', 72, 5, TRUE),
  (6, 'นายประยงค์', '70-5821', 72, 6, TRUE),
  (7, 'นายธีรภัทร', '72-0213', 72, 7, TRUE),
  (8, 'นายสมคิด', '72-9097', 72, 8, TRUE),
  (9, 'นายสุพจน์', '72-9016', 72, 9, TRUE),
  (10, 'นายประกฤษฏิ์', '72-0042', 72, 10, TRUE),
  (11, 'นายสุนันต์', '72-5313', 72, 11, TRUE),
  (12, 'ไม่ระบุ', '68-6593', 72, 12, TRUE),
  (13, 'ไม่ระบุ', '70-5036', 72, 13, TRUE),
  (14, 'ไม่ระบุ', '83-4662', 72, 14, TRUE)
ON CONFLICT (id) DO NOTHING;
