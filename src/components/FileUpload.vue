<script setup>
import { ref } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { Upload, HelpCircle, FileText, CheckCircle2, ChevronRight } from 'lucide-vue-next'

const store = useBudgetStore()

// State
const parsedItems = ref([])
const isDragging = ref(false)
const isParsed = ref(false)
const selectedFileName = ref('')

// Sample CSV statement content to load instantly for demo/testing purposes
const sampleCsvData = `Date,Merchant,Amount,Category,Notes
2026-05-19,Walmart Stores,45.80,Shopping,Supplies
2026-05-18,Starbucks Corp,8.45,Food,Morning latte
2026-05-16,Shell Oil Co,35.00,Transport,Fuel
2026-05-14,Subway Eats,12.30,Food,Lunch sandwich
2026-05-11,Spotify Premium,10.99,Utilities,Music streaming
2026-05-09,AMC Cinema,15.50,Entertainment,Movie ticket`

const loadSampleCSV = () => {
  selectedFileName.value = 'mock_bank_statement.csv'
  parseCSVContent(sampleCsvData)
}

const handleDragOver = (e) => {
  e.preventDefault()
  isDragging.value = true
}

const handleDragLeave = () => {
  isDragging.value = false
}

const handleDrop = (e) => {
  e.preventDefault()
  isDragging.value = false
  const file = e.dataTransfer.files[0]
  if (file) handleFile(file)
}

const handleFileSelect = (e) => {
  const file = e.target.files[0]
  if (file) handleFile(file)
}

const handleFile = (file) => {
  if (!file.name.endsWith('.csv')) {
    alert('Please import a valid CSV bank statement file.')
    return
  }
  
  selectedFileName.value = file.name
  const reader = new FileReader()
  reader.onload = (e) => {
    parseCSVContent(e.target.result)
  }
  reader.readAsText(file)
}

// Custom client-side CSV parser
const parseCSVContent = (text) => {
  const lines = text.split('\n')
  const items = []
  
  // Headers row
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
  const dateIdx = headers.indexOf('date') !== -1 ? headers.indexOf('date') : 0
  const merchantIdx = headers.indexOf('merchant') !== -1 ? headers.indexOf('merchant') : (headers.indexOf('vendor') !== -1 ? headers.indexOf('vendor') : 1)
  const amountIdx = headers.indexOf('amount') !== -1 ? headers.indexOf('amount') : 2
  const categoryIdx = headers.indexOf('category') !== -1 ? headers.indexOf('category') : 3
  const notesIdx = headers.indexOf('notes') !== -1 ? headers.indexOf('notes') : 4

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    
    // Quick split by commas, accounting for quotes if needed
    const columns = line.split(',').map(c => c.replace(/^["']|["']$/g, '').trim())
    
    if (columns.length >= 3) {
      // Map columns
      const amount = parseFloat(columns[amountIdx]) || 0
      const date = columns[dateIdx] || new Date().toISOString().split('T')[0]
      const vendor = columns[merchantIdx] || 'Unknown Merchant'
      const rawCategory = columns[categoryIdx] || 'Food'
      const notes = columns[notesIdx] || 'CSV Statement Import'
      
      // Category resolver
      const category = Object.keys(store.budgets).find(cat => 
        cat.toLowerCase() === rawCategory.toLowerCase()
      ) || 'Other'

      items.push({
        selected: true,
        vendor,
        amount,
        date,
        category,
        notes
      })
    }
  }

  parsedItems.value = items
  isParsed.value = true
}

const importCheckedItems = () => {
  const toImport = parsedItems.value.filter(item => item.selected)
  if (toImport.length === 0) {
    alert('Please check at least one transaction to import.')
    return
  }

  toImport.forEach(item => {
    store.addTransaction({
      vendor: item.vendor,
      amount: item.amount,
      date: item.date,
      category: item.category,
      source_type: 'file_upload',
      notes: item.notes
    })
  })

  alert(`Successfully bulk-imported ${toImport.length} transactions to the D1 ledger!`)
  
  // Reset
  parsedItems.value = []
  isParsed.value = false
  selectedFileName.value = ''
}

const selectAll = (event) => {
  const checked = event.target.checked
  parsedItems.value.forEach(item => {
    item.selected = checked
  })
}
</script>

<template>
  <div class="upload-container">
    <!-- Header -->
    <header class="upload-header">
      <div>
        <h1 class="text-gradient-secondary">Statement Import</h1>
        <p class="subtitle">Bulk upload bank statements and digital invoices for processing</p>
      </div>
    </header>

    <div class="upload-layout">
      <!-- Importer zone -->
      <div class="glass-panel upload-zone-panel">
        <div 
          class="drop-zone"
          :class="{ dragging: isDragging }"
          @dragover="handleDragOver"
          @dragleave="handleDragLeave"
          @drop="handleDrop"
        >
          <div class="drop-content flex-center">
            <Upload class="large-icon text-muted mb-4" />
            <span class="main-label">Drag & Drop CSV Bank Statement here</span>
            <span class="sub-label">Supports standard table formatting</span>
            
            <div class="or-separator">or</div>
            
            <label class="btn-primary">
              Choose File
              <input type="file" accept=".csv" class="hidden-input" @change="handleFileSelect" />
            </label>
          </div>
        </div>

        <div class="sample-importer">
          <span class="sample-label">No CSV statement handy?</span>
          <button class="btn-secondary btn-sm flex-center-y" @click="loadSampleCSV">
            <FileText class="btn-icon mr-2" />
            Load Sample Statement
          </button>
        </div>
      </div>

      <!-- Preview review list -->
      <div class="glass-panel preview-panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title flex-center-y">
              <CheckCircle2 class="panel-title-icon" />
              Review Import Queue
            </h3>
            <p class="panel-subtitle">Select, edit, and approve entries before syncing</p>
          </div>
          <span class="file-tag" v-if="selectedFileName">
            {{ selectedFileName }}
          </span>
        </div>

        <div class="preview-placeholder" v-if="!isParsed">
          <div class="placeholder-ring"></div>
          <span>Select or load a CSV statement file to review transaction rows</span>
        </div>

        <div class="parsed-content" v-else>
          <div class="table-scroll-container">
            <table class="parsed-table">
              <thead>
                <tr>
                  <th class="col-checkbox">
                    <input type="checkbox" checked @change="selectAll" class="custom-checkbox" />
                  </th>
                  <th>Date</th>
                  <th>Merchant</th>
                  <th>Category</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, idx) in parsedItems" :key="idx" class="parsed-row">
                  <td>
                    <input type="checkbox" v-model="item.selected" class="custom-checkbox" />
                  </td>
                  <td>
                    <input v-model="item.date" type="text" class="cell-input monospace-font" />
                  </td>
                  <td>
                    <input v-model="item.vendor" type="text" class="cell-input text-bold" />
                  </td>
                  <td>
                    <select v-model="item.category" class="cell-select">
                      <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
                        {{ cat }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <input v-model="item.amount" type="number" step="0.01" class="cell-input text-right" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="import-actions">
            <button class="btn-secondary" @click="parsedItems = []; isParsed = false">
              Clear Queue
            </button>
            <button class="btn-primary" @click="importCheckedItems">
              Import Selected Items
              <ChevronRight class="btn-icon" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.upload-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.upload-header {
  display: flex;
  justify-content: space-between;
}

.subtitle {
  color: var(--color-text-secondary);
  font-size: 14px;
  margin-top: 4px;
}

.upload-layout {
  display: grid;
  grid-template-columns: 420px 1fr;
  gap: 24px;
  min-height: 480px;
}

@media (max-width: 1024px) {
  .upload-layout {
    grid-template-columns: 1fr;
  }
}

.upload-zone-panel {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drop-zone {
  border: 2px dashed var(--glass-border);
  border-radius: var(--radius-md);
  padding: 40px 20px;
  background: rgba(0,0,0,0.15);
  transition: all 0.3s ease;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.drop-zone.dragging {
  border-color: var(--accent-purple);
  box-shadow: var(--shadow-neon);
  background: rgba(139, 92, 246, 0.05);
}

.flex-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.large-icon {
  width: 48px;
  height: 48px;
  color: var(--color-text-muted);
}

.main-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary);
  text-align: center;
}

.sub-label {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 4px;
  text-align: center;
}

.or-separator {
  margin: 18px 0;
  font-size: 11px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  position: relative;
  width: 100%;
  text-align: center;
}

.or-separator::before,
.or-separator::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 35%;
  height: 1px;
  background: var(--glass-border);
}

.or-separator::before { left: 0; }
.or-separator::after { right: 0; }

.hidden-input {
  display: none;
}

.sample-importer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  border-top: 1px solid var(--glass-border);
  padding-top: 20px;
}

