<script setup lang="ts">
import { ref } from 'vue'
import { useSettingsStore } from '../../stores/settingsStore'
import { useBudgetStore } from '../../stores/budgetStore'
import { bankSyncService } from '../../services/bankSync'
import { Sparkles, DollarSign, ShieldCheck, Landmark, Check, ArrowRight } from 'lucide-vue-next'

const settingsStore = useSettingsStore()
const budgetStore = useBudgetStore()

const emit = defineEmits(['complete'])

const step = ref(1) // 1: Welcome, 2: Currency, 3: Cryptographic Passcode, 4: Bank Link, 5: Complete
const selectedCurrency = ref<'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD'>('USD')
const passcode = ref('')
const confirmPasscode = ref('')
const passcodeError = ref('')
const isConfiguringVault = ref(false)

const selectedBank = ref('Chase Bank')
const isSyncingFirstBank = ref(false)

const handleNextStep = () => {
  step.value++
}

const handleSetCurrency = () => {
  settingsStore.baseCurrency = selectedCurrency.value
  handleNextStep()
}

const handleConfigureVault = async () => {
  passcodeError.value = ''
  if (passcode.value.length < 6) {
    passcodeError.value = 'Passcode must be at least 6 characters for strong key derivation.'
    return
  }
  if (passcode.value !== confirmPasscode.value) {
    passcodeError.value = 'Passcodes do not match.'
    return
  }

  isConfiguringVault.value = true
  
  try {
    const success = await settingsStore.setupNewVault(passcode.value)
    if (success) {
      handleNextStep()
    } else {
      passcodeError.value = 'Cryptographic key generation failed.'
    }
  } catch (err) {
    passcodeError.value = 'An error occurred establishing secure keys.'
  } finally {
    isConfiguringVault.value = false
  }
}

const handleSkipBank = () => {
  step.value = 5
}

const handleLinkFirstBank = async () => {
  if (isSyncingFirstBank.value) return
  isSyncingFirstBank.value = true
  
  try {
    const linked = await bankSyncService.linkBankAccount(
      selectedBank.value,
      'Checking Premium',
      selectedCurrency.value
    )
    budgetStore.addBankAccount(linked)
    
    // Auto sync first set of transactions
    const txs = await bankSyncService.fetchNewTransactions(linked)
    await budgetStore.syncBankAccount(linked.id, txs)
    
    step.value = 5
  } catch (err) {
    console.error(err)
  } finally {
    isSyncingFirstBank.value = false
  }
}

const handleCompleteOnboarding = () => {
  emit('complete')
}
</script>

<template>
  <div class="onboarding-overlay">
    <div class="onboarding-card glass-panel animate-scale-up">
      <!-- Steps Indicator -->
      <div class="onboarding-steps">
        <div v-for="s in 4" :key="s" class="step-dot" :class="{ active: step >= s, current: step === s }">
          <Check v-if="step > s" class="step-check-icon" />
          <span v-else>{{ s }}</span>
        </div>
      </div>

      <!-- STEP 1: WELCOME -->
      <div v-if="step === 1" class="step-content animate-fade-in">
        <div class="step-badge flex-center">
          <Sparkles class="badge-icon text-indigo" />
        </div>
        <h2 class="step-title">Welcome to FinVault</h2>
        <p class="step-desc">
          FinVault is a secure, zero-knowledge, offline-first personal financial management ledger. Your financial data stays entirely under your control, secured by enterprise-grade client-side encryption.
        </p>
        
        <button class="btn-primary w-full justify-center mt-6" @click="handleNextStep">
          Begin Onboarding
          <ArrowRight class="btn-icon" />
        </button>
      </div>

      <!-- STEP 2: CHOOSE CURRENCY -->
      <div v-if="step === 2" class="step-content animate-fade-in">
        <div class="step-badge flex-center">
          <DollarSign class="badge-icon text-emerald" />
        </div>
        <h2 class="step-title">Select Base Currency</h2>
        <p class="step-desc">
          Choose the primary currency for your unified financial dashboards. You can add expenses in any currency; they convert dynamically on-the-fly.
        </p>

        <div class="currency-selectors">
          <button 
            v-for="curr in ['USD', 'EUR', 'GBP', 'JPY', 'CAD']" 
            :key="curr" 
            class="currency-btn glass-panel-inner"
            :class="{ active: selectedCurrency === curr }"
            @click="selectedCurrency = curr as any"
          >
            <span class="curr-symbol">
              {{ curr === 'USD' ? '$' : curr === 'EUR' ? '€' : curr === 'GBP' ? '£' : curr === 'JPY' ? '¥' : 'C$' }}
            </span>
            <span class="curr-code">{{ curr }}</span>
          </button>
        </div>

        <button class="btn-primary w-full justify-center mt-6" @click="handleSetCurrency">
          Confirm Base Currency
          <ArrowRight class="btn-icon" />
        </button>
      </div>

      <!-- STEP 3: CONFIGURE VAULT -->
      <div v-if="step === 3" class="step-content animate-fade-in">
        <div class="step-badge flex-center">
          <ShieldCheck class="badge-icon text-cyan" />
        </div>
        <h2 class="step-title">Configure Cryptographic Vault</h2>
        <p class="step-desc">
          Establish a master passcode to encrypt your financial data (merchant names, amount numbers, custom notes). 
          <strong>This passcode never leaves your browser.</strong> Ensure it is memorized; recovery is mathematically impossible if forgotten.
        </p>

        <form @submit.prevent="handleConfigureVault" class="passcode-form mt-4">
          <div class="form-group">
            <label class="form-label">Master Passcode</label>
            <input 
              v-model="passcode" 
              type="password" 
              placeholder="Min 6 characters..." 
              class="form-input text-center" 
              required 
            />
          </div>
          <div class="form-group">
            <label class="form-label">Confirm Passcode</label>
            <input 
              v-model="confirmPasscode" 
              type="password" 
              placeholder="Confirm passcode..." 
              class="form-input text-center" 
              required 
            />
          </div>

          <p v-if="passcodeError" class="error-text mt-2 text-center">{{ passcodeError }}</p>

          <button type="submit" class="btn-primary w-full justify-center mt-4" :disabled="isConfiguringVault">
            <span v-if="isConfiguringVault">Deriving cryptographic keys...</span>
            <span v-else class="flex items-center gap-2">
              Generate Private Keys
              <ArrowRight class="btn-icon" />
            </span>
          </button>
        </form>
      </div>

      <!-- STEP 4: BANK LINK -->
      <div v-if="step === 4" class="step-content animate-fade-in">
        <div class="step-badge flex-center">
          <Landmark class="badge-icon text-indigo" />
        </div>
        <h2 class="step-title">Connect Bank Institution</h2>
        <p class="step-desc">
          Connect your checking/savings account to synchronize transaction history in real-time. Link Chase, Bank of America, or skip to enter manually.
        </p>

        <div class="bank-onboard-form mt-4">
          <div class="form-group">
            <label class="form-label">Select Institution</label>
            <select v-model="selectedBank" class="form-input">
              <option value="Chase Bank">Chase Bank</option>
              <option value="Bank of America">Bank of America</option>
              <option value="Wells Fargo">Wells Fargo</option>
            </select>
          </div>

          <div class="onboard-bank-actions mt-6">
            <button class="btn-secondary justify-center" @click="handleSkipBank" :disabled="isSyncingFirstBank">
              Skip / Manual Entry
            </button>
            <button class="btn-primary justify-center" @click="handleLinkFirstBank" :disabled="isSyncingFirstBank">
              {{ isSyncingFirstBank ? 'Syncing...' : 'Authorize OAuth Link' }}
            </button>
          </div>
        </div>
      </div>

      <!-- STEP 5: COMPLETED -->
      <div v-if="step === 5" class="step-content animate-fade-in text-center">
        <div class="step-badge success-badge flex-center">
          <Check class="badge-icon" />
        </div>
        <h2 class="step-title">Handshake Configured</h2>
        <p class="step-desc">
          Your FinVault secure ledger is initialized! Your transaction history is fully encrypted client-side using PBKDF2 AES-GCM, local databases are synced, and the layout widgets are ready to track your capital.
        </p>

        <button class="btn-primary w-full justify-center mt-8" @click="handleCompleteOnboarding">
          Enter FinVault Console
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.onboarding-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(5, 5, 8, 0.95);
  backdrop-filter: blur(16px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.onboarding-card {
  width: 100%;
  max-width: 500px;
  background: rgba(17, 20, 29, 0.6);
  border: 1px solid var(--glass-border);
  padding: 40px 32px;
  border-radius: var(--radius-lg);
  box-shadow: 0 20px 80px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  gap: 32px;
}

/* Step Dots */
.onboarding-steps {
  display: flex;
  justify-content: center;
  gap: 16px;
}

.step-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--glass-border);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  position: relative;
}

