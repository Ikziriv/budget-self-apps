<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { useSettingsStore } from '../stores/settingsStore'
import { currencyService } from '../services/currency'
import { 
  Search, Download, Trash2, Edit2, Plus, Calendar, Tag, 
  FileText, ShieldCheck, DollarSign, RefreshCw 
} from 'lucide-vue-next'
import { Transaction } from '../types'

const store = useBudgetStore()
const settingsStore = useSettingsStore()

// Filtering & Sorting State
const searchQuery = ref('')
const selectedCategory = ref('All')
const sortBy = ref('date-desc')

// Pagination / Lazy Loading parameters for massive datasets
const PAGE_SIZE = 15
const currentLimit = ref(PAGE_SIZE)

// Modal forms state
const showAddModal = ref(false)
const showEditModal = ref(false)

const modalTx = ref<Partial<Transaction>>({
  id: '',
  vendor: '',
  amount: 0,
  date: '',
  category: 'Food',
  notes: '',
  source_type: 'manual',
  currency: 'USD'
})

// Input Validation error states
const validationErrors = ref<Record<string, string>>({})

const validateForm = (): boolean => {
  validationErrors.value = {}
  let isValid = true

  if (!modalTx.value.vendor || !modalTx.value.vendor.trim()) {
    validationErrors.value.vendor = 'Merchant/Vendor name is required.'
    isValid = false
  }

  if (modalTx.value.amount === undefined || modalTx.value.amount === null || isNaN(modalTx.value.amount) || modalTx.value.amount <= 0) {
    validationErrors.value.amount = 'Amount must be a positive number greater than 0.'
    isValid = false
  }

  if (!modalTx.value.date) {
    validationErrors.value.date = 'Transaction date is required.'
    isValid = false
  }

  return isValid
}

// Reset page pagination on filter change
watch([searchQuery, selectedCategory, sortBy], () => {
  currentLimit.value = PAGE_SIZE
})

// Filtered Transactions
const filteredTransactions = computed(() => {
  let list = [...store.transactions]

  // 1. Search filter
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    list = list.filter(tx => 
      tx.vendor.toLowerCase().includes(q) || 
      (tx.notes || '').toLowerCase().includes(q)
    )
  }

  // 2. Category filter
  if (selectedCategory.value !== 'All') {
    list = list.filter(tx => tx.category === selectedCategory.value)
  }

  // 3. Sorting logic
  list.sort((a, b) => {
    if (sortBy.value === 'date-desc') return new Date(b.date).getTime() - new Date(a.date).getTime()
    if (sortBy.value === 'date-asc') return new Date(a.date).getTime() - new Date(b.date).getTime()
    if (sortBy.value === 'amount-desc') return b.amount - a.amount
    if (sortBy.value === 'amount-asc') return a.amount - b.amount
    return 0
  })

  return list
})

// Lazy page windowing
const paginatedTransactions = computed(() => {
  return filteredTransactions.value.slice(0, currentLimit.value)
})

const hasMore = computed(() => {
  return filteredTransactions.value.length > currentLimit.value
})

const loadMore = () => {
  currentLimit.value += PAGE_SIZE
}

// Trigger Modals
const openAddModal = () => {
  validationErrors.value = {}
  modalTx.value = { 
    id: '', 
    vendor: '', 
    amount: undefined, 
    date: new Date().toISOString().split('T')[0], 
    category: 'Food', 
    notes: '', 
    source_type: 'manual',
    currency: settingsStore.baseCurrency 
  }
  showAddModal.value = true
}

const openEditModal = (tx: Transaction) => {
  validationErrors.value = {}
  modalTx.value = { ...tx }
  showEditModal.value = true
}

// Submissions
const saveNewTransaction = async () => {
  if (!validateForm()) return
  
  await store.addTransaction({
    vendor: modalTx.value.vendor?.trim(),
    amount: parseFloat(modalTx.value.amount as any),
    date: modalTx.value.date,
    category: modalTx.value.category,
    source_type: modalTx.value.source_type,
    notes: modalTx.value.notes?.trim(),
    currency: modalTx.value.currency
  })
  
  showAddModal.value = false
}

const saveEditedTransaction = async () => {
  if (!validateForm()) return
  
  await store.updateTransaction(modalTx.value as Transaction)
  showEditModal.value = false
}

const removeTransaction = (id: string) => {
  if (confirm("Are you sure you want to delete this transaction from your private database ledger?")) {
    store.deleteTransaction(id)
  }
}

