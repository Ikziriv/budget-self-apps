<script setup>
import { ref, onUnmounted } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { Camera, Image, CheckCircle, RefreshCw, AlertCircle, Sparkles } from 'lucide-vue-next'

const store = useBudgetStore()

// State
const activeTab = ref('upload') // 'upload' or 'camera'
const isScanning = ref(false)
const scanComplete = ref(false)
const showWebcam = ref(false)
const errorMsg = ref('')

const videoRef = ref(null)
const stream = ref(null)

// Selected Receipt Image URL (mock file uploads)
const receiptImage = ref(null)
const selectedFileName = ref('')

// Extracted Fields for Review
const reviewForm = ref({
  vendor: '',
  amount: 0.00,
  date: '',
  category: 'Food',
  tax: 0.00,
  notes: '',
  lineItems: []
})

// Mock receipt templates to make the scanner feel 100% responsive and alive
const mockReceiptTemplates = [
  {
    vendor: 'Walmart Supercenter',
    amount: 67.45,
    date: '2026-05-24',
    category: 'Shopping',
    tax: 4.80,
    notes: 'Weekly home supplies',
    lineItems: [
      { name: 'Laundry Detergent Tide', price: 14.99 },
      { name: 'Paper Towels 12pk', price: 18.50 },
      { name: 'Shampoo & Conditioner', price: 9.80 },
      { name: 'Storage Plastic Bins', price: 19.36 }
    ],
    image: 'https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?auto=format&fit=crop&w=600&q=80' // Receipt mockup style
  },
  {
    vendor: 'Whole Foods Market',
    amount: 48.90,
    date: '2026-05-23',
    category: 'Food',
    tax: 3.20,
    notes: 'Organic dinner groceries',
    lineItems: [
      { name: 'Organic Blueberries 2lb', price: 8.99 },
      { name: 'Atlantic Salmon Fillet', price: 24.50 },
      { name: 'Almond Milk Silk 64oz', price: 4.80 },
      { name: 'Organic Avocados 4pk', price: 7.41 }
    ],
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80'
  },
  {
    vendor: 'Shell Gas Station',
    amount: 52.00,
    date: '2026-05-22',
    category: 'Transport',
    tax: 4.00,
    notes: 'Premium fuel top-up',
    lineItems: [
      { name: 'Regular Unleaded Fuel', price: 48.00 },
      { name: 'Windshield Washer Fluid', price: 4.00 }
    ],
    image: 'https://images.unsplash.com/photo-1527018601619-a508a2be00cd?auto=format&fit=crop&w=600&q=80'
  }
]

// Web Camera Activator
const initCamera = async () => {
  errorMsg.value = ''
  showWebcam.value = true
  scanComplete.value = false
  receiptImage.value = null
  
  try {
    const mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: 640, height: 480 }
    })
    stream.value = mediaStream
    if (videoRef.value) {
      videoRef.value.srcObject = mediaStream
    }
  } catch (err) {
    showWebcam.value = false
    errorMsg.value = 'Failed to access camera. Check device permission or try dropping a file.'
    console.error(err)
  }
}

const stopCamera = () => {
  if (stream.value) {
    stream.value.getTracks().forEach(track => track.stop())
    stream.value = null
  }
  showWebcam.value = false
}

onUnmounted(() => {
  stopCamera()
})

// Trigger scanning simulation
const triggerScan = (imgUrl = null) => {
  if (showWebcam.value) {
    // Stop camera and freeze current view
    stopCamera()
  }
  
  isScanning.value = true
  scanComplete.value = false
  
  // Pick a random mock template for realistic fields extraction
  const templateIdx = Math.floor(Math.random() * mockReceiptTemplates.length)
  const selectedTemplate = mockReceiptTemplates[templateIdx]
  
  receiptImage.value = imgUrl || selectedTemplate.image
  selectedFileName.value = imgUrl ? 'captured_image.png' : 'receipt_sample.png'

  setTimeout(() => {
    isScanning.value = false
    scanComplete.value = true
    
    // Set form fields
    reviewForm.value = {
      vendor: selectedTemplate.vendor,
      amount: selectedTemplate.amount,
      date: new Date().toISOString().split('T')[0], // current date
      category: selectedTemplate.category,
      tax: selectedTemplate.tax,
      notes: selectedTemplate.notes,
      lineItems: selectedTemplate.lineItems
    }
  }, 2200) // Beautiful 2.2 second scan effect
}

