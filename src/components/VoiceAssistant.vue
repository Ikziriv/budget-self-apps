<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { Mic, MicOff, X, Check, RefreshCw, AlertCircle } from 'lucide-vue-next'

const store = useBudgetStore()
const isRecording = ref(false)
const transcript = ref('')
const error = ref('')
const step = ref('idle') // idle, recording, confirming, success

const parsedData = ref({
  amount: 0,
  vendor: '',
  category: 'Other',
  date: new Date().toISOString().split('T')[0],
  notes: ''
})

let recognition = null

onMounted(() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (SpeechRecognition) {
    recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript
      transcript.value = text
      processVoiceInput(text)
    }

    recognition.onerror = (event) => {
      error.value = `Speech error: ${event.error}`
      isRecording.value = false
      step.value = 'idle'
    }

    recognition.onend = () => {
      isRecording.value = false
    }
  } else {
    error.value = 'Voice recognition not supported in this browser.'
  }
})

const startRecording = () => {
  if (!recognition) return
  error.value = ''
  transcript.value = ''
  isRecording.value = true
  step.value = 'recording'
  recognition.start()
}

const stopRecording = () => {
  if (recognition) recognition.stop()
  isRecording.value = false
}

const processVoiceInput = (text) => {
  const input = text.toLowerCase()
  
  // 1. Extract Amount (Handles "$45", "45 dollars", "45.50")
  const amountMatch = input.match(/(\d+(?:\.\d+)?)/)
  if (amountMatch) {
    parsedData.value.amount = parseFloat(amountMatch[1])
  }

  // 2. Extract Category (Semantic matching)
  const categories = Object.keys(store.budgets)
  const categoryKeywords = {
    'Food': ['groceries', 'eating out', 'lunch', 'dinner', 'breakfast', 'starbucks', 'restaurant', 'supermarket'],
    'Utilities': ['rent', 'electricity', 'water', 'internet', 'subscription', 'netflix', 'spotify', 'bill'],
    'Transport': ['uber', 'gas', 'fuel', 'taxi', 'train', 'bus', 'parking'],
    'Entertainment': ['movie', 'gym', 'concert', 'game', 'hobby'],
    'Shopping': ['clothes', 'amazon', 'target', 'walmart', 'mall']
  }

  // Try direct match first
  let foundCategory = categories.find(cat => input.includes(cat.toLowerCase()))
  
  // If no direct match, try keywords
  if (!foundCategory) {
    for (const [cat, keywords] of Object.entries(categoryKeywords)) {
      if (keywords.some(k => input.includes(k))) {
        foundCategory = cat
        break
      }
    }
  }
  
  if (foundCategory) {
    parsedData.value.category = foundCategory
  }

  // 3. Extract Merchant/Vendor
  // "Paid [Vendor] [Amount]", "[Amount] at [Vendor]", "Spent [Amount] on [Vendor]"
  const vendorPatterns = [
    /(?:at|for|from|to|on)\s+([a-z0-9\s]+?)(?:\s+(?:for|under|category|in|on|with|paid)|$)/i,
    /paid\s+([a-z0-9\s]+?)\s+(?:\d+)/i,
    /(?:\d+)\s+(?:at|to|for)\s+([a-z0-9\s]+)/i
  ]

  let foundVendor = ''
  for (const pattern of vendorPatterns) {
    const match = input.match(pattern)
    if (match) {
      foundVendor = match[1].trim()
      break
    }
  }

  if (foundVendor) {
    parsedData.value.vendor = foundVendor.replace(/\b\w/g, l => l.toUpperCase())
  } else {
    parsedData.value.vendor = 'Manual Entry'
  }

  // 4. Extract Payment Method (Simplified)
  const paymentMethods = ['cash', 'credit', 'debit', 'apple pay', 'google pay', 'venmo']
  const foundMethod = paymentMethods.find(m => input.includes(m))
  if (foundMethod) {
    parsedData.value.notes = `Paid via ${foundMethod.toUpperCase()}. Voice: "${text}"`
  } else {
    parsedData.value.notes = `Voice input: "${text}"`
  }

  step.value = 'confirming'
}

const confirmEntry = () => {
  store.addTransaction({
    ...parsedData.value,
    source_type: 'voice'
  })
  step.value = 'success'
  setTimeout(() => {
    reset()
  }, 2000)
}

const reset = () => {
  step.value = 'idle'
  transcript.value = ''
  error.value = ''
  parsedData.value = {
    amount: 0,
    vendor: '',
    category: 'Other',
    date: new Date().toISOString().split('T')[0],
    notes: ''
  }
}
</script>

