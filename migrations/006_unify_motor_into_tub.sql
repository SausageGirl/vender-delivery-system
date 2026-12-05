-- Unify Motor New Motech into Tub/Drum daily_plans + delivery_trips.
-- Begin stock → motor_stock_lg; Motor deliveries → delivery_trips.motor_qty with nullable truck_id.
-- Idempotent column adds; best-effort data copy from motor_* tables when present.

ALTER TABLE daily_plans
  ADD COLUMN IF NOT EXISTS motor_plan INTEGER NOT NULL DEFAULT 0 CHECK (motor_plan >= 0);

ALTER TABLE daily_plans
  ADD COLUMN IF NOT EXISTS motor_stock_lg INTEGER NOT NULL DEFAULT 0 CHECK (motor_stock_lg >= 0);

ALTER TABLE daily_plans
  ADD COLUMN IF NOT EXISTS motor_ng INTEGER NOT NULL DEFAULT 0 CHECK (motor_ng >= 0);

ALTER TABLE delivery_trips
  ADD COLUMN IF NOT EXISTS motor_qty INTEGER NOT NULL DEFAULT 0 CHECK (motor_qty >= 0);

-- Allow Motor-only trips without a plate/driver (ไม่ระบุรถ)
ALTER TABLE delivery_trips
  ALTER COLUMN truck_id DROP NOT NULL;

-- Copy Motor begin stock into existing daily plans
UPDATE daily_plans d
SET motor_stock_lg = m.begin_stock,
    updated_at = NOW()
FROM motor_daily_plans m
WHERE d.delivery_date = m.delivery_date
  AND d.motor_stock_lg = 0
  AND m.begin_stock > 0;

-- Insert daily plans for Motor-only dates missing from daily_plans
INSERT INTO daily_plans (
  delivery_date, td_plan, tb_plan, td_stock_lg, tb_stock_lg, td_ng, tb_ng,
  motor_plan, motor_stock_lg, motor_ng, updated_at
)
SELECT
  m.delivery_date, 0, 0, 0, 0, 0, 0, 0, m.begin_stock, 0, NOW()
FROM motor_daily_plans m
LEFT JOIN daily_plans d ON d.delivery_date = m.delivery_date
WHERE d.delivery_date IS NULL;

-- Migrate Motor inbound rounds into delivery_trips (skip duplicates by matching key fields)
INSERT INTO delivery_trips (
  delivery_date, trip_number, truck_id, td_qty, tb_qty, motor_qty,
  departure_time, status, note, created_at, updated_at
)
SELECT
  e.delivery_date,
  COALESCE(x.max_num, 0) + e.entry_number,
  NULL,
  0,
  0,
  e.qty_pcs,
  e.arrival_time,
  'completed',
  CASE WHEN e.note IS NULL OR e.note = '' THEN 'Motor New Motech' ELSE e.note END,
  e.created_at,
  e.updated_at
FROM motor_inbound_entries e
LEFT JOIN (
  SELECT delivery_date, MAX(trip_number) AS max_num
  FROM delivery_trips
  GROUP BY delivery_date
) x ON x.delivery_date = e.delivery_date
WHERE NOT EXISTS (
  SELECT 1
  FROM delivery_trips t
  WHERE t.delivery_date = e.delivery_date
    AND t.motor_qty = e.qty_pcs
    AND t.truck_id IS NULL
    AND t.td_qty = 0
    AND t.tb_qty = 0
    AND COALESCE(t.departure_time, '') = COALESCE(e.arrival_time, '')
);
