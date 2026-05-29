-- Migrations 0000_init.sql
-- Setup D1 SQLite schema for FinVault Personal Ledger

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  vendor TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  source_type TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);

CREATE TABLE IF NOT EXISTS budgets (
  category TEXT PRIMARY KEY,
  limit_amount REAL NOT NULL
);
