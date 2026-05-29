<script setup>
import { ShieldAlert, RefreshCw, Home, ArrowLeft } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const props = defineProps({
  code: { type: String, default: '500' },
  title: { type: String, default: 'Something Went Wrong' },
  description: { type: String, default: 'An unexpected error occurred. Please try again or return to the dashboard.' },
  showRetry: { type: Boolean, default: true },
  showHome: { type: Boolean, default: true },
  showBack: { type: Boolean, default: true },
  retryLabel: { type: String, default: 'Retry' }
})

const emit = defineEmits(['retry'])
const router = useRouter()

const handleRetry = () => {
  emit('retry')
}

const goHome = () => {
  router.replace('/dashboard')
}

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/dashboard')
  }
}
</script>

<template>
  <div class="error-page-container">
    <div class="error-page-card glass-panel">
      <div class="error-icon-wrapper">
        <ShieldAlert class="error-icon" />
      </div>
      <h1 class="error-code">{{ code }}</h1>
      <h2 class="error-title">{{ title }}</h2>
      <p class="error-description">{{ description }}</p>

      <div class="error-actions">
        <button v-if="showRetry" class="error-btn btn-primary" @click="handleRetry">
          <RefreshCw class="btn-icon" />
          <span>{{ retryLabel }}</span>
        </button>
        <button v-if="showHome" class="error-btn btn-secondary" @click="goHome">
          <Home class="btn-icon" />
          <span>Go Home</span>
        </button>
        <button v-if="showBack" class="error-btn btn-ghost" @click="goBack">
          <ArrowLeft class="btn-icon" />
          <span>Go Back</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.error-page-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 32px;
}

.error-page-card {
  max-width: 520px;
  width: 100%;
  padding: 48px 40px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  border-radius: var(--radius-lg);
}

.error-icon-wrapper {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(239, 68, 68, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.error-icon {
  width: 32px;
  height: 32px;
  color: #EF4444;
}

.error-code {
  font-size: 56px;
  font-weight: 800;
  color: var(--brand-primary);
  line-height: 1;
  font-family: var(--font-family-display);
  letter-spacing: -0.02em;
}

.error-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.error-description {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  max-width: 360px;
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}

.error-btn {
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

.btn-ghost {
  background: transparent;
  color: var(--color-text-muted);
}

.btn-ghost:hover {
  color: var(--color-text-primary);
}

.btn-icon {
  width: 16px;
  height: 16px;
}
</style>
