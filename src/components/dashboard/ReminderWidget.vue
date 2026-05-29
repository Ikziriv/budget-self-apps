<script setup lang="ts">
import { ref, computed } from 'vue'
import { useBudgetStore } from '../../stores/budgetStore'
import { Calendar, AlertCircle, Plus, Trash2, CheckCircle2, DollarSign } from 'lucide-vue-next'
import { BillReminder } from '../../types'

const budgetStore = useBudgetStore()

const showAddForm = ref(false)
const newReminder = ref<Partial<BillReminder>>({
  merchant: '',
  amount: 0,
  category: 'Utilities',
  due_date: new Date().toISOString().split('T')[0],
  frequency: 'monthly'
})

// Sort reminders by closest due date
const sortedReminders = computed(() => {
  return [...budgetStore.billReminders].sort((a, b) => {
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
  })
})

const getDaysUntil = (dateStr: string) => {
  const diffTime = new Date(dateStr).getTime() - new Date().getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

const getDueLabel = (dateStr: string) => {
  const days = getDaysUntil(dateStr)
  if (days < 0) return `Overdue by ${Math.abs(days)} day(s)`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due in ${days} days`
}

const saveReminder = () => {
  if (!newReminder.value.merchant || !newReminder.value.amount) return
  budgetStore.addReminder(newReminder.value)
  
  // Reset
  newReminder.value = {
    merchant: '',
    amount: 0,
    category: 'Utilities',
    due_date: new Date().toISOString().split('T')[0],
    frequency: 'monthly'
  }
  showAddForm.value = false
}

const deleteRem = (id: string) => {
  budgetStore.deleteReminder(id)
}

const settleBill = (id: string) => {
  budgetStore.toggleReminderPaid(id)
}
</script>

<template>
  <div class="reminder-card glass-panel">
    <div class="reminder-header">
      <div>
        <h3 class="panel-title text-gradient-primary">
          <Calendar class="panel-icon text-emerald" />
          Scheduled Bills & Reminders
        </h3>
        <p class="panel-subtitle">Upcoming capital outflows and obligations</p>
      </div>

      <button 
        class="btn-secondary btn-sm" 
        @click="showAddForm = !showAddForm"
      >
        <Plus class="btn-icon" />
        {{ showAddForm ? 'Close' : 'Add reminder' }}
      </button>
    </div>

    <!-- Quick Add Form -->
    <div v-if="showAddForm" class="add-reminder-form glass-panel-inner animate-slide-down">
      <h4 class="form-title">New Billing Schedule</h4>
      
      <form @submit.prevent="saveReminder" class="form-grid">
        <div class="form-group">
          <label class="form-label">Merchant</label>
          <input v-model="newReminder.merchant" type="text" placeholder="e.g. Adobe Suite" class="form-input text-xs" required />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Amount ($)</label>
            <input v-model="newReminder.amount" type="number" step="0.01" placeholder="0.00" class="form-input text-xs" required />
          </div>
          <div class="form-group">
            <label class="form-label">Due Date</label>
            <input v-model="newReminder.due_date" type="date" class="form-input text-xs" required />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Category</label>
            <select v-model="newReminder.category" class="form-input text-xs">
              <option v-for="cat in Object.keys(budgetStore.budgets)" :key="cat" :value="cat">
                {{ cat }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Frequency</label>
            <select v-model="newReminder.frequency" class="form-input text-xs">
              <option value="once">Once-off</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>

        <button type="submit" class="btn-primary btn-sm mt-2 justify-center">
          Commit Billing Reminder
        </button>
      </form>
    </div>

    <!-- Reminders List -->
    <div class="reminders-list">
      <div 
        v-for="rem in sortedReminders" 
        :key="rem.id" 
        class="reminder-item"
        :class="{ 'item-overdue': getDaysUntil(rem.due_date) < 0 }"
      >
        <div class="rem-info">
          <div class="rem-title-row">
            <span class="rem-merchant">{{ rem.merchant }}</span>
            <span class="rem-cat-badge">{{ rem.category }}</span>
          </div>
          
          <div class="rem-meta-row">
            <span class="rem-due-label" :class="{ 'text-rose': getDaysUntil(rem.due_date) <= 3 }">
              <AlertCircle v-if="getDaysUntil(rem.due_date) <= 3" class="meta-icon" />
              {{ getDueLabel(rem.due_date) }}
            </span>
            <span class="rem-date-val">{{ rem.due_date }}</span>
          </div>
        </div>

        <div class="rem-action-block">
          <span class="rem-amount">${{ rem.amount.toFixed(2) }}</span>
          
          <div class="rem-btns">
            <button 
              class="btn-action check-btn" 
              @click="settleBill(rem.id)"
              title="Settle bill & log expense"
            >
              <CheckCircle2 class="action-icon" />
            </button>
            <button 
              class="btn-action delete-btn" 
              @click="deleteRem(rem.id)"
              title="Remove reminder"
            >
              <Trash2 class="action-icon" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="sortedReminders.length === 0" class="empty-reminders flex-center">
        <Calendar class="large-icon text-muted mb-2" />
        <span>No billing reminders scheduled</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reminder-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.reminder-header {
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

.text-emerald {
  color: var(--accent-emerald) !important;
}

.panel-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 2px;
}

/* Quick Add Form */
.add-reminder-form {
  padding: 16px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.01);
  border: 1px solid var(--glass-border);
}

.form-title {
  font-size: 13px;
  color: var(--color-text-primary);
  margin-bottom: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.text-xs {
  font-size: 13px;
  padding: 8px 12px;
}

.mt-2 { margin-top: 8px; }

/* Reminders List */
.reminders-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 300px;
  overflow-y: auto;
  padding-right: 4px;
}

.reminder-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 12px 16px;
  transition: all 0.2s ease;
}

.reminder-item:hover {
  border-color: rgba(52, 211, 153, 0.2);
  background: rgba(255, 255, 255, 0.04);
}

.item-overdue {
  border-color: rgba(239, 68, 68, 0.2);
  background: rgba(239, 68, 68, 0.02);
}

.rem-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rem-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.rem-merchant {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.rem-cat-badge {
  font-size: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--glass-border);
  padding: 1px 6px;
  border-radius: 4px;
  color: var(--color-text-secondary);
}

.rem-meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
}

.rem-due-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 500;
  color: var(--accent-emerald);
}

.rem-due-label.text-rose {
  color: var(--accent-rose);
}

.meta-icon {
  width: 12px;
  height: 12px;
}

.rem-date-val {
  font-family: monospace;
  color: var(--color-text-muted);
}

.rem-action-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.rem-amount {
  font-size: 15px;
  font-weight: 700;
  font-family: var(--font-family-display);
  color: var(--color-text-primary);
}

.rem-btns {
  display: flex;
  gap: 4px;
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

.check-btn:hover {
  color: var(--accent-emerald);
  background: rgba(16, 185, 129, 0.1);
}

.delete-btn:hover {
  color: var(--accent-rose);
  background: rgba(239, 68, 68, 0.1);
}

.action-icon {
  width: 14px;
  height: 14px;
}

.empty-reminders {
  height: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: 13px;
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-sm);
}

/* Animations */
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.animate-slide-down {
  animation: slideDown 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
</style>
