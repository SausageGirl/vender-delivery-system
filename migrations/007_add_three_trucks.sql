-- Add 3 Tub/Drum fleet trucks after existing display_order 1–11.
-- Driver names unknown → placeholder ไม่ระบุ (do not invent real names).
-- Idempotent: insert if missing; correct plate for id 13 if a prior typo was applied.

INSERT INTO trucks (id, driver_name, license_plate, capacity, display_order, active) VALUES
  (12, 'ไม่ระบุ', '68-6593', 72, 12, TRUE),
  (13, 'ไม่ระบุ', '70-5036', 72, 13, TRUE),
  (14, 'ไม่ระบุ', '83-4662', 72, 14, TRUE)
ON CONFLICT (id) DO UPDATE SET
  license_plate = EXCLUDED.license_plate,
  driver_name = EXCLUDED.driver_name,
  capacity = EXCLUDED.capacity,
  display_order = EXCLUDED.display_order,
  active = EXCLUDED.active;