const handleFileUpload = (event) => {
  const file = event.target.files[0]
  if (!file) return
  
  selectedFileName.value = file.name
  const reader = new FileReader()
  reader.onload = (e) => {
    triggerScan(e.target.result)
  }
  reader.readAsDataURL(file)
}

const approveLedgerEntry = () => {
  store.addTransaction({
    vendor: reviewForm.value.vendor,
    amount: reviewForm.value.amount,
    date: reviewForm.value.date,
    category: reviewForm.value.category,
    source_type: 'ocr',
    notes: `${reviewForm.value.notes} (Lines: ${reviewForm.value.lineItems.length})`
  })
  
  // Reset state
  scanComplete.value = false
  receiptImage.value = null
  alert('Receipt approved and committed to D1 database!')
}
</script>

<template>
  <div class="ocr-container">
    <!-- Header -->
    <header class="ocr-header">
      <div>
        <h1 class="text-gradient-primary">Receipt Journal</h1>
        <p class="subtitle">Capture physical receipts for your digital records</p>
      </div>
    </header>

    <div class="ocr-layout">
      <!-- Capture Section -->
      <div class="glass-panel capture-panel">
        <div class="tab-row">
          <button 
            class="tab-btn" 
            :class="{ active: activeTab === 'upload' }" 
            @click="activeTab = 'upload'; stopCamera()"
          >
            <Image class="tab-icon" />
            File Upload
          </button>
          <button 
            class="tab-btn" 
            :class="{ active: activeTab === 'camera' }" 
            @click="activeTab = 'camera'; initCamera()"
          >
            <Camera class="tab-icon" />
            Live Camera Capture
          </button>
        </div>

        <!-- CAMERA VIEW PORT -->
        <div class="viewport-box" v-if="activeTab === 'camera'">
          <div class="camera-frame glass-panel flex-center" v-if="showWebcam">
            <video ref="videoRef" autoplay playsinline class="video-preview"></video>
            <div class="scan-laser" v-if="isScanning"></div>
            <button class="btn-primary shutter-btn" @click="triggerScan()">
              Capture receipt
            </button>
          </div>
          <div class="camera-placeholder flex-center" v-else>
            <Camera class="large-icon text-muted mb-4" />
            <button class="btn-primary" @click="initCamera()">
              Start Webcam
            </button>
            <p v-if="errorMsg" class="error-text mt-4">{{ errorMsg }}</p>
          </div>
        </div>

        <!-- UPLOAD VIEW PORT -->
        <div class="viewport-box drag-drop-zone" v-else>
          <div class="receipt-preview-container" v-if="receiptImage">
            <img :src="receiptImage" class="receipt-preview-img" alt="Scanned Receipt" />
            <div class="animate-scan-line" v-if="isScanning"></div>
            
            <!-- Simulated Bounding Boxes -->
            <div class="bounding-box b-vendor" v-if="scanComplete"></div>
            <div class="bounding-box b-date" v-if="scanComplete"></div>
            <div class="bounding-box b-amount" v-if="scanComplete"></div>
            <div class="bounding-box b-line-1" v-if="scanComplete"></div>
            <div class="bounding-box b-line-2" v-if="scanComplete"></div>
          </div>
          <div class="upload-placeholder flex-center" v-else>
            <Image class="large-icon text-muted mb-4" />
            <span class="upload-label">Drag and drop receipts images here</span>
            <span class="upload-subtext">Supports PNG, JPG, JPEG</span>
            <label class="btn-secondary mt-6">
              Browse Files
              <input type="file" accept="image/*" class="hidden-input" @change="handleFileUpload" />
            </label>
          </div>
        </div>

        <!-- Status and Helpers -->
        <div class="ocr-status-bar" v-if="isScanning">
          <RefreshCw class="spin-icon animate-spin" />
          <span>FinVault OCR: Analyzing structure and parsing items...</span>
        </div>

        <!-- Easy Quick Scanners -->
        <div class="sample-triggers-box" v-if="!receiptImage && !isScanning">
          <span class="triggers-label">Or try a mock receipt preset:</span>
          <div class="triggers-row">
            <button class="btn-secondary btn-sm" @click="triggerScan()">
              Scan Grocery Receipt
            </button>
            <button class="btn-secondary btn-sm" @click="triggerScan()">
              Scan Fuel Receipt
            </button>
          </div>
        </div>
      </div>

      <!-- Audit & Review Panel -->
      <div class="glass-panel audit-panel">
        <h3 class="panel-title flex-center-y">
          <Sparkles class="panel-title-icon" />
          OCR Audit & Adjustments
        </h3>
        <p class="panel-subtitle">Correct parsed lines before saving to ledger</p>
        
        <div class="review-placeholder" v-if="!scanComplete">
          <div class="placeholder-ring"></div>
          <span>Scan a receipt to display parsed data</span>
        </div>

        <form @submit.prevent="approveLedgerEntry" class="review-form" v-else>
          <div class="form-group">
            <label class="form-label">Merchant / Vendor</label>
            <input v-model="reviewForm.vendor" type="text" class="form-input" required />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Total Outflow ($)</label>
              <input v-model="reviewForm.amount" type="number" step="0.01" class="form-input" required />
            </div>
            <div class="form-group">
              <label class="form-label">Tax Total ($)</label>
              <input v-model="reviewForm.tax" type="number" step="0.01" class="form-input" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Trans. Date</label>
              <input v-model="reviewForm.date" type="date" class="form-input" required />
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select v-model="reviewForm.category" class="form-input">
                <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
          </div>

          <!-- Extracted Line Items list -->
          <div class="line-items-section">
            <label class="form-label block mb-2">Parsed Receipt Lines</label>
            <div class="lines-list">
              <div v-for="(item, idx) in reviewForm.lineItems" :key="idx" class="line-item-row">
                <input v-model="item.name" type="text" class="form-input line-item-input" />
                <input v-model="item.price" type="number" step="0.01" class="form-input line-price-input" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Transaction memo notes</label>
            <textarea v-model="reviewForm.notes" class="form-input textarea-input" placeholder="e.g. Scanned via OCR camera"></textarea>
          </div>

          <button type="submit" class="btn-primary w-full justify-center">
            <CheckCircle class="btn-icon" />
            Approve & Commit Ledger
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ocr-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.ocr-header {
  display: flex;
  justify-content: space-between;
}

