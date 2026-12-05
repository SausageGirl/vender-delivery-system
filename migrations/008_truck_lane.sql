-- Tag trucks by delivery lane: tub (original 11) vs motor (3 plates).
-- Idempotent.

ALTER TABLE trucks
  ADD COLUMN IF NOT EXISTS lane TEXT NOT NULL DEFAULT 'tub'
    CHECK (lane IN ('tub', 'motor'));

UPDATE trucks
SET lane = 'tub'
WHERE id BETWEEN 1 AND 11;

UPDATE trucks
SET lane = 'motor'
WHERE license_plate IN ('68-6593', '70-5036', '83-4662');

-- Ensure motor plates exist and are tagged (in case 007 was skipped)
INSERT INTO trucks (id, driver_name, license_plate, capacity, display_order, active, lane) VALUES
  (12, 'ไม่ระบุ', '68-6593', 72, 12, TRUE, 'motor'),
  (13, 'ไม่ระบุ', '70-5036', 72, 13, TRUE, 'motor'),
  (14, 'ไม่ระบุ', '83-4662', 72, 14, TRUE, 'motor')
ON CONFLICT (id) DO UPDATE SET
  license_plate = EXCLUDED.license_plate,
  driver_name = EXCLUDED.driver_name,
  display_order = EXCLUDED.display_order,
  active = EXCLUDED.active,
  lane = 'motor';
