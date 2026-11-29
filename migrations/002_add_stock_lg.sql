ALTER TABLE daily_plans
  ADD COLUMN IF NOT EXISTS td_stock_lg INTEGER NOT NULL DEFAULT 0 CHECK (td_stock_lg >= 0);

ALTER TABLE daily_plans
  ADD COLUMN IF NOT EXISTS tb_stock_lg INTEGER NOT NULL DEFAULT 0 CHECK (tb_stock_lg >= 0);

ALTER TABLE delivery_trips
  ADD COLUMN IF NOT EXISTS departure_time TEXT NOT NULL DEFAULT '';
