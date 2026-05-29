import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';
import { Transaction, Budget, BillReminder, BankAccount } from '../types';
import { jsonRequest } from '../utils/request';
import { logger } from '../services/logging';
import { encryptText, decryptText, isVaultUnlocked } from '../services/encryption';
import { currencyService } from '../services/currency';
import { syncQueue, SyncQueueItem } from '../utils/syncQueue';
import { useSettingsStore } from './settingsStore';

export const useBudgetStore = defineStore('budget', () => {
  const settingsStore = useSettingsStore();

  // Categories & Default Limits
  const budgets = ref<Record<string, number>>({
    Food: 400,
    Utilities: 200,
    Entertainment: 250,
    Transport: 150,
    Shopping: 300,
    Other: 200
  });

  // State arrays
  const transactions = ref<Transaction[]>([]);
  const billReminders = ref<BillReminder[]>([]);
  const bankAccounts = ref<BankAccount[]>([]);
  const exchangeRates = ref<Record<string, number>>({});

  // Active sync state
  const isSyncing = ref<boolean>(false);

  // Preloaded realistic initial data for offline simulation
  const initialTransactions: Transaction[] = [
    { id: 'tx-1', vendor: 'Whole Foods Market', amount: 84.20, date: '2026-05-20', category: 'Food', source_type: 'ocr', notes: 'Weekly groceries scan', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-2', vendor: 'Netflix Subscription', amount: 15.49, date: '2026-05-18', category: 'Utilities', source_type: 'manual', notes: 'Monthly premium tier', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-3', vendor: 'Chevron Gas Station', amount: 42.00, date: '2026-05-17', category: 'Transport', source_type: 'manual', notes: 'Fuel fillup', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-4', vendor: 'Amazon US Store', amount: 112.50, date: '2026-05-15', category: 'Shopping', source_type: 'bank_sync', notes: 'Smart home adapter PDF', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-5', vendor: 'Starbucks Coffee', amount: 6.75, date: '2026-05-14', category: 'Food', source_type: 'chat', notes: 'Added via chat assistant', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-6', vendor: 'City Electric Utility', amount: 95.30, date: '2026-05-12', category: 'Utilities', source_type: 'bank_sync', notes: 'April CSV import', currency: 'USD', exchange_rate: 1.0 },
    { id: 'tx-7', vendor: 'AMC Theatres', amount: 28.00, date: '2026-05-10', category: 'Entertainment', source_type: 'manual', notes: 'Movie tickets', currency: 'USD', exchange_rate: 1.0 }
  ];

  const initialReminders: BillReminder[] = [
    { id: 'rem-1', merchant: 'City Power & Light', amount: 95.00, category: 'Utilities', due_date: '2026-06-03', frequency: 'monthly', is_paid: false },
    { id: 'rem-2', merchant: 'Metropolitan Gym Club', amount: 50.00, category: 'Entertainment', due_date: '2026-06-05', frequency: 'monthly', is_paid: false },
    { id: 'rem-3', merchant: 'Adobe Creative Cloud', amount: 54.99, category: 'Shopping', due_date: '2026-06-12', frequency: 'monthly', is_paid: false }
  ];

  const initialBanks: BankAccount[] = [
    { id: 'bank-1', institution_name: 'Chase Bank', account_name: 'Sapphire Checking', balance: 5420.50, currency: 'USD', status: 'connected', last_synced: '2026-05-28T12:00:00Z' },
    { id: 'bank-2', institution_name: 'Bank of America', account_name: 'Premium Savings', balance: 12050.00, currency: 'USD', status: 'connected', last_synced: '2026-05-28T12:00:00Z' }
  ];

  // Initialize Rates & Stores
  const initializeStore = async () => {
    logger.info('Store', 'Initializing FinVault Enterprise stores...');
    
    // 1. Fetch Exchange Rates
    exchangeRates.value = await currencyService.fetchRates();
    
    // 2. Fetch Data from D1 (falls back to localstorage / mock)
    await fetchBudgets();
    await fetchReminders();
    await fetchBanks();
    await fetchTransactions();

    // 3. Register Offline Sync Queue flushing logic
    syncQueue.registerSyncListener(async (item: SyncQueueItem) => {
      return await flushTaskToServer(item);
    });
  };

  initializeStore();

  // Watchers to auto-persist changes locally
  watch(transactions, (newVal) => {
    if (isVaultUnlocked()) {
      localStorage.setItem('fv_transactions_cache', JSON.stringify(newVal));
    }
  }, { deep: true });

  watch(budgets, (newVal) => {
    localStorage.setItem('fv_budgets', JSON.stringify(newVal));
    syncBudgetsToD1();
  }, { deep: true });

  watch(billReminders, (newVal) => {
    localStorage.setItem('fv_reminders', JSON.stringify(newVal));
    syncRemindersToD1();
  }, { deep: true });

  watch(bankAccounts, (newVal) => {
    localStorage.setItem('fv_banks', JSON.stringify(newVal));
    syncBanksToD1();
  }, { deep: true });

  // ── Database Fetch Methods ──

  const fetchBudgets = async () => {
    try {
      const data = await jsonRequest('/api/budgets', {}, { retries: 2, retryDelay: 600 });
      if (data && Object.keys(data).length > 0) {
        budgets.value = data;
        localStorage.setItem('fv_budgets', JSON.stringify(budgets.value));
        logger.info('Store', 'Loaded budget parameters from Cloudflare D1.');
        return;
      }
    } catch (err: any) {
      logger.warn('Store', 'Cloudflare D1 budgets fetch failed. Restoring local cache.', err?.message || err);
    }
    
    const saved = localStorage.getItem('fv_budgets');
    if (saved) budgets.value = JSON.parse(saved);
  };

  const fetchReminders = async () => {
    try {
      const data = await jsonRequest('/api/reminders', {}, { retries: 1 });
      if (Array.isArray(data) && data.length > 0) {
        billReminders.value = data;
        localStorage.setItem('fv_reminders', JSON.stringify(billReminders.value));
        logger.info('Store', 'Loaded bill reminders from D1.');
        return;
      }
    } catch (err) {}
    
    const saved = localStorage.getItem('fv_reminders');
    billReminders.value = saved ? JSON.parse(saved) : initialReminders;
  };

  const fetchBanks = async () => {
    try {
      const data = await jsonRequest('/api/banks', {}, { retries: 1 });
      if (Array.isArray(data) && data.length > 0) {
        bankAccounts.value = data;
        localStorage.setItem('fv_banks', JSON.stringify(bankAccounts.value));
        logger.info('Store', 'Loaded bank links from D1.');
        return;
      }
    } catch (err) {}
    
    const saved = localStorage.getItem('fv_banks');
    bankAccounts.value = saved ? JSON.parse(saved) : initialBanks;
  };

  /**
   * Fetches and decrypts transactions
   */
  const fetchTransactions = async () => {
    let rawTransactions: any[] = [];
    isSyncing.value = true;

    try {
      const data = await jsonRequest('/api/transactions', {}, { retries: 2, retryDelay: 600 });
      if (Array.isArray(data) && data.length > 0) {
        rawTransactions = data;
        logger.info('Store', `Fetched ${data.length} records from Cloudflare D1.`);
      }
    } catch (err: any) {
      logger.warn('Store', 'D1 fetch failed. Loading local transaction ledger cache...', err?.message || err);
    }

    if (rawTransactions.length === 0) {
      const saved = localStorage.getItem('fv_transactions_cache');
      rawTransactions = saved ? JSON.parse(saved) : initialTransactions;
    }

    // Process Zero-Knowledge decryption
    const decryptedList: Transaction[] = [];
    
    for (const tx of rawTransactions) {
      const decryptedTx = { ...tx };
      
      if (tx.encrypted_payload) {
        // If client vault is unlocked, decrypt the payload
        if (isVaultUnlocked()) {
          try {
            const rawJson = await decryptText(tx.encrypted_payload);
            const sensitiveData = JSON.parse(rawJson);
            decryptedTx.vendor = sensitiveData.vendor;
            decryptedTx.amount = parseFloat(sensitiveData.amount || 0);
            decryptedTx.notes = sensitiveData.notes;
          } catch (err) {
            decryptedTx.vendor = '[Decryption Locked]';
            decryptedTx.amount = 0;
            decryptedTx.notes = 'Provide master password key to inspect details';
          }
        } else {
          // Cryptographic session is locked
          decryptedTx.vendor = '🔒 [Secured Record]';
          decryptedTx.amount = 0;
          decryptedTx.notes = 'Vault locked. Provide passcode to decrypt ledger.';
        }
      }
      
      decryptedList.push(decryptedTx);
    }

    transactions.value = decryptedList;
    isSyncing.value = false;
  };

  // Re-trigger decrypt when vault unlocking succeeds
  watch(() => settingsStore.isSessionUnlocked, async (unlocked) => {
    if (unlocked) {
      logger.info('Store', 'Session unlocked. Decrypting transactional logs...');
      await fetchTransactions();
    } else {
      // Mask all when locked
      transactions.value = transactions.value.map(tx => ({
        ...tx,
        vendor: '🔒 [Secured Record]',
        amount: 0,
        notes: 'Vault locked. Provide passcode to decrypt ledger.'
      }));
    }
  });

  // ── Multi-Currency Computed Analytics (Normalized to base currency) ──

  const totalExpenses = computed(() => {
    return transactions.value.reduce((sum, tx) => {
      const rate = exchangeRates.value[tx.currency] || tx.exchange_rate || 1.0;
      // Convert transaction amount from its source currency -> base currency
      const converted = currencyService.convert(tx.amount, tx.currency, settingsStore.baseCurrency, exchangeRates.value);
      return sum + converted;
    }, 0);
  });

  const expensesByCategory = computed(() => {
    const categoryMap: Record<string, number> = {};
    Object.keys(budgets.value).forEach(cat => {
      categoryMap[cat] = 0;
    });

    transactions.value.forEach(tx => {
      const cat = tx.category || 'Other';
      if (!(cat in categoryMap)) categoryMap[cat] = 0;
      
      const converted = currencyService.convert(tx.amount, tx.currency, settingsStore.baseCurrency, exchangeRates.value);
      categoryMap[cat] += converted;
    });
    
    return categoryMap;
  });

  // ── Core Operations ──

  /**
   * Encrypts and adds a transaction
   */
  const addTransaction = async (tx: Partial<Transaction>): Promise<Transaction> => {
    const currency = tx.currency || settingsStore.baseCurrency;
    const rate = currencyService.getUSDRate(currency, exchangeRates.value);

    const newTx: Transaction = {
      id: tx.id || `tx-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      vendor: tx.vendor || 'Unknown Vendor',
      amount: parseFloat(tx.amount as any || 0),
      date: tx.date || new Date().toISOString().split('T')[0],
      category: tx.category || 'Other',
      source_type: tx.source_type || 'manual',
      notes: tx.notes || '',
      currency: currency,
      exchange_rate: rate
    };

    // ── Optimistic Local Update (synchronous) ────────────────────────────────
    // Insert into the reactive array immediately so the UI and any callers
    // (e.g. toggleReminderPaid) see the new record without waiting for the
    // async encryption / D1 sync to complete.
    transactions.value.unshift(newTx);

    // ── Background: Encrypt & Sync to D1 ────────────────────────────────────
    let encryptedPayload = '';
    const secureTx = { ...newTx };

    if (isVaultUnlocked()) {
      try {
        const sensitiveJSON = JSON.stringify({
          vendor: newTx.vendor,
          amount: newTx.amount,
          notes: newTx.notes
        });
        encryptedPayload = await encryptText(sensitiveJSON);

        // Mask sensitive fields before sending to D1
        secureTx.vendor = '🔒 [Secured Payloads]';
        secureTx.amount = 0;
        secureTx.notes = 'Inspect inside unlocked secure web client';
      } catch (err) {
        logger.error('Store', 'Encryption failed during transaction creation.');
      }
    }

    // Sync with D1 in secure/encrypted state
    syncWithD1({ ...secureTx, encrypted_payload: encryptedPayload }, 'insert');

    // Trigger Budget Limits Alarm
    checkSpendingAlerts(newTx.category);

    return newTx;
  };

  const deleteTransaction = (id: string) => {
    transactions.value = transactions.value.filter(tx => tx.id !== id);
    syncWithD1({ id } as any, 'delete');
  };

  const updateTransaction = async (updatedTx: Transaction) => {
    const idx = transactions.value.findIndex(tx => tx.id === updatedTx.id);
    if (idx !== -1) {
      // Save local decrypted copy
      transactions.value[idx] = {
        ...updatedTx,
        amount: parseFloat(updatedTx.amount as any || 0)
      };

      // Encrypt for sync
      let encryptedPayload = '';
      const secureTx = { ...transactions.value[idx] };
      
      if (isVaultUnlocked()) {
        try {
          const sensitiveJSON = JSON.stringify({
            vendor: updatedTx.vendor,
            amount: updatedTx.amount,
            notes: updatedTx.notes
          });
          encryptedPayload = await encryptText(sensitiveJSON);
          
          secureTx.vendor = '🔒 [Secured Payloads]';
          secureTx.amount = 0;
          secureTx.notes = 'Inspect inside unlocked secure web client';
        } catch (err) {}
      }

      syncWithD1({ ...secureTx, encrypted_payload: encryptedPayload }, 'update');
    }
  };

  // ── Category budgets management ──
  const setBudget = (category: string, limit: number) => {
    if (category in budgets.value) {
      budgets.value[category] = parseFloat(limit as any);
    }
  };

  const addCategory = (category: string, limit: number = 200) => {
    const cleanCat = category.trim();
    if (cleanCat && !(cleanCat in budgets.value)) {
      budgets.value[cleanCat] = limit;
      logger.info('Store', `Added custom budget category: [${cleanCat}]`);
    }
  };

  const deleteCategory = (category: string) => {
    if (category in budgets.value) {
      delete budgets.value[category];
      logger.info('Store', `Deleted custom budget category: [${category}]`);
    }
  };

  // ── Reminders & Bank Operations ──

  const addReminder = (rem: Partial<BillReminder>) => {
    const newRem: BillReminder = {
      id: rem.id || `rem-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      merchant: rem.merchant || 'Scheduled Bill',
      amount: parseFloat(rem.amount as any || 0),
      category: rem.category || 'Utilities',
      due_date: rem.due_date || new Date().toISOString().split('T')[0],
      frequency: rem.frequency || 'monthly',
      is_paid: false
    };
    billReminders.value.push(newRem);
  };

  const toggleReminderPaid = (id: string) => {
    const idx = billReminders.value.findIndex(r => r.id === id);
    if (idx !== -1) {
      const reminder = billReminders.value[idx];
      reminder.is_paid = !reminder.is_paid;
      
      // If marked as paid, we can automatically add it as a ledger transaction!
      if (reminder.is_paid) {
        addTransaction({
          vendor: reminder.merchant,
          amount: reminder.amount,
          category: reminder.category,
          source_type: 'manual',
          notes: `Auto-paid scheduled bill reminder: ${reminder.frequency}`
        });
        
        // Auto-increment due date for next cycle
        const currentDue = new Date(reminder.due_date);
        if (reminder.frequency === 'weekly') {
          currentDue.setDate(currentDue.getDate() + 7);
        } else if (reminder.frequency === 'monthly') {
          currentDue.setMonth(currentDue.getMonth() + 1);
        } else if (reminder.frequency === 'yearly') {
          currentDue.setFullYear(currentDue.getFullYear() + 1);
        }
        
        reminder.due_date = currentDue.toISOString().split('T')[0];
        reminder.is_paid = false; // Reset to unpaid for next cycle
        logger.info('Store', `Bill paid: Committed transaction and rolled due date to ${reminder.due_date}`);
      }
    }
  };

  const deleteReminder = (id: string) => {
    billReminders.value = billReminders.value.filter(r => r.id !== id);
  };

  // ── Connected Banks ──

  const addBankAccount = (bank: BankAccount) => {
    bankAccounts.value.push(bank);
    syncBanksToD1();
  };

  const syncBankAccount = async (bankId: string, importedTxs: Transaction[]) => {
    const bank = bankAccounts.value.find(b => b.id === bankId);
    if (bank) {
      bank.last_synced = new Date().toISOString();
      
      // Add each imported transaction
      for (const tx of importedTxs) {
        await addTransaction({
          ...tx,
          source_type: 'bank_sync'
        });
      }
      
      syncBanksToD1();
    }
  };

  const disconnectBankAccount = (bankId: string) => {
    bankAccounts.value = bankAccounts.value.filter(b => b.id !== bankId);
    syncBanksToD1();
  };

  // ── Alarms & Spending Warnings ──
  const checkSpendingAlerts = (category: string) => {
    const limit = budgets.value[category];
    if (!limit) return;
    
    const spent = expensesByCategory.value[category] || 0;
    const ratio = (spent / limit) * 100;
    
    if (ratio >= 100) {
      triggerPushNotification(
        `🚨 Capital Breach: ${category}`,
        `You have exceeded 100% of your allocated ${category} budget ($${spent.toFixed(0)} of $${limit}).`
      );
    } else if (ratio >= settingsStore.alertLimitPercent) {
      triggerPushNotification(
        `⚠️ Budget Alert: ${category}`,
        `You have consumed ${ratio.toFixed(0)}% of your ${category} budget ($${spent.toFixed(0)} of $${limit}).`
      );
    }
  };

  const triggerPushNotification = (title: string, body: string) => {
    logger.warn('Notification', `Alert triggered: ${title} - ${body}`);
    
    // 1. Browser standard notification API
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/favicon.svg' });
    }
    
    // 2. Dispatch event for real-time toaster alerts
    window.dispatchEvent(
      new CustomEvent('app:push-alert', {
        detail: { title, body }
      })
    );
  };

  // ── Sync Integration Operations ──

  const syncWithD1 = async (tx: Transaction, operation: 'insert' | 'update' | 'delete') => {
    if (!navigator.onLine) {
      syncQueue.enqueue(operation, tx);
      return;
    }

    try {
      await jsonRequest('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, tx })
      }, { retries: 1, retryDelay: 400 });
      logger.info('Store', `Synced transaction task [${operation}] successfully with Cloudflare D1 server.`);
    } catch (err: any) {
      logger.warn('Store', 'D1 database sync failed. Storing operation in offline backlog queue.', err?.message || err);
      syncQueue.enqueue(operation, tx);
    }
  };

  const syncBudgetsToD1 = async () => {
    if (!navigator.onLine) return;
    try {
      await jsonRequest('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(budgets.value)
      }, { retries: 1, retryDelay: 400 });
      logger.info('Store', 'Synchronized category budgets with D1 successfully.');
    } catch (err: any) {
      logger.warn('Store', 'D1 budgets sync failed (offline). Saved locally.', err?.message || err);
    }
  };

  const syncRemindersToD1 = async () => {
    if (!navigator.onLine) return;
    try {
      await jsonRequest('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(billReminders.value)
      });
      logger.info('Store', 'Synchronized bill reminders with D1 successfully.');
    } catch (err) {}
  };

  const syncBanksToD1 = async () => {
    if (!navigator.onLine) return;
    try {
      await jsonRequest('/api/banks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bankAccounts.value)
      });
      logger.info('Store', 'Synchronized bank accounts with D1 successfully.');
    } catch (err) {}
  };

  /**
   * Worker task callback executed sequentially on connection online
   */
  const flushTaskToServer = async (item: SyncQueueItem): Promise<boolean> => {
    try {
      const url = item.action === 'sync_budgets' ? '/api/budgets' : '/api/transactions';
      
      const payload = item.action === 'sync_budgets' 
        ? item.data 
        : { operation: item.action, tx: item.data };

      await jsonRequest(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, { retries: 1 });
      
      return true;
    } catch (err) {
      return false;
    }
  };

  return {
    budgets,
    transactions,
    billReminders,
    bankAccounts,
    exchangeRates,
    isSyncing,
    initializeStore,
    fetchTransactions,
    totalExpenses,
    expensesByCategory,
    addTransaction,
    deleteTransaction,
    updateTransaction,
    setBudget,
    addCategory,
    deleteCategory,
    addReminder,
    toggleReminderPaid,
    deleteReminder,
    addBankAccount,
    syncBankAccount,
    disconnectBankAccount
  };
});