.subtitle {
  color: var(--color-text-secondary);
  font-size: 14px;
  margin-top: 4px;
}

.ocr-layout {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 24px;
  min-height: 520px;
}

@media (max-width: 1024px) {
  .ocr-layout {
    grid-template-columns: 1fr;
  }
}

.capture-panel {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.tab-row {
  display: flex;
  gap: 8px;
  border-bottom: 1px solid var(--glass-border);
  padding-bottom: 12px;
}

.tab-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  color: var(--color-text-secondary);
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
}

.tab-btn:hover {
  background: rgba(255,255,255,0.02);
  color: var(--color-text-primary);
}

.tab-btn.active {
  background: rgba(139, 92, 246, 0.1);
  color: var(--accent-purple);
  border: 1px solid rgba(139, 92, 246, 0.2);
}

.tab-icon {
  width: 16px;
  height: 16px;
}

/* Viewport Containers */
.viewport-box {
  width: 100%;
  height: 340px;
  background: rgba(0, 0, 0, 0.15);
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  position: relative;
}

.drag-drop-zone {
  transition: border-color 0.2s ease;
}

.drag-drop-zone:hover {
  border-color: var(--accent-cyan);
}

.flex-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.large-icon {
  width: 48px;
  height: 48px;
  color: var(--color-text-muted);
}

