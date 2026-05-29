/**
 * FinVault Bank Integration Service
 * Simulates a Plaid open-banking API synchronization workflow
 */

import { BankAccount, Transaction } from '../types';
import { logger } from './logging';

// Mock data pools for realistic transaction syncing
const MERCHANTS_POOL: Array<{ vendor: string; category: string; amountRange: [number, number]; notes: string }> = [
  { vendor: 'Trader Joe\'s Grocery', category: 'Food', amountRange: [32.00, 145.00], notes: 'Bi-weekly provisions sync' },
  { vendor: 'Chevron Station Extra', category: 'Transport', amountRange: [24.00, 58.00], notes: 'Automobile fueling sync' },
  { vendor: 'Apple Online Services', category: 'Shopping', amountRange: [9.99, 129.99], notes: 'Cloud subscription and storage' },
  { vendor: 'Target Retail Outlet', category: 'Shopping', amountRange: [15.50, 84.00], notes: 'Household essentials' },
  { vendor: 'Spotify Music Premium', category: 'Entertainment', amountRange: [14.99, 14.99], notes: 'Family audio tier' },
  { vendor: 'Uber Technologies Inc', category: 'Transport', amountRange: [12.50, 42.00], notes: 'Rideshare sync' },
  { vendor: 'Starbucks Coffee Co.', category: 'Food', amountRange: [4.75, 12.50], notes: 'Morning brew sync' },
  { vendor: 'Planet Fitness Club', category: 'Entertainment', amountRange: [22.50, 22.50], notes: 'Monthly exercise membership' }
];

export const bankSyncService = {
  /**
   * Simulates the credential handshake and creates a linked BankAccount object
   */
  async linkBankAccount(institution: string, accountName: string, currency: string = 'USD'): Promise<BankAccount> {
    logger.info('BankSync', `Initiating bank linkage handshake with [${institution}]...`);
    
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Simulate minor user error check
        if (!institution || !accountName) {
          logger.error('BankSync', 'Link failed: Missing parameters');
          reject(new Error('Invalid bank connector details'));
          return;
        }

        const newAccount: BankAccount = {
          id: `bank-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          institution_name: institution,
          account_name: accountName,
          balance: parseFloat((Math.random() * 8000 + 2000).toFixed(2)),
          currency: currency.toUpperCase(),
          status: 'connected',
          last_synced: new Date().toISOString()
        };

        logger.info('BankSync', `Link success. Connected [${institution} - ${accountName}] securely.`, JSON.stringify(newAccount));
        resolve(newAccount);
      }, 1500); // 1.5 seconds mock secure handshake
    });
  },

  /**
   * Simulates fetching newly settled transaction entries from the connected institution
   */
  async fetchNewTransactions(account: BankAccount): Promise<Transaction[]> {
    logger.info('BankSync', `Contacting [${account.institution_name}] OAuth gateway for updates...`);

    return new Promise((resolve) => {
      setTimeout(() => {
        const transactionCount = Math.floor(Math.random() * 3) + 1; // Sync 1 to 3 items
        const importedTransactions: Transaction[] = [];

        for (let i = 0; i < transactionCount; i++) {
          const randomIndex = Math.floor(Math.random() * MERCHANTS_POOL.length);
          const poolItem = MERCHANTS_POOL[randomIndex];

          const minPrice = poolItem.amountRange[0];
          const maxPrice = poolItem.amountRange[1];
          const calculatedAmount = parseFloat((Math.random() * (maxPrice - minPrice) + minPrice).toFixed(2));
          
          // Deduct from balance
          account.balance = parseFloat((account.balance - calculatedAmount).toFixed(2));
          
          // Transaction Date (within past 2 days)
          const daysAgo = Math.floor(Math.random() * 2);
          const txDate = new Date();
          txDate.setDate(txDate.getDate() - daysAgo);

          const transaction: Transaction = {
            id: `tx-sync-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 4)}`,
            vendor: poolItem.vendor,
            amount: calculatedAmount,
            date: txDate.toISOString().split('T')[0],
            category: poolItem.category,
            source_type: 'bank_sync',
            notes: `${poolItem.notes} (Linked ${account.institution_name})`,
            currency: account.currency,
            exchange_rate: 1.0 // will be updated relative to base in the store
          };

          importedTransactions.push(transaction);
        }

        account.last_synced = new Date().toISOString();
        logger.info('BankSync', `Imported ${transactionCount} settled transactions from ${account.institution_name}`);
        resolve(importedTransactions);
      }, 1800); // Simulate API loading latency
    });
  }
};
