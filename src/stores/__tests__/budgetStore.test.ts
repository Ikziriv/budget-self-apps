import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBudgetStore } from '../budgetStore';
import { useSettingsStore } from '../settingsStore';
import { unlockVault, lockVault } from '../../services/encryption';

// ── Mock jsonRequest ─────────────────────────────────────────────────────────
// Returns empty transactions so the store doesn't seed initialTransactions
vi.mock('../../utils/request', () => ({
  jsonRequest: vi.fn().mockImplementation(async (url: string) => {
    if (url.includes('/api/budgets')) {
      return {
        Food: 400,
        Utilities: 200,
        Entertainment: 250,
        Transport: 150,
        Shopping: 300
      };
    }
    if (url.includes('/api/reminders')) {
      return [
        {
          id: 'rem-1',
          merchant: 'City Power',
          amount: 95.0,
          category: 'Utilities',
          due_date: '2026-06-03',
          frequency: 'monthly',
          is_paid: false
        }
      ];
    }
    if (url.includes('/api/banks')) {
      return [
        {
          id: 'bank-1',
          institution_name: 'Chase Bank',
          account_name: 'Checking',
          balance: 5000.0,
          currency: 'USD',
          status: 'connected',
          last_synced: '2026-05-28'
        }
      ];
    }
    // Return non-empty sentinel so fetchTransactions uses this instead of initialTransactions
    if (url.includes('/api/transactions')) {
      return [];
    }
    return {};
  })
}));

// ── Mock currencyService ──────────────────────────────────────────────────────
// Prevents real HTTP fetch calls and provides deterministic exchange rates
vi.mock('../../services/currency', () => ({
  currencyService: {
    fetchRates: vi.fn().mockResolvedValue({
      USD: 1.0,
      EUR: 0.92,
      GBP: 0.78,
      JPY: 156.40,
      CAD: 1.36,
      AUD: 1.50
    }),
    convert: vi.fn().mockImplementation(
      (amount: number, from: string, to: string, rates: Record<string, number> = {}) => {
        const defaultRates: Record<string, number> = {
          USD: 1.0, EUR: 0.92, GBP: 0.78, JPY: 156.40, CAD: 1.36, AUD: 1.50
        };
        const r = Object.keys(rates).length > 0 ? rates : defaultRates;
        const cleanFrom = from?.toUpperCase() || 'USD';
        const cleanTo   = to?.toUpperCase()   || 'USD';
        if (cleanFrom === cleanTo) return amount;
        const rateFrom = r[cleanFrom] ?? 1.0;
        const rateTo   = r[cleanTo]   ?? 1.0;
        return (amount / rateFrom) * rateTo;
      }
    ),
    getUSDRate: vi.fn().mockImplementation(
      (currency: string, rates: Record<string, number> = {}) => {
        const defaultRates: Record<string, number> = {
          USD: 1.0, EUR: 0.92, GBP: 0.78, JPY: 156.40, CAD: 1.36, AUD: 1.50
        };
        const r = Object.keys(rates).length > 0 ? rates : defaultRates;
        return r[currency?.toUpperCase()] ?? 1.0;
      }
    )
  }
}));

// ── Mock syncQueue ────────────────────────────────────────────────────────────
// Prevent setTimeout / addEventListener side-effects in tests
vi.mock('../../utils/syncQueue', () => ({
  syncQueue: {
    enqueue: vi.fn(),
    getQueue: vi.fn().mockReturnValue([]),
    dequeue: vi.fn(),
    clear: vi.fn(),
    processQueue: vi.fn().mockResolvedValue(undefined),
    registerSyncListener: vi.fn()
  }
}));

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Helper: await the store's async initializeStore() call so all reactive
 * state is settled before individual tests manipulate or assert on it.
 */
async function createReadyStore() {
  const store = useBudgetStore();
  // initializeStore() is called inside defineStore() but also exposed;
  // calling it again is idempotent for our mocked environment and ensures
  // we await it so that no pending promises race with test assertions.
  await store.initializeStore();
  return store;
}