const getSourceLabel = (src: string) => {
  const labels: Record<string, string> = {
    ocr: 'Receipt Scan',
    chat: 'Chat Entry',
    bank_sync: 'Bank Sync',
    voice: 'Voice Entry',
    manual: 'Manual'
  }
  return labels[src] || 'Manual'
}

const getCurrencySymbol = (code: string) => {
  const syms: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'C$' }
  return syms[code] || '$'
}
</script>

<template>
  <div class="ledger-container">
    <!-- Header -->
    <header class="ledger-header">
      <div>
        <h1 class="text-gradient-secondary">Transaction Journal</h1>
        <p class="subtitle">Review, audit, and manage your asset ledgers</p>
      </div>
      <div class="action-buttons">
        <button class="btn-secondary" @click="store.fetchTransactions">
          <RefreshCw class="btn-icon" :class="{ 'animate-spin': store.isSyncing }" />
          Refresh
        </button>
        <button class="btn-primary" @click="openAddModal">
          <Plus class="btn-icon" />
          Log Transaction
        </button>
      </div>
    </header>

    <!-- Filters Control -->
    <div class="glass-panel filter-panel">
      <!-- Search Input -->
      <div class="search-box">
        <Search class="search-icon" />
        <input 
          v-model="searchQuery" 
          type="text" 
          placeholder="Search by vendor, merchant, or notes..." 
          class="filter-input-search"
        />
      </div>

      <!-- Dropdown Selectors -->
      <div class="selectors-box">
        <div class="select-wrapper">
          <select v-model="selectedCategory" class="filter-select">
            <option value="All">All Categories</option>
            <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
              {{ cat }}
            </option>
          </select>
        </div>

        <div class="select-wrapper">
          <select v-model="sortBy" class="filter-select">
            <option value="date-desc">Newest Date</option>
            <option value="date-asc">Oldest Date</option>
            <option value="amount-desc">Highest Amount</option>
            <option value="amount-asc">Lowest Amount</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Ledger Table -->
    <div class="glass-panel table-panel">
      <div class="table-responsive">
        <table class="ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Vendor</th>
              <th>Category</th>
              <th>Source</th>
              <th>Amount</th>
              <th>Notes</th>
              <th class="actions-header">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tx in paginatedTransactions" :key="tx.id" class="table-row">
              <td class="cell-date">{{ tx.date }}</td>
              <td class="cell-vendor">
                <span class="flex items-center gap-1.5">
                  <ShieldCheck v-if="tx.source_type !== 'manual'" class="sec-badge-icon" title="Zero-Knowledge Client Encrypted" />
                  {{ tx.vendor }}
                </span>
              </td>
              <td class="cell-category">
                <span class="category-badge">{{ tx.category }}</span>
              </td>
              <td class="cell-source">
                <span class="source-badge" :class="`src-${tx.source_type}`">
                  {{ getSourceLabel(tx.source_type) }}
                </span>
              </td>
              <td class="cell-amount">
                {{ getCurrencySymbol(tx.currency) }}{{ tx.amount.toFixed(2) }}
                <span v-if="tx.currency !== settingsStore.baseCurrency" class="converted-subval" title="Converted to base currency">
                  ({{ getCurrencySymbol(settingsStore.baseCurrency) }}{{ currencyService.convert(tx.amount, tx.currency, settingsStore.baseCurrency, store.exchangeRates).toFixed(2) }})
                </span>
              </td>
              <td class="cell-notes">{{ tx.notes || '—' }}</td>
              <td class="cell-actions">
                <button class="btn-action edit-btn" @click="openEditModal(tx)" title="Audit Entry">
                  <Edit2 class="action-icon" />
                </button>
                <button class="btn-action delete-btn" @click="removeTransaction(tx.id)" title="Delete Ledger Entry">
                  <Trash2 class="action-icon" />
                </button>
              </td>
            </tr>
            <tr v-if="filteredTransactions.length === 0">
              <td colspan="7" class="empty-table">
                No matching transactions settled in this sector context.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Load More / Virtual scroll paging controls -->
      <div v-if="hasMore" class="load-more-row">
        <button class="btn-secondary justify-center w-full max-w-xs" @click="loadMore">
          Load older logs
        </button>
      </div>
    </div>

    <!-- ADD TRANSACTION MODAL -->
    <div class="modal-overlay" v-if="showAddModal" @click.self="showAddModal = false">
      <div class="glass-panel modal-card">
        <h3 class="modal-title text-gradient-primary">Create Ledger Entry</h3>
        <p class="modal-subtitle">Log new transaction directly to secure SQLite D1 database</p>

        <form @submit.prevent="saveNewTransaction" class="modal-form">
          <div class="form-group">
            <label class="form-label">Merchant / Vendor</label>
            <input 
              v-model="modalTx.vendor" 
              type="text" 
              placeholder="e.g. Whole Foods Market" 
              class="form-input" 
              :class="{ 'border-rose': validationErrors.vendor }"
            />
            <p v-if="validationErrors.vendor" class="error-text mt-1">{{ validationErrors.vendor }}</p>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Outflow Amount</label>
              <input 
                v-model="modalTx.amount" 
                type="number" 
                step="0.01" 
                placeholder="0.00" 
                class="form-input" 
                :class="{ 'border-rose': validationErrors.amount }"
              />
              <p v-if="validationErrors.amount" class="error-text mt-1">{{ validationErrors.amount }}</p>
            </div>
            <div class="form-group">
              <label class="form-label">Currency</label>
              <select v-model="modalTx.currency" class="form-input">
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CAD">CAD (C$)</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Date</label>
              <input 
                v-model="modalTx.date" 
                type="date" 
                class="form-input" 
                :class="{ 'border-rose': validationErrors.date }"
              />
              <p v-if="validationErrors.date" class="error-text mt-1">{{ validationErrors.date }}</p>
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select v-model="modalTx.category" class="form-input">
                <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Memo / Notes (Optional)</label>
            <textarea v-model="modalTx.notes" placeholder="Detailed notes..." class="form-input textarea-input"></textarea>
          </div>

          <div class="modal-actions mt-4">
            <button type="button" class="btn-secondary" @click="showAddModal = false">Cancel</button>
            <button type="submit" class="btn-primary justify-center">Commit secure transaction</button>
          </div>
        </form>
      </div>
    </div>

    <!-- EDIT TRANSACTION MODAL -->
    <div class="modal-overlay" v-if="showEditModal" @click.self="showEditModal = false">
      <div class="glass-panel modal-card">
        <h3 class="modal-title text-gradient-secondary">Audit Ledger Item</h3>
        <p class="modal-subtitle">Modify transactional parameters and allocations</p>

        <form @submit.prevent="saveEditedTransaction" class="modal-form">
          <div class="form-group">
            <label class="form-label">Merchant / Vendor</label>
            <input 
              v-model="modalTx.vendor" 
              type="text" 
              class="form-input" 
              :class="{ 'border-rose': validationErrors.vendor }"
            />
            <p v-if="validationErrors.vendor" class="error-text mt-1">{{ validationErrors.vendor }}</p>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Outflow Amount</label>
              <input 
                v-model="modalTx.amount" 
                type="number" 
                step="0.01" 
                class="form-input" 
                :class="{ 'border-rose': validationErrors.amount }"
              />
              <p v-if="validationErrors.amount" class="error-text mt-1">{{ validationErrors.amount }}</p>
            </div>
            <div class="form-group">
              <label class="form-label">Currency</label>
              <select v-model="modalTx.currency" class="form-input">
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CAD">CAD (C$)</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Date</label>
              <input 
                v-model="modalTx.date" 
                type="date" 
                class="form-input" 
                :class="{ 'border-rose': validationErrors.date }"
              />
              <p v-if="validationErrors.date" class="error-text mt-1">{{ validationErrors.date }}</p>
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select v-model="modalTx.category" class="form-input">
                <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Memo / Notes</label>
            <textarea v-model="modalTx.notes" class="form-input textarea-input"></textarea>
          </div>

          <div class="modal-actions mt-4">
            <button type="button" class="btn-secondary" @click="showEditModal = false">Cancel</button>
            <button type="submit" class="btn-primary justify-center">Save Secure Audit</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ledger-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.ledger-header {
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

.action-buttons {
  display: flex;
  gap: 12px;
}

.btn-icon {
  width: 16px;
  height: 16px;
}

/* Filter Panel */
.filter-panel {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 20px;
  padding: 16px 20px;
  align-items: center;
}

@media (max-width: 768px) {
  .filter-panel {
    grid-template-columns: 1fr;
  }
}

.search-box {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  width: 100%;
}

.search-icon {
  width: 18px;
  height: 18px;
  color: var(--color-text-muted);
}

.filter-input-search {
  background: transparent;
  border: none;
  outline: none;
  color: var(--color-text-primary);
  width: 100%;
  font-size: 14px;
}

.filter-input-search::placeholder {
  color: var(--color-text-muted);
}

.selectors-box {
  display: flex;
  gap: 12px;
}

.select-wrapper {
  position: relative;
}

.filter-select {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-primary);
  padding: 10px 32px 10px 14px;
  outline: none;
  font-size: 14px;
  appearance: none;
  cursor: pointer;
  min-width: 150px;
}

