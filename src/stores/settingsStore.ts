import { defineStore } from 'pinia';
import { ref, watch, onMounted } from 'vue';
import { unlockVault, lockVault, getActiveSalt, isVaultUnlocked } from '../services/encryption';
import { logger } from '../services/logging';

export type AppTheme = 'theme-midnight' | 'theme-glass-dark' | 'theme-light';
export type BaseCurrency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD';

export const useSettingsStore = defineStore('settings', () => {
  // Theme system state
  const activeTheme = ref<AppTheme>('theme-midnight');
  
  // Multi-currency base selection
  const baseCurrency = ref<BaseCurrency>('USD');
  
  // Custom alerts triggers
  const alertLimitPercent = ref<number>(80);
  
  // Simulated MFA & Secure Lock settings
  const isVaultConfigured = ref<boolean>(false);
  const isSessionUnlocked = ref<boolean>(false);
  const vaultSaltB64 = ref<string>('');
  
  // Active Widgets configuration
  const enabledWidgets = ref({
    forecasting: true,
    spending: true,
    reminders: true,
    bankAccounts: true
  });

  // Load Settings from LocalStorage
  const loadSettings = () => {
    try {
      const savedTheme = localStorage.getItem('fv_setting_theme');
      if (savedTheme) activeTheme.value = savedTheme as AppTheme;

      const savedCurrency = localStorage.getItem('fv_setting_currency');
      if (savedCurrency) baseCurrency.value = savedCurrency as BaseCurrency;

      const savedAlertLimit = localStorage.getItem('fv_setting_alert_limit');
      if (savedAlertLimit) alertLimitPercent.value = parseInt(savedAlertLimit, 10);

      const savedSalt = localStorage.getItem('fv_vault_salt');
      if (savedSalt) {
        vaultSaltB64.value = savedSalt;
        isVaultConfigured.value = true;
      }

      const savedWidgets = localStorage.getItem('fv_setting_widgets');
      if (savedWidgets) enabledWidgets.value = JSON.parse(savedWidgets);

      logger.info('SettingsStore', 'User preferences loaded successfully.');
    } catch (err) {
      logger.error('SettingsStore', 'Failed to load user settings');
    }
  };

  loadSettings();

  // Watchers to auto-persist settings in LocalStorage
  watch(activeTheme, (newTheme) => {
    localStorage.setItem('fv_setting_theme', newTheme);
    applyThemeToDOM(newTheme);
  });

  watch(baseCurrency, (newCurrency) => {
    localStorage.setItem('fv_setting_currency', newCurrency);
    logger.info('SettingsStore', `Base currency changed to [${newCurrency}]`);
  });

  watch(alertLimitPercent, (newLimit) => {
    localStorage.setItem('fv_setting_alert_limit', newLimit.toString());
  });

  watch(enabledWidgets, (newWidgets) => {
    localStorage.setItem('fv_setting_widgets', JSON.stringify(newWidgets));
  }, { deep: true });

  /**
   * Applies the theme class directly to the root element for Vanilla CSS scoping
   */
  const applyThemeToDOM = (theme: AppTheme) => {
    const root = document.documentElement;
    root.classList.remove('theme-midnight', 'theme-glass-dark', 'theme-light');
    root.classList.add(theme);
    logger.info('SettingsStore', `Theme applied to DOM: [${theme}]`);
  };

  onMounted(() => {
    applyThemeToDOM(activeTheme.value);
  });

  /**
   * Configure a new encryption vault passcode
   */
  const setupNewVault = async (passcode: string): Promise<boolean> => {
    try {
      logger.info('Security', 'Configuring client-side encryption vault...');
      const success = await unlockVault(passcode);
      if (success) {
        const salt = getActiveSalt() || '';
        vaultSaltB64.value = salt;
        localStorage.setItem('fv_vault_salt', salt);
        isVaultConfigured.value = true;
        isSessionUnlocked.value = true;
        logger.info('Security', 'New cryptographic vault key generated and salt stored.');
        return true;
      }
      return false;
    } catch (err) {
      logger.error('Security', 'Failed to configure new vault passcode');
      return false;
    }
  };

  /**
   * Attempt session unlock using passcode
   */
  const unlockSession = async (passcode: string): Promise<boolean> => {
    if (!vaultSaltB64.value) {
      return await setupNewVault(passcode);
    }
    
    logger.info('Security', 'Attempting vault unlock handshake...');
    const success = await unlockVault(passcode, vaultSaltB64.value);
    if (success) {
      isSessionUnlocked.value = true;
      logger.info('Security', 'Cryptographic session unlocked.');
      return true;
    }
    logger.warn('Security', 'Vault unlock attempt failed: Invalid passcode credentials.');
    return false;
  };

  /**
   * Force locks the active session and wipes memory keys
   */
  const lockSession = () => {
    lockVault();
    isSessionUnlocked.value = false;
    logger.info('Security', 'Cryptographic session locked. Vault secured.');
  };

  /**
   * Toggle a specific widget status
   */
  const toggleWidget = (widgetKey: keyof typeof enabledWidgets.value) => {
    enabledWidgets.value[widgetKey] = !enabledWidgets.value[widgetKey];
  };

  return {
    activeTheme,
    baseCurrency,
    alertLimitPercent,
    isVaultConfigured,
    isSessionUnlocked,
    vaultSaltB64,
    enabledWidgets,
    setupNewVault,
    unlockSession,
    lockSession,
    toggleWidget
  };
});
