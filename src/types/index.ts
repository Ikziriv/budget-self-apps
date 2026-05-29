export interface Transaction {
  id: string;
  vendor: string;      // Will be stored client-side encrypted in D1
  amount: number;      // Will be stored client-side encrypted in D1
  date: string;        // YYYY-MM-DD
  category: string;
  source_type: 'manual' | 'ocr' | 'chat' | 'voice' | 'bank_sync';
  notes?: string;      // Will be stored client-side encrypted in D1
  currency: string;    // Currency code (e.g. 'USD', 'EUR')
  exchange_rate: number; // exchange rate relative to USD base
  encrypted_payload?: string; // Client-side zero-knowledge encrypted payload
}

export interface Budget {
  category: string;
  limit_amount: number;
}

export interface BillReminder {
  id: string;
  merchant: string;
  amount: number;
  category: string;
  due_date: string;
  frequency: 'once' | 'weekly' | 'monthly' | 'yearly';
  is_paid: boolean;
}

export interface BankAccount {
  id: string;
  institution_name: string;
  account_name: string;
  balance: number;
  currency: string;
  status: 'connected' | 'error' | 'disconnected';
  last_synced: string;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
}

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  module: string;
  message: string;
  details?: string;
}
