<script setup>
import { WifiOff, RefreshCw, Home } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { ref, onMounted, onBeforeUnmount } from 'vue'

const router = useRouter()
const isOnline = ref(navigator.onLine)

const props = defineProps({
  description: {
    type: String,
    default: 'You appear to be offline. Please check your internet connection and try again.'
  }
})

const emit = defineEmits(['retry'])

let onlineHandler = null
let offlineHandler = null

onMounted(() => {
  onlineHandler = () => { isOnline.value = true }
  offlineHandler = () => { isOnline.value = false }
  window.addEventListener('online', onlineHandler)
  window.addEventListener('offline', offlineHandler)
})

onBeforeUnmount(() => {
  window.removeEventListener('online', onlineHandler)
  window.removeEventListener('offline', offlineHandler)
})

const handleRetry = () => {
  emit('retry')
}

const goHome = () => {
  router.replace('/dashboard')
}
</script>

<template>
  <div class="network-error-container">
    <div class="network-error-card glass-panel">
      <div class="network-icon-wrapper">
        <WifiOff class="network-icon" />
      </div>
      <h1 class="network-title">Connection Lost</h1>
      <p class="network-description">{{ description }}</p>

      <div v-if="isOnline" class="network-status-online">
        <span class="status-dot"></span>
        <span>Connection restored</span>
      </div>

      <div class="network-actions">
        <button class="network-btn btn-primary" @click="handleRetry">
          <RefreshCw class="btn-icon" />
          <span>Retry</span>
        </button>
        <button class="network-btn btn-secondary" @click="goHome">
          <Home class="btn-icon" />
          <span>Go Home</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.network-error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 32px;
}

.network-error-card {
  max-width: 480px;
  width: 100%;
  padding: 48px 40px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  border-radius: var(--radius-lg);
}

.network-icon-wrapper {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(245, 158, 11, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.network-icon {
  width: 32px;
  height: 32px;
  color: #F59E0B;
}

.network-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.network-description {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  max-width: 360px;
}

.network-status-online {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--accent-emerald);
  font-weight: 600;
  padding: 6px 14px;
  background: rgba(16, 185, 129, 0.08);
  border-radius: var(--radius-sm);
  margin-top: -4px;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: var(--accent-emerald);
  border-radius: 50%;
  animation: pulse-dot 2s infinite;
}

@keyframes pulse-dot {
  0% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(0.8); }
  100% { opacity: 1; transform: scale(1); }
}

.network-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}

.network-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: var(--radius-md);
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.btn-primary {
  background: var(--brand-primary);
  color: #fff;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.05);
  color: var(--color-text-primary);
  border-color: var(--glass-border);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.08);
}

.btn-icon {
  width: 16px;
  height: 16px;
}
</style>
