<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { useSettingsStore, AppTheme } from '../stores/settingsStore'
import { currencyService } from '../services/currency'
import ForecastingWidget from './dashboard/ForecastingWidget.vue'
import ReminderWidget from './dashboard/ReminderWidget.vue'
import BankConnector from './bank/BankConnector.vue'
import OnboardingFlow from './onboarding/OnboardingFlow.vue'
import { 
  Wallet, TrendingUp, AlertTriangle, ArrowUpRight, 
  ArrowDownRight, DollarSign, Activity, FileText, Lock, KeyRound, ShieldAlert,
  Settings2, Moon, Sun, CheckCircle, Palette, Bell
} from 'lucide-vue-next'

const store = useBudgetStore()
const settingsStore = useSettingsStore()

// Lock screen passcode input
const passcodeText = ref('')
const lockscreenError = ref('')
const isAuthenticating = ref(false)
const showSettingsPanel = ref(false)

const handleUnlock = async () => {
  if (isAuthenticating.value) return
  isAuthenticating.value = true
  lockscreenError.value = ''
  
  const success = await settingsStore.unlockSession(passcodeText.value)
  if (!success) {
    lockscreenError.value = 'Passcode verification failed. Please try again.'
  }
  isAuthenticating.value = false
  passcodeText.value = ''
}

// Normalized Financial Totals in active base currency
const totalBudget = computed(() => {
  return Object.values(store.budgets).reduce((sum, b) => sum + b, 0)
})

const remainingBudget = computed(() => {
  const diff = totalBudget.value - store.totalExpenses
  return diff > 0 ? diff : 0
})

const budgetUsagePercent = computed(() => {
  if (totalBudget.value === 0) return 0
  return Math.min(Math.round((store.totalExpenses / totalBudget.value) * 100), 100)
})

const getCurrencySymbol = (code: string) => {
  const syms: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'C$', AUD: 'A$' }
  return syms[code] || '$'
}

const activeSymbol = computed(() => getCurrencySymbol(settingsStore.baseCurrency))

const categories = computed(() => Object.keys(store.budgets))

// Executive Summary Insights in base currency
const executiveSummary = computed(() => {
  const insights = []
  
  // Budget status
  if (budgetUsagePercent.value >= 100) {
    insights.push('Total monthly budget allocation has been fully consumed. Cost containment recommended.')
  } else if (budgetUsagePercent.value >= 80) {
    insights.push(`Budget utilization at ${budgetUsagePercent.value}% — approaching planned cap. Review discretionary leaks.`)
  } else {
    insights.push(`Discipline maintained: outflows at ${budgetUsagePercent.value}% of planned capacity.`)
  }

  // Top spending category
  const topCategory = Object.entries(store.expensesByCategory)
    .sort((a, b) => b[1] - a[1])[0]
  if (topCategory && topCategory[1] > 0) {
    insights.push(`Category ${topCategory[0]} is the highest sector outflow at ${activeSymbol.value}${topCategory[1].toFixed(0)}.`)
  }

  // Over-budget categories
  const overBudget = Object.entries(store.budgets)
    .filter(([cat, limit]) => (store.expensesByCategory[cat] || 0) > limit)
  if (overBudget.length > 0) {
    insights.push(`${overBudget.length} sector${overBudget.length > 1 ? 's exceed' : ' exceeds'} allocated limits: ${overBudget.map(([c]) => c).join(', ')}.`)
  }
  
  return insights.slice(0, 3)
})

const getCategoryColorClass = (percent: number) => {
  if (percent >= 100) return 'progress-critical'
  if (percent >= 80) return 'progress-warning'
  return 'progress-normal'
}

// Alert banner triggers
const currentBreaches = computed(() => {
  return Object.entries(store.budgets)
    .filter(([cat, limit]) => (store.expensesByCategory[cat] || 0) > limit)
    .map(([cat]) => cat)
})

const finishOnboarding = () => {
  // Flag that vault salt is generated and onboarding is done
  localStorage.setItem('fv_onboarded', 'true')
  settingsStore.isSessionUnlocked = true
}

const toggleTheme = () => {
  const themes: AppTheme[] = ['theme-midnight', 'theme-glass-dark', 'theme-light']
  const currentIdx = themes.indexOf(settingsStore.activeTheme)
  const nextIdx = (currentIdx + 1) % themes.length
  settingsStore.activeTheme = themes[nextIdx]
}
</script>