.sample-label {
  font-size: 12px;
  color: var(--color-text-muted);
}

.flex-center-y {
  display: flex;
  align-items: center;
}

.mr-2 { margin-right: 8px; }
.mb-4 { margin-bottom: 16px; }

.btn-sm {
  padding: 8px 16px;
  font-size: 12px;
}

/* Preview review queue panel */
.preview-panel {
  padding: 24px;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--glass-border);
  padding-bottom: 16px;
}

.panel-title {
  font-size: 18px;
  color: var(--color-text-primary);
  gap: 8px;
}

.panel-title-icon {
  width: 20px;
  height: 20px;
  color: var(--accent-cyan);
}

.panel-subtitle {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 2px;
}

.file-tag {
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.2);
  color: #67E8F9;
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-family: monospace;
}

.preview-placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: var(--color-text-muted);
  font-size: 14px;
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-md);
  min-height: 240px;
}

.placeholder-ring {
  width: 48px;
  height: 48px;
  border: 3px dashed var(--glass-border);
  border-radius: 50%;
}

/* Table styles */
.parsed-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex: 1;
}

.table-scroll-container {
  overflow-y: auto;
  max-height: 300px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--glass-border);
}

.parsed-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

.parsed-table th {
  padding: 10px 14px;
  color: var(--color-text-secondary);
  font-weight: 600;
  background: rgba(255,255,255,0.02);
  border-bottom: 1px solid var(--glass-border);
}

.parsed-row {
  border-bottom: 1px solid var(--glass-border);
}

.parsed-row:last-child {
  border-bottom: none;
}

.col-checkbox {
  width: 40px;
  text-align: center;
}

.custom-checkbox {
  accent-color: var(--accent-purple);
  width: 15px;
  height: 15px;
  cursor: pointer;
}

.cell-input {
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-primary);
  padding: 4px 8px;
  border-radius: 4px;
  outline: none;
  font-size: 13px;
  width: 100%;
}

.cell-input:focus {
  border-color: var(--glass-border-hover);
  background: rgba(255,255,255,0.03);
}

.monospace-font {
  font-family: monospace;
}

.text-bold {
  font-weight: 500;
}

.text-right {
  text-align: right;
}

.cell-select {
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-secondary);
  padding: 4px 8px;
  border-radius: 4px;
  outline: none;
  font-size: 13px;
  cursor: pointer;
}

.cell-select:focus {
  border-color: var(--glass-border-hover);
  background: rgba(0,0,0,0.2);
}

.import-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.btn-icon {
  width: 16px;
  height: 16px;
}
</style>
