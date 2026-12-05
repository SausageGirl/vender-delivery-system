-- Allocate trip_number per (delivery_date, lane), not globally per date.
-- Renumber existing rows within each date+lane by created_at, id.
-- Idempotent: re-running yields the same 1..N sequence per group.

WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY delivery_date, COALESCE(lane, 'tub_drum')
      ORDER BY created_at ASC, id ASC
    ) AS new_num
  FROM delivery_trips
)
UPDATE delivery_trips AS t
SET trip_number = ranked.new_num,
    updated_at = t.updated_at
FROM ranked
WHERE t.id = ranked.id
  AND t.trip_number IS DISTINCT FROM ranked.new_num;

CREATE INDEX IF NOT EXISTS idx_delivery_trips_date_lane_trip
  ON delivery_trips (delivery_date, lane, trip_number, id);
