<script setup>
import { PackageX, RefreshCw, Home } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const props = defineProps({
  resourceName: { type: String, default: 'Page Resource' },
  description: {
    type: String,
    default: 'The required page component or asset failed to load. This is usually caused by a network interruption or a deployment update.'
  }
})

const emit = defineEmits(['retry'])
const router = useRouter()

const handleRetry = () => {
  emit('retry')
}

const goHome = () => {
  router.replace('/dashboard')
}
</script>

<template>
  <div class="resource-error-container">
    <div class="resource-error-card glass-panel">
      <div class="resource-icon-wrapper">
        <PackageX class="resource-icon" />
      </div>
      <h1 class="resource-title">Failed to Load</h1>
      <p class="resource-name">{{ resourceName }}</p>
      <p class="resource-description">{{ description }}</p>

      <div class="resource-actions">
        <button class="resource-btn btn-primary" @click="handleRetry">
          <RefreshCw class="btn-icon" />
          <span>Reload Page</span>
        </button>
        <button class="resource-btn btn-secondary" @click="goHome">
          <Home class="btn-icon" />
          <span>Go Home</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.resource-error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 32px;
}

.resource-error-card {
  max-width: 480px;
  width: 100%;
  padding: 48px 40px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  border-radius: var(--radius-lg);
}

.resource-icon-wrapper {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(99, 102, 241, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.resource-icon {
  width: 32px;
  height: 32px;
  color: var(--brand-secondary);
}

.resource-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.resource-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--brand-primary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-top: -4px;
}

.resource-description {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  max-width: 360px;
}

.resource-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 12px;
}

.resource-btn {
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
