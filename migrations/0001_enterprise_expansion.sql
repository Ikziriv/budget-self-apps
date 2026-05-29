-- Migrations 0001_enterprise_expansion.sql
-- Expand D1 SQLite database to support:
-- - Encrypted transactional payloads
-- - Multi-currency parameters (currency, exchange_rate)
-- - Bill reminders and recurring schedules
-- - Linked bank accounts settings

-- Alter transactions table to support base currency fields and base64 encrypted payloads
ALTER TABLE transactions ADD COLUMN currency TEXT DEFAULT 'USD';
ALTER TABLE transactions ADD COLUMN exchange_rate REAL DEFAULT 1.0;
-- The encrypted_payload column will hold JSON or base64 of encrypted vendor, amount, and notes (zero-knowledge)
ALTER TABLE transactions ADD COLUMN encrypted_payload TEXT;

-- Create bill reminders table
CREATE TABLE IF NOT EXISTS bill_reminders (
  id TEXT PRIMARY KEY,
  merchant TEXT NOT NULL,
  amount REAL NOT NULL,
  category TEXT NOT NULL,
  due_date TEXT NOT NULL,
  frequency TEXT NOT NULL,
  is_paid INTEGER DEFAULT 0
);

-- Create bank accounts table
CREATE TABLE IF NOT EXISTS bank_accounts (
  id TEXT PRIMARY KEY,
  institution_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  balance REAL NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  last_synced TEXT NOT NULL
);