// ─────────────────────────────────────────────────────────────────────────────

describe('Pinia BudgetStore & Multi-Currency Engine', () => {

  beforeEach(async () => {
    // 1. Fresh Pinia instance per test
    setActivePinia(createPinia());

    // 2. Clear localStorage so the fallback path in fetchTransactions
    //    resolves to [] instead of initialTransactions
    localStorage.clear();

    // 3. Pre-seed empty transaction cache so the store doesn't fall back to
    //    the seven hard-coded initialTransactions when the API returns []
    localStorage.setItem('fv_transactions_cache', JSON.stringify([]));

    // 4. Reset vault state
    lockVault();
    await unlockVault('store-testing-passcode');
  });

  // ── Test 1 ─────────────────────────────────────────────────────────────────
  it('sets up correct initial categories and default budget limits', async () => {
    const store = await createReadyStore();

    expect(store.budgets.Food).toBe(400);
    expect(store.budgets.Utilities).toBe(200);
    expect(store.budgets.Entertainment).toBe(250);
  });

  // ── Test 2 ─────────────────────────────────────────────────────────────────
  it('computes total expenses and category sums accurately in base currency', async () => {
    const store = await createReadyStore();
    const settingsStore = useSettingsStore();

    // Set base currency to USD
    settingsStore.baseCurrency = 'USD';

    // Start from a clean slate – store should already have [] transactions
    // after awaiting init with the pre-seeded empty cache, but be explicit:
    store.transactions = [];

    // Add two USD transactions
    await store.addTransaction({
      vendor: 'Local Supermarket',
      amount: 100,
      category: 'Food',
      currency: 'USD'
    });

    await store.addTransaction({
      vendor: 'Electric Bill',
      amount: 50,
      category: 'Utilities',
      currency: 'USD'
    });

    expect(store.transactions.length).toBe(2);
    expect(store.totalExpenses).toBe(150);
    expect(store.expensesByCategory.Food).toBe(100);
    expect(store.expensesByCategory.Utilities).toBe(50);
  });

  // ── Test 3 ─────────────────────────────────────────────────────────────────
  it('handles multi-currency conversion on-the-fly when base currency changes', async () => {
    const store = await createReadyStore();
    const settingsStore = useSettingsStore();

    settingsStore.baseCurrency = 'USD';
    store.transactions = [];

    // Seed exchange rates explicitly (mirrors what currencyService mock returns)
    store.exchangeRates = {
      USD: 1.0,
      EUR: 0.92,
      GBP: 0.78
    };

    // Add 10 EUR transaction
    await store.addTransaction({
      vendor: 'Paris Cafe',
      amount: 10,
      category: 'Food',
      currency: 'EUR'
    });

    // 10 EUR → USD: 10 / 0.92 × 1.0 ≈ 10.87
    expect(store.transactions.length).toBe(1);
    expect(store.totalExpenses).toBeCloseTo(10.87, 1);
  });

  // ── Test 4 ─────────────────────────────────────────────────────────────────
  it('handles bill reminder payments and creates ledger entries', async () => {
    const store = await createReadyStore();

    // Start with clean ledger
    store.transactions = [];

    // Override reminders with a single unpaid test reminder
    store.billReminders = [
      {
        id: 'rem-101',
        merchant: 'Gym Club',
        amount: 30,
        category: 'Entertainment',
        due_date: '2026-06-15',
        frequency: 'monthly',
        is_paid: false
      }
    ];

    // Toggle the reminder as paid
    store.toggleReminderPaid('rem-101');

    // Reminder rolls over to next cycle (is_paid resets to false, due date +1 month)
    expect(store.billReminders[0].is_paid).toBe(false);
    expect(store.billReminders[0].due_date).toBe('2026-07-15');

    // A ledger transaction was added synchronously (unshift happens before async sync)
    expect(store.transactions.length).toBe(1);
    expect(store.transactions[0].vendor).toBe('Gym Club');
    expect(store.transactions[0].amount).toBe(30);
  });
});