.filter-select:focus {
  border-color: var(--brand-secondary);
}

.select-wrapper::after {
  content: '▾';
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  pointer-events: none;
}

/* Table Panel */
.table-panel {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.table-responsive {
  overflow-x: auto;
  border-radius: var(--radius-sm);
}

.ledger-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}

.ledger-table th {
  padding: 14px 18px;
  color: var(--color-text-secondary);
  font-weight: 600;
  font-family: var(--font-family-display);
  background: rgba(255,255,255,0.01);
  border-bottom: 1px solid var(--glass-border);
}

.table-row {
  border-bottom: 1px solid var(--glass-border);
  transition: background-color 0.2s ease;
}

.table-row:hover {
  background-color: rgba(255, 255, 255, 0.02);
}

.table-row:last-child {
  border-bottom: none;
}

.ledger-table td {
  padding: 14px 18px;
  color: var(--color-text-secondary);
}

.cell-date {
  font-family: monospace;
  font-size: 13px;
  color: var(--color-text-muted);
}

.cell-vendor {
  color: var(--color-text-primary);
  font-weight: 600;
}

.sec-badge-icon {
  width: 14px;
  height: 14px;
  color: var(--accent-cyan);
  flex-shrink: 0;
}

.category-badge {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--glass-border);
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 11px;
  color: var(--color-text-primary);
}

