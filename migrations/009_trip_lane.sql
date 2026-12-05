-- Durable trip lane so Tub/Drum and Motor tabs never share trip rows.
-- Values: tub_drum | motor. Idempotent.

ALTER TABLE delivery_trips
  ADD COLUMN IF NOT EXISTS lane TEXT NOT NULL DEFAULT 'tub_drum';

-- Backfill from quantities (Motor-only rounds → motor; all others → tub_drum).
UPDATE delivery_trips
SET lane = 'motor'
WHERE COALESCE(motor_qty, 0) > 0
  AND COALESCE(td_qty, 0) = 0
  AND COALESCE(tb_qty, 0) = 0;

UPDATE delivery_trips
SET lane = 'tub_drum'
WHERE NOT (
  COALESCE(motor_qty, 0) > 0
  AND COALESCE(td_qty, 0) = 0
  AND COALESCE(tb_qty, 0) = 0
);

ALTER TABLE delivery_trips
  DROP CONSTRAINT IF EXISTS chk_delivery_trips_lane;

ALTER TABLE delivery_trips
  ADD CONSTRAINT chk_delivery_trips_lane
  CHECK (lane IN ('tub_drum', 'motor'));

CREATE INDEX IF NOT EXISTS idx_delivery_trips_date_lane
  ON delivery_trips (delivery_date, lane);
