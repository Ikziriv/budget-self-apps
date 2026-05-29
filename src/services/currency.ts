/**
 * FinVault Multi-Currency conversion service
 * Fetches real-time exchange rates and falls back to local storage caches for offline usability
 */

import { logger } from './logging';

const STORAGE_KEY = 'fv_exchange_rates';
const CACHE_EXPIRY_MS = 1000 * 60 * 60 * 12; // 12 hours cache window

// Default hardcoded fallback rates relative to USD in case of primary and offline failure
const DEFAULT_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.78,
  JPY: 156.40,
  CAD: 1.36,
  AUD: 1.50
};

interface CacheStructure {
  rates: Record<string, number>;
  timestamp: number;
}

export const currencyService = {
  /**
   * Fetches real-time rates from API
   */
  async fetchRates(): Promise<Record<string, number>> {
    try {
      logger.info('Currency', 'Fetching live exchange rates from open API...');
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      
      if (!res.ok) {
        throw new Error(`API returned HTTP error status: ${res.status}`);
      }
      
      const data = await res.json();
      
      if (data && data.rates) {
        const rates = data.rates;
        const cacheData: CacheStructure = {
          rates,
          timestamp: Date.now()
        };
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cacheData));
        logger.info('Currency', 'Live exchange rates fetched and cached successfully.');
        return rates;
      }
      
      throw new Error('API response does not contain rates payload');
    } catch (err: any) {
      logger.warn('Currency', 'Live rate fetch failed. Checking local cache...', err?.message || err);
      
      // Attempt cache recovery
      const cached = this.getCachedRates();
      if (cached) {
        logger.info('Currency', 'Restored exchange rates from local cache.');
        return cached;
      }
      
      logger.warn('Currency', 'No cache found. Falling back to default static ratios.');
      return DEFAULT_RATES;
    }
  },

  /**
   * Reads cached rates from localStorage if present and valid
   */
  getCachedRates(): Record<string, number> | null {
    try {
      const cachedStr = localStorage.getItem(STORAGE_KEY);
      if (!cachedStr) return null;
      
      const cachedData: CacheStructure = JSON.parse(cachedStr);
      const age = Date.now() - cachedData.timestamp;
      
      // If cache is expired, we still return it if offline, but issue a warning
      if (age > CACHE_EXPIRY_MS) {
        logger.warn('Currency', `Cache is expired by ${Math.round((age - CACHE_EXPIRY_MS) / (1000 * 60))} mins`);
      }
      
      return cachedData.rates;
    } catch (err) {
      logger.error('Currency', 'Error reading cached rates from storage');
      return null;
    }
  },

  /**
   * Converts value between two currencies using base USD rates
   */
  convert(amount: number, from: string, to: string, rates: Record<string, number> = DEFAULT_RATES): number {
    const cleanFrom = from.toUpperCase();
    const cleanTo = to.toUpperCase();

    if (cleanFrom === cleanTo) return amount;

    const rateFrom = rates[cleanFrom] || DEFAULT_RATES[cleanFrom];
    const rateTo = rates[cleanTo] || DEFAULT_RATES[cleanTo];

    if (!rateFrom || !rateTo) {
      logger.error('Currency', `Unable to convert: conversion parameters unavailable for ${cleanFrom} -> ${cleanTo}`);
      return amount;
    }

    // Convert: FromCurrency -> USD -> ToCurrency
    const amountInUSD = amount / rateFrom;
    return amountInUSD * rateTo;
  },

  /**
   * Gets exchange rate relative to USD
   */
  getUSDRate(currency: string, rates: Record<string, number> = DEFAULT_RATES): number {
    const cleanCurrency = currency.toUpperCase();
    return rates[cleanCurrency] || DEFAULT_RATES[cleanCurrency] || 1.0;
  }
};
