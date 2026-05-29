<script setup lang="ts">
import { ref } from 'vue'
import { useBudgetStore } from '../../stores/budgetStore'
import { bankSyncService } from '../../services/bankSync'
import { Landmark, Link, Unlink, RefreshCw, Plus, CheckCircle, ShieldAlert } from 'lucide-vue-next'
import { BankAccount } from '../../types'

const budgetStore = useBudgetStore()

const showLinkModal = ref(false)
const isLinking = ref(false)
const selectedBank = ref('Chase Bank')
const customAccountName = ref('Core Checking')
const activeCurrency = ref('USD')
const syncInProgressId = ref<string | null>(null)

const availableBanks = [
  'Chase Bank',
  'Bank of America',
  'Wells Fargo',
  'Citibank',
  'Capital One',
  'Fidelity Investments'
]

const openLinkModal = () => {
  showLinkModal.value = true
}

const handleLinkBank = async () => {
  if (isLinking.value) return
  isLinking.value = true
  
  try {
    const linkedAccount = await bankSyncService.linkBankAccount(
      selectedBank.value,
      customAccountName.value,
      activeCurrency.value
    )
    budgetStore.addBankAccount(linkedAccount)
    
    // Close
    showLinkModal.value = false
    customAccountName.value = 'Core Checking'
  } catch (err) {
    console.error(err)
  } finally {
    isLinking.value = false
  }
}

const handleSyncAccount = async (account: BankAccount) => {
  if (syncInProgressId.value) return
  syncInProgressId.value = account.id
  
  try {
    const newTransactions = await bankSyncService.fetchNewTransactions(account)
    await budgetStore.syncBankAccount(account.id, newTransactions)
  } catch (err) {
    console.error(err)
  } finally {
    syncInProgressId.value = null
  }
}

const handleDisconnect = (id: string) => {
  if (confirm('Are you sure you want to disconnect this banking credential? Transactions imported previously will remain preserved.')) {
    budgetStore.disconnectBankAccount(id)
  }
}
</script>