<template>
  <div class="voice-assistant-overlay" v-if="step !== 'idle'">
    <div class="glass-panel voice-card" :class="{ 'recording-pulse': isRecording }">
      <div class="card-header">
        <h3>Voice Journal</h3>
        <button @click="reset" class="close-btn"><X /></button>
      </div>

      <div class="card-content">
        <!-- Recording State -->
        <div v-if="step === 'recording'" class="state-recording">
          <div class="mic-icon-wrapper">
            <Mic class="mic-icon" />
          </div>
          <p class="status-text">Listening to your finances...</p>
          <p class="hint-text">"Spent 25 dollars at Starbucks for Food"</p>
        </div>

        <!-- Confirming State -->
        <div v-if="step === 'confirming'" class="state-confirming">
          <div class="transcript-box">
             <p class="transcript-text">"{{ transcript }}"</p>
          </div>
          
          <div class="parsed-fields">
            <div class="field-group">
              <label>Amount</label>
              <input v-model="parsedData.amount" type="number" step="0.01" class="form-input" />
            </div>
            <div class="field-group">
              <label>Merchant</label>
              <input v-model="parsedData.vendor" type="text" class="form-input" />
            </div>
            <div class="field-group">
              <label>Category</label>
              <select v-model="parsedData.category" class="form-input">
                <option v-for="cat in Object.keys(store.budgets)" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
          </div>

          <div class="action-row">
            <button @click="startRecording" class="btn-secondary">
              <RefreshCw class="btn-icon" />
              Re-record
            </button>
            <button @click="confirmEntry" class="btn-primary">
              <Check class="btn-icon" />
              Confirm Entry
            </button>
          </div>
        </div>

        <!-- Success State -->
        <div v-if="step === 'success'" class="state-success">
          <div class="success-icon-wrapper">
            <Check class="success-icon" />
          </div>
          <p class="status-text">Transaction Recorded</p>
          <p class="hint-text">Syncing with Cloudflare D1...</p>
        </div>

        <div v-if="error" class="error-msg">
          <AlertCircle class="error-icon" />
          <span>{{ error }}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Trigger Button (Floating) -->
  <button 
    v-if="step === 'idle'" 
    @click="startRecording" 
    class="voice-fab"
    title="Voice Entry"
  >
    <Mic class="fab-icon" />
  </button>
</template>

<style scoped>
.voice-assistant-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(10, 11, 16, 0.7);
  backdrop-filter: blur(10px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.voice-card {
  width: 100%;
  max-width: 400px;
  min-height: 300px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
}

.card-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 24px;
}

.mic-icon-wrapper {
  width: 80px;
  height: 80px;
  background: var(--brand-primary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  box-shadow: 0 0 30px rgba(59, 130, 246, 0.4);
}

.mic-icon {
  width: 32px;
  height: 32px;
  color: white;
}

.recording-pulse .mic-icon-wrapper {
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4); }
  70% { transform: scale(1.1); box-shadow: 0 0 0 20px rgba(59, 130, 246, 0); }
  100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
}

.status-text {
  text-align: center;
  font-size: 1.1rem;
  font-weight: 600;
}

.hint-text {
  text-align: center;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.transcript-box {
  background: rgba(255, 255, 255, 0.03);
  padding: 16px;
  border-radius: var(--radius-sm);
  border: 1px dashed var(--glass-border);
}

.transcript-text {
  font-style: italic;
  color: var(--color-text-secondary);
}

.parsed-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-group label {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-weight: 500;
}

.action-row {
  display: flex;
  gap: 12px;
  margin-top: 10px;
}

.action-row button {
  flex: 1;
}

.voice-fab {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 64px;
  height: 64px;
  background: #2563eb;
  border-radius: 50%;
  border: none;
  color: white;
  box-shadow: 0 8px 25px rgba(37, 99, 235, 0.4);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 900;
  transition: transform 0.2s, background 0.2s;
}

.voice-fab:hover {
  transform: scale(1.05);
  background: #1d4ed8;
}

@media (max-width: 1024px) {
  .voice-fab {
    bottom: 90px; /* Above mobile tabs */
  }
}

.success-icon-wrapper {
  width: 60px;
  height: 60px;
  background: var(--accent-emerald);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}

.success-icon {
  color: white;
}

.error-msg {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--accent-rose);
  font-size: 0.85rem;
  background: rgba(251, 113, 133, 0.1);
  padding: 10px;
  border-radius: var(--radius-sm);
}

.btn-icon {
  width: 16px;
  height: 16px;
}
</style>