.step-dot.active {
  background: rgba(59, 130, 246, 0.1);
  border-color: var(--brand-primary);
  color: var(--brand-primary);
}

.step-dot.current {
  background: var(--brand-primary);
  color: #fff;
  box-shadow: 0 0 12px rgba(59, 130, 246, 0.4);
}

.step-check-icon {
  width: 14px;
  height: 14px;
  color: var(--accent-emerald);
}

/* Step Contents */
.step-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.step-badge {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  display: flex;
  align-items: center;
  justify-content: center;
}

.badge-icon {
  width: 28px;
  height: 28px;
}

.text-indigo { color: var(--accent-indigo); }
.text-emerald { color: var(--accent-emerald); }
.text-cyan { color: var(--accent-cyan); }

.step-title {
  font-size: 22px;
  font-family: var(--font-family-display);
  font-weight: 700;
  color: var(--color-text-primary);
  text-align: center;
}

.step-desc {
  font-size: 14px;
  color: var(--color-text-secondary);
  text-align: center;
  line-height: 1.6;
  margin: 0;
}

/* Currency buttons grid */
.currency-selectors {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  width: 100%;
  margin-top: 10px;
}

.currency-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 4px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  color: var(--color-text-secondary);
  transition: all 0.25s ease;
}

.currency-btn:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--color-text-primary);
}

.currency-btn.active {
  background: rgba(52, 211, 153, 0.08);
  border-color: var(--accent-emerald);
  color: var(--accent-emerald);
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.1);
}

.curr-symbol {
  font-size: 18px;
  font-weight: 700;
  font-family: var(--font-family-display);
}

.curr-code {
  font-size: 10px;
  font-weight: 600;
}

/* Forms */
.passcode-form {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.form-input {
  width: 100%;
}

.text-center {
  text-align: center;
}

.error-text {
  font-size: 12px;
  color: var(--accent-rose);
  margin: 0;
}

.onboard-bank-actions {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 12px;
  width: 100%;
}

.success-badge {
  background: rgba(16, 185, 129, 0.1) !important;
  border-color: rgba(16, 185, 129, 0.2) !important;
  color: var(--accent-emerald);
}

/* Custom Animation Classes */
@keyframes scaleUp {
  from { opacity: 0; transform: scale(0.96); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.animate-scale-up {
  animation: scaleUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.animate-fade-in {
  animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.mt-6 { margin-top: 24px; }
.mt-8 { margin-top: 32px; }
.w-full { width: 100%; }
.flex-center { display: flex; align-items: center; justify-content: center; }
.items-center { display: flex; align-items: center; }
.gap-2 { gap: 8px; }
</style>