.upload-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary);
  margin-top: 10px;
}

.upload-subtext {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 4px;
}

.hidden-input {
  display: none;
}

.mt-4 { margin-top: 16px; }
.mt-6 { margin-top: 24px; }
.mb-4 { margin-bottom: 16px; }
.mb-2 { margin-bottom: 8px; }

/* Camera stream settings */
.camera-frame {
  position: relative;
}

.video-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shutter-btn {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
}

.scan-laser {
  position: absolute;
  left: 0;
  width: 100%;
  height: 4px;
  background: linear-gradient(90deg, transparent, var(--accent-cyan), transparent);
  box-shadow: 0 0 14px var(--accent-cyan);
  animation: laser-sweep 2s infinite ease-in-out;
}

/* Image preview and bounding boxes */
.receipt-preview-container {
  width: 100%;
  height: 100%;
  position: relative;
}

.receipt-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.7;
}

/* Simulated OCR Overlay rectangles */
.bounding-box {
  position: absolute;
  border: 1px solid var(--accent-cyan);
  background: rgba(6, 182, 212, 0.1);
  border-radius: 2px;
  animation: pulse-cyan 1.5s infinite alternate;
}

.b-vendor { top: 20px; left: 30px; width: 140px; height: 24px; }
.b-date { top: 50px; left: 30px; width: 100px; height: 18px; }
.b-amount { top: 260px; right: 30px; width: 80px; height: 30px; }
.b-line-1 { top: 110px; left: 30px; width: 220px; height: 18px; }
.b-line-2 { top: 140px; left: 30px; width: 220px; height: 18px; }

/* OCR Status bar */
.ocr-status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(6, 182, 212, 0.08);
  border: 1px solid rgba(6, 182, 212, 0.2);
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  color: #67E8F9;
  font-size: 13px;
  font-weight: 500;
}

.spin-icon {
  width: 16px;
  height: 16px;
}

/* Preset templates picker */
.sample-triggers-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.triggers-label {
  font-size: 12px;
  color: var(--color-text-muted);
}

.triggers-row {
  display: flex;
  gap: 8px;
}

.btn-sm {
  padding: 6px 14px;
  font-size: 12px;
}

/* Audit & Review */
.audit-panel {
  padding: 24px;
  display: flex;
  flex-direction: column;
}

.panel-title {
  font-size: 18px;
  color: var(--color-text-primary);
  gap: 8px;
}

.panel-title-icon {
  width: 20px;
  height: 20px;
  color: var(--accent-purple);
}

.panel-subtitle {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 2px;
  margin-bottom: 24px;
}

.review-placeholder {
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
  min-height: 200px;
}

.placeholder-ring {
  width: 48px;
  height: 48px;
  border: 3px dashed var(--glass-border);
  border-radius: 50%;
}

.review-form {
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

/* Lines lists */
.line-items-section {
  display: flex;
  flex-direction: column;
  margin-top: 4px;
}

.lines-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 140px;
  overflow-y: auto;
  padding-right: 4px;
}

.line-item-row {
  display: grid;
  grid-template-columns: 1fr 80px;
  gap: 8px;
}

.line-item-input {
  font-size: 12px;
  padding: 6px 10px;
}

.line-price-input {
  font-size: 12px;
  padding: 6px 10px;
  font-weight: 600;
  text-align: right;
}

.textarea-input {
  resize: vertical;
  min-height: 60px;
}

.w-full { width: 100%; }
.justify-center { justify-content: center; }
.btn-icon { width: 16px; height: 16px; }

/* Custom animations */
@keyframes spin {
  100% { transform: rotate(360deg); }
}

.animate-spin {
  animation: spin 1.5s linear infinite;
}

.animate-pulse {
  animation: pulse-cyan 1.5s infinite alternate;
}
</style>
