-- Motor New Motech (EAU39302545) daily begin stock + inbound rounds (1 คันรถ / รอบ)
-- Unit of entry = round number (รอบที่), not driver/plate. truck_id kept nullable unused.
-- Idempotent: safe to re-run via CREATE IF NOT EXISTS / indexes.

CREATE TABLE IF NOT EXISTS motor_daily_plans (
  delivery_date TEXT PRIMARY KEY CHECK (delivery_date ~ '^\d{4}-\d{2}-\d{2}$'),
  begin_stock INTEGER NOT NULL DEFAULT 0 CHECK (begin_stock >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS motor_inbound_entries (
  id SERIAL PRIMARY KEY,
  delivery_date TEXT NOT NULL CHECK (delivery_date ~ '^\d{4}-\d{2}-\d{2}$'),
  entry_number INTEGER NOT NULL CHECK (entry_number >= 1),
  qty_pcs INTEGER NOT NULL DEFAULT 0 CHECK (qty_pcs >= 0),
  truck_id INTEGER NULL REFERENCES trucks(id),
  arrival_time TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_motor_inbound_date_entry
  ON motor_inbound_entries (delivery_date, entry_number, id);

CREATE INDEX IF NOT EXISTS idx_motor_inbound_date_truck
  ON motor_inbound_entries (delivery_date, truck_id);