.source-badge {
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 500;
  display: inline-block;
}

.src-ocr {
  background-color: rgba(96, 165, 250, 0.1);
  border: 1px solid rgba(96, 165, 250, 0.2);
  color: var(--accent-blue);
}

.src-chat {
  background-color: rgba(129, 140, 248, 0.1);
  border: 1px solid rgba(129, 140, 248, 0.2);
  color: var(--accent-indigo);
}

.src-bank_sync {
  background-color: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.2);
  color: var(--accent-cyan);
}

.src-voice {
  background-color: rgba(251, 113, 133, 0.1);
  border: 1px solid rgba(251, 113, 133, 0.2);
  color: var(--accent-rose);
}

.src-manual {
  background-color: rgba(148, 163, 184, 0.1);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: var(--color-text-secondary);
}

.cell-amount {
  font-weight: 700;
  color: var(--color-text-primary);
  font-family: var(--font-family-display);
}

.converted-subval {
  display: block;
  font-size: 10px;
  color: var(--color-text-muted);
  font-family: var(--font-family-sans);
  font-weight: 400;
}

.cell-notes {
  font-size: 13px;
  color: var(--color-text-muted);
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actions-header {
  text-align: right;
}

.cell-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.btn-action {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  color: var(--color-text-muted);
  transition: all 0.2s ease;
}

.edit-btn:hover {
  color: var(--accent-cyan);
  background: rgba(6, 182, 212, 0.1);
}

.delete-btn:hover {
  color: var(--accent-rose);
  background: rgba(239, 68, 68, 0.1);
}

.action-icon {
  width: 14px;
  height: 14px;
}

.empty-table {
  text-align: center;
  padding: 40px;
  color: var(--color-text-muted);
}

/* Load More button */
.load-more-row {
  display: flex;
  justify-content: center;
  margin-top: 10px;
  margin-bottom: 10px;
}

/* Modals */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-card {
  width: 100%;
  max-width: 480px;
  padding: 28px;
}

.modal-title {
  font-size: 20px;
  color: var(--color-text-primary);
  font-weight: 700;
}

.modal-subtitle {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-bottom: 20px;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.form-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.border-rose {
  border-color: var(--accent-rose) !important;
}

.textarea-input {
  resize: vertical;
  min-height: 80px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.animate-spin {
  animation: spin 1.5s linear infinite;
}

.items-center { display: flex; align-items: center; }
.gap-1\.5 { gap: 6px; }
</style>