<template>
  <!-- ONBOARDING FLOW -->
  <OnboardingFlow v-if="!settingsStore.isVaultConfigured" @complete="finishOnboarding" />

  <!-- LOCK SCREEN FOR ENCRYPTED VAULT -->
  <div v-else-if="!settingsStore.isSessionUnlocked" class="lockscreen-container">
    <div class="lockscreen-card glass-panel animate-scale-up">
      <div class="flex-center flex-col gap-4 text-center">
        <div class="lock-logo-ring">
          <Lock class="lock-icon animate-pulse" />
        </div>
        <h2 class="lock-title">FinVault Encrypted Ledger</h2>
        <p class="lock-desc">
          Provide your master credentials passcode to derive your cryptographic key and decrypt local databases.
        </p>

        <form @submit.prevent="handleUnlock" class="lock-form mt-4">
          <div class="form-group relative">
            <KeyRound class="input-icon" />
            <input 
              v-model="passcodeText" 
              type="password" 
              placeholder="Master Passcode..." 
              class="form-input text-center pl-10" 
              required 
            />
          </div>
          
          <p v-if="lockscreenError" class="error-text mt-2">{{ lockscreenError }}</p>

          <button type="submit" class="btn-primary w-full justify-center mt-6" :disabled="isAuthenticating">
            <span v-if="isAuthenticating">Unlocking Secure Vault...</span>
            <span v-else>Unlock Cryptographic Vault</span>
          </button>
        </form>
      </div>
    </div>
  </div>

  <!-- MAIN DASHBOARD CONSOLE -->
  <div v-else class="dashboard-container">
    <!-- Header -->
    <header class="dashboard-header">
      <div>
        <h1 class="text-gradient-primary">FinVault Dashboard</h1>
        <p class="subtitle">Personal capital asset allocation and secure ledgers</p>
      </div>
      <div class="dashboard-controls-row">
        <button class="btn-secondary btn-sm" @click="toggleTheme" title="Change App Visual Style">
          <Palette class="btn-icon text-indigo" />
          Style Scope
        </button>
        <button class="btn-secondary btn-sm" @click="showSettingsPanel = !showSettingsPanel">
          <Settings2 class="btn-icon" />
          Settings
        </button>
        <button class="btn-secondary btn-sm" @click="settingsStore.lockSession" title="Secure Vault Lock">
          <Lock class="btn-icon text-rose" />
          Lock Vault
        </button>
      </div>
    </header>

    <!-- Spending breach alert banners -->
    <div v-if="currentBreaches.length > 0" class="breach-alert-banner glass-panel-inner animate-slide-down">
      <ShieldAlert class="breach-alert-icon animate-pulse" />
      <div class="breach-alert-text">
        <strong>Capital Breach Alert:</strong> You are currently over budget in: 
        <span class="breach-categories">{{ currentBreaches.join(', ') }}</span>. Budget adjustments recommended.
      </div>
    </div>

    <!-- Live settings customizer panel -->
    <div v-if="showSettingsPanel" class="settings-drawer-panel glass-panel animate-slide-down">
      <h3 class="panel-title flex-center-y">
        <Settings2 class="panel-title-icon" />
        Console Settings
      </h3>
      <div class="settings-grid mt-4">
        <div class="form-group">
          <label class="form-label">Active Base Currency</label>
          <select v-model="settingsStore.baseCurrency" class="form-input text-xs">
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="JPY">JPY (¥)</option>
            <option value="CAD">CAD (C$)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Alert Limit Warning (%)</label>
          <input v-model="settingsStore.alertLimitPercent" type="number" class="form-input text-xs" />
        </div>
        <div class="form-group">
          <label class="form-label">Scope Widgets</label>
          <div class="widget-toggles-row">
            <label class="toggle-checkbox">
              <input type="checkbox" v-model="settingsStore.enabledWidgets.forecasting" /> Forecast
            </label>
            <label class="toggle-checkbox">
              <input type="checkbox" v-model="settingsStore.enabledWidgets.reminders" /> Reminders
            </label>
            <label class="toggle-checkbox">
              <input type="checkbox" v-model="settingsStore.enabledWidgets.bankAccounts" /> Bank Sync
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- Key Metrics Cards -->
    <div class="metrics-grid">
      <div class="glass-panel metric-card">
        <div class="card-icon-wrapper primary-tint">
          <Wallet class="card-icon" />
        </div>
        <div class="card-info">
          <span class="card-label">Monthly Outflow</span>
          <h2 class="card-value">{{ activeSymbol }}{{ store.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</h2>
          <span class="card-trend" :class="budgetUsagePercent > 90 ? 'text-rose' : 'text-emerald'">
            <ArrowUpRight v-if="budgetUsagePercent > settingsStore.alertLimitPercent" class="trend-icon" />
            <ArrowDownRight v-else class="trend-icon" />
            {{ budgetUsagePercent }}% of plan allocated
          </span>
        </div>
      </div>

      <div class="glass-panel metric-card">
        <div class="card-icon-wrapper indigo-tint">
          <TrendingUp class="card-icon" />
        </div>
        <div class="card-info">
          <span class="card-label">Combined Cap Limit</span>
          <h2 class="card-value">{{ activeSymbol }}{{ totalBudget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</h2>
          <span class="card-trend text-indigo">
            <Activity class="trend-icon" />
            {{ categories.length }} Sectors tracked
          </span>
        </div>
      </div>

      <div class="glass-panel metric-card">
        <div class="card-icon-wrapper emerald-tint" :class="{ 'rose-tint': remainingBudget === 0 }">
          <AlertTriangle class="card-icon" v-if="remainingBudget === 0" />
          <DollarSign class="card-icon" v-else />
        </div>
        <div class="card-info">
          <span class="card-label">{{ remainingBudget === 0 ? 'Surplus Exhausted' : 'Available Surplus' }}</span>
          <h2 class="card-value" :class="{ 'text-rose': remainingBudget === 0 }">
            {{ activeSymbol }}{{ remainingBudget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
          </h2>
          <span class="card-trend" :class="remainingBudget === 0 ? 'text-rose' : 'text-emerald'">
            {{ remainingBudget === 0 ? 'Breach reached' : `${(100 - budgetUsagePercent).toFixed(0)}% surplus remains` }}
          </span>
        </div>
      </div>
    </div>

    <!-- Active Widgets Matrix -->
    <div class="dashboard-widgets-grid">
      <!-- Chart.js Forecasting Chart -->
      <div v-if="settingsStore.enabledWidgets.forecasting" class="widget-item">
        <ForecastingWidget />
      </div>

      <!-- Scheduled reminders -->
      <div v-if="settingsStore.enabledWidgets.reminders" class="widget-item">
        <ReminderWidget />
      </div>
    </div>

    <!-- Connected institutions bank syncing -->
    <div v-if="settingsStore.enabledWidgets.bankAccounts" class="widget-row-full">
      <BankConnector />
    </div>

    <!-- Executive Summary Analysis -->
    <div class="glass-panel summary-panel">
      <div class="panel-header">
        <h3 class="panel-title">
          <FileText class="panel-icon text-indigo" />
          Diagnostic Core Summary
        </h3>
        <p class="panel-subtitle">Key asset performance insights and logs</p>
      </div>

      <ul class="summary-list">
        <li v-for="(insight, i) in executiveSummary" :key="i" class="summary-item animate-fade-in">
          <span class="summary-bullet"></span>
          <span class="summary-text">{{ insight }}</span>
        </li>
        <li v-if="executiveSummary.length === 0" class="summary-item">
          <span class="summary-bullet"></span>
          <span class="summary-text">No active operational logs. Build an expense history to fetch diagnostics.</span>
        </li>
      </ul>
    </div>

    <!-- Category Allocations Progress -->
    <div class="glass-panel analytics-card">
      <h3 class="card-title">Sector Allocation Progress</h3>
      <p class="card-subtitle">Real-time expenditure vs predefined targets</p>

      <div class="category-list">
        <div v-for="cat in categories" :key="cat" class="category-item">
          <div class="category-details">
            <span class="category-name">{{ cat }}</span>
            <span class="category-amount">
              <strong>{{ activeSymbol }}{{ (store.expensesByCategory[cat] || 0).toFixed(2) }}</strong>
              <span class="amount-separator">/</span>
              <span class="limit-value">{{ activeSymbol }}{{ store.budgets[cat] }}</span>
            </span>
          </div>

          <div class="progress-bar-bg">
            <div
              class="progress-bar-fill"
              :class="getCategoryColorClass(Math.round(((store.expensesByCategory[cat] || 0) / store.budgets[cat]) * 100))"
              :style="{ width: `${Math.min(Math.round(((store.expensesByCategory[cat] || 0) / store.budgets[cat]) * 100), 100)}%` }"
            ></div>
          </div>

          <div class="category-footer">
            <span class="category-percentage">
              {{ Math.round(((store.expensesByCategory[cat] || 0) / store.budgets[cat]) * 100) }}% consumed
            </span>
            <span
              v-if="(store.expensesByCategory[cat] || 0) > store.budgets[cat]"
              class="warning-tag"
            >
              Limit breached
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-container {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.subtitle {
  color: var(--color-text-secondary);
  font-size: 14px;
  margin-top: 4px;
}

.dashboard-controls-row {
  display: flex;
  gap: 10px;
}

/* Breach banner */
.breach-alert-banner {
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.2);
  padding: 12px 20px;
  border-radius: var(--radius-sm);
  color: #FCA5A5;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.breach-alert-icon {
  width: 18px;
  height: 18px;
  color: var(--accent-rose);
  flex-shrink: 0;
}

.breach-categories {
  font-weight: 700;
  text-decoration: underline;
}

/* Settings drawer */
.settings-drawer-panel {
  padding: 20px;
  border-radius: var(--radius-sm);
  background: rgba(15, 23, 42, 0.4);
  border: 1px solid var(--glass-border);
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
}

.widget-toggles-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  height: 100%;
}

.toggle-checkbox {
  font-size: 12px;
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}

.metric-card {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 24px;
}

.card-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--glass-border);
}

.card-icon {
  width: 22px;
  height: 22px;
}

.primary-tint {
  border-color: rgba(59, 130, 246, 0.2);
  color: var(--accent-blue);
}

.indigo-tint {
  border-color: rgba(99, 102, 241, 0.2);
  color: var(--accent-indigo);
}

.emerald-tint {
  border-color: rgba(16, 185, 129, 0.2);
  color: var(--accent-emerald);
}

.rose-tint {
  border-color: rgba(244, 63, 94, 0.2);
  color: var(--accent-rose);
}

.card-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-label {
  font-size: 13px;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.card-value {
  font-size: 26px;
  font-family: var(--font-family-display);
  font-weight: 700;
  line-height: 1;
}

.card-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
}

.trend-icon {
  width: 14px;
  height: 14px;
}

.text-indigo { color: var(--accent-indigo); }
.text-emerald { color: var(--accent-emerald); }
.text-rose { color: var(--accent-rose); }

/* Widgets Grid Layout */
.dashboard-widgets-grid {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 24px;
}

@media (max-width: 1024px) {
  .dashboard-widgets-grid {
    grid-template-columns: 1fr;
  }
}

.widget-item {
  width: 100%;
}

.widget-row-full {
  width: 100%;
}

/* Category Progress Allocations */
.analytics-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
}

.card-title {
  font-size: 18px;
  color: var(--color-text-primary);
}

.card-subtitle {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 2px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 20px;
}

.category-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.category-details {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.category-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.category-amount {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.category-amount strong {
  color: var(--color-text-primary);
  font-weight: 600;
}

.amount-separator {
  margin: 0 4px;
  color: var(--color-text-muted);
}

.limit-value {
  color: var(--color-text-muted);
}

.progress-bar-bg {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 4px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.8s cubic-bezier(0.4, 0, 0.2, 1);
}

.progress-normal {
  background: linear-gradient(90deg, var(--accent-cyan) 0%, #3B82F6 100%);
  box-shadow: 0 0 10px rgba(6, 182, 212, 0.3);
}

.progress-warning {
  background: linear-gradient(90deg, #F59E0B 0%, #D97706 100%);
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.3);
}

.progress-critical {
  background: linear-gradient(90deg, #EF4444 0%, #B91C1C 100%);
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.4);
}

.category-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
}

.category-percentage {
  color: var(--color-text-muted);
}

.warning-tag {
  color: #F87171;
  background-color: rgba(239, 68, 68, 0.1);
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid rgba(239, 68, 68, 0.2);
  font-weight: 500;
}

/* Executive Insights */
.summary-panel {
  padding: 24px;
}

.summary-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 8px;
}

.summary-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.summary-bullet {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent-indigo);
  margin-top: 7px;
  flex-shrink: 0;
}

.summary-text {
  flex: 1;
}

/* Lockscreen styling */
.lockscreen-container {
  min-height: calc(100vh - 120px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.lockscreen-card {
  width: 100%;
  max-width: 440px;
  padding: 40px 32px;
  background: rgba(17, 20, 29, 0.5);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  border-radius: var(--radius-md);
}

.lock-logo-ring {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: rgba(99, 102, 241, 0.1);
  border: 1px solid rgba(99, 102, 241, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-indigo);
}

.lock-icon {
  width: 28px;
  height: 28px;
}

.lock-title {
  font-size: 20px;
  font-family: var(--font-family-display);
  font-weight: 700;
  color: var(--color-text-primary);
}

.lock-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.lock-form {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.relative {
  position: relative;
}

.input-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 16px;
  color: var(--color-text-muted);
}

.pl-10 {
  padding-left: 40px !important;
}

.flex-col {
  display: flex;
  flex-direction: column;
}

/* Responsive */
@media (max-width: 640px) {
  .dashboard-controls-row {
    width: 100%;
    margin-top: 10px;
    justify-content: space-between;
  }
}
</style>