<template>
  <div class="bank-connector-card glass-panel">
    <div class="connector-header">
      <div>
        <h3 class="panel-title text-gradient-primary">
          <Landmark class="panel-icon text-cyan" />
          Synchronized Bank Credentials
        </h3>
        <p class="panel-subtitle">Secure Plaid-simulated open banking portals</p>
      </div>

      <button class="btn-primary btn-sm" @click="openLinkModal">
        <Plus class="btn-icon" />
        Link Institution
      </button>
    </div>

    <!-- Active Accounts Grid -->
    <div class="banks-grid">
      <div 
        v-for="bank in budgetStore.bankAccounts" 
        :key="bank.id" 
        class="bank-item glass-panel-inner"
      >
        <div class="bank-primary-info">
          <div class="bank-badge-ring">
            <Landmark class="bank-icon" />
          </div>
          <div class="bank-details">
            <span class="bank-name">{{ bank.institution_name }}</span>
            <span class="bank-acc-label">{{ bank.account_name }}</span>
            <span class="bank-sync-date">
              Last Synced: {{ new Date(bank.last_synced).toLocaleTimeString() }}
            </span>
          </div>
        </div>

        <div class="bank-financial-block">
          <span class="bank-balance">
            {{ bank.currency }} ${{ bank.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
          </span>
          
          <div class="bank-actions-row">
            <button 
              class="btn-secondary btn-xs justify-center"
              :disabled="syncInProgressId === bank.id"
              @click="handleSyncAccount(bank)"
            >
              <RefreshCw 
                class="btn-icon" 
                :class="{ 'animate-spin': syncInProgressId === bank.id }" 
              />
              {{ syncInProgressId === bank.id ? 'Syncing...' : 'Sync Now' }}
            </button>
            <button 
              class="btn-action unlink-btn" 
              @click="handleDisconnect(bank.id)"
              title="Disconnect bank link"
            >
              <Unlink class="action-icon" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="budgetStore.bankAccounts.length === 0" class="empty-banks flex-center">
        <Landmark class="large-icon text-muted mb-2" />
        <span>No synchronized bank accounts found</span>
        <button class="btn-secondary btn-sm mt-4" @click="openLinkModal">
          Establish Bank Integration
        </button>
      </div>
    </div>

    <!-- OAuth MODAL DIALOG -->
    <div class="modal-overlay" v-if="showLinkModal" @click.self="showLinkModal = false">
      <div class="glass-panel modal-card auth-modal">
        <div class="shield-badge-row flex-center">
          <div class="shield-ring">
            <Link class="shield-icon" />
          </div>
          <h3 class="modal-title mt-4">Linked Bank Integration</h3>
          <p class="modal-subtitle">Establish end-to-end credential handshake</p>
        </div>

        <form @submit.prevent="handleLinkBank" class="modal-form">
          <div class="form-group">
            <label class="form-label">Institution</label>
            <select v-model="selectedBank" class="form-input">
              <option v-for="bank in availableBanks" :key="bank" :value="bank">
                {{ bank }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Account Label</label>
            <input v-model="customAccountName" type="text" class="form-input" placeholder="e.g. Sapphire Checking" required />
          </div>

          <div class="form-group">
            <label class="form-label">Account Base Currency</label>
            <select v-model="activeCurrency" class="form-input">
              <option value="USD">USD - US Dollar</option>
              <option value="EUR">EUR - Euro</option>
              <option value="GBP">GBP - British Pound</option>
              <option value="JPY">JPY - Japanese Yen</option>
              <option value="CAD">CAD - Canadian Dollar</option>
            </select>
          </div>

          <div class="security-info-box glass-panel-inner">
            <ShieldAlert class="sec-icon" />
            <p class="sec-text">
              By connecting your institution, you authorize FinVault to retrieve read-only settled transaction history. Credentials are fully client-side sandbox simulated.
            </p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" :disabled="isLinking" @click="showLinkModal = false">
              Cancel
            </button>
            <button type="submit" class="btn-primary justify-center" :disabled="isLinking">
              <RefreshCw v-if="isLinking" class="btn-icon animate-spin" />
              {{ isLinking ? 'Linking OAuth...' : 'Authorize Secure Link' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bank-connector-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.connector-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}

.panel-icon {
  width: 18px;
  height: 18px;
}

.text-cyan {
  color: var(--accent-cyan) !important;
}

.panel-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 2px;
}

/* Active Accounts List */
.banks-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bank-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  padding: 16px 20px;
  border-radius: var(--radius-sm);
  flex-wrap: wrap;
  gap: 16px;
}

.bank-primary-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.bank-badge-ring {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-cyan);
}

.bank-icon {
  width: 20px;
  height: 20px;
}

.bank-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bank-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.bank-acc-label {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.bank-sync-date {
  font-size: 10px;
  color: var(--color-text-muted);
}

.bank-financial-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.bank-balance {
  font-size: 16px;
  font-weight: 700;
  font-family: var(--font-family-display);
  color: var(--color-text-primary);
}

.bank-actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-xs {
  font-size: 12px;
  padding: 6px 12px;
}

.unlink-btn:hover {
  color: var(--accent-rose);
  background: rgba(239, 68, 68, 0.1);
}

.empty-banks {
  height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: 13px;
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 24px;
}

/* Modal details */
.auth-modal {
  max-width: 420px;
  padding: 32px 24px;
}

.shield-badge-row {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.shield-ring {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(59, 130, 246, 0.1);
  border: 1px solid rgba(59, 130, 246, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--brand-primary);
}

.shield-icon {
  width: 22px;
  height: 22px;
}

.security-info-box {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: rgba(245, 158, 11, 0.02);
  border: 1px dashed rgba(245, 158, 11, 0.15);
}

.sec-icon {
  width: 18px;
  height: 18px;
  color: #F59E0B;
  flex-shrink: 0;
  margin-top: 2px;
}

.sec-text {
  font-size: 11px;
  color: var(--color-text-muted);
  line-height: 1.5;
  margin: 0;
}

.modal-actions {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 12px;
}

.mt-4 { margin-top: 16px; }
.animate-spin {
  animation: spin 1.5s linear infinite;
}
</style>
