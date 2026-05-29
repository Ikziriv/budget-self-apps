<script setup>
import { ref, computed, onErrorCaptured, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import VoiceAssistant from './components/VoiceAssistant.vue'
import SkeletonScreen from './components/SkeletonScreen.vue'
import NetworkError from './components/NetworkError.vue'
import ResourceError from './components/ResourceError.vue'
import ErrorPage from './components/ErrorPage.vue'
import {
  LayoutDashboard,
  FileSpreadsheet,
  MessageSquare,
  Scan,
  UploadCloud,
  Shield,
  Mic,
  ChevronLeft,
  ChevronRight
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()

// ── Error State ──
const renderError = ref(null)
const resourceError = ref(null)
const networkError = ref(null)
const isSidebarCollapsed = ref(false)
const isPageLoading = ref(false)
const isOnline = ref(navigator.onLine)

// ── Route Loading State (coordinated with router guards in router/index.js) ──
router.beforeEach((to, from, next) => {
  isPageLoading.value = true
  renderError.value = null
  resourceError.value = null
  networkError.value = null
  next()
})

router.afterEach(() => {
  requestAnimationFrame(() => {
    isPageLoading.value = false
  })
})

router.onError((err) => {
  console.error('[App.vue] Router error:', err)
  isPageLoading.value = false
})

// ── Vue Error Boundary ──
onErrorCaptured((err, instance, info) => {
  console.error('[App Error Boundary] Unhandled rendering error:', err)
  console.error('Component:', instance)
  console.error('Info:', info)
  renderError.value = { message: err?.message || 'Render error', stack: err?.stack || '' }
  return false
})

// ── Global Error Event Listeners ──
let listeners = []

onMounted(() => {
  const onResourceError = (e) => {
    console.error('[App] Resource load error:', e.detail)
    resourceError.value = e.detail
    isPageLoading.value = false
  }
  const onNetworkError = (e) => {
    console.error('[App] Network error:', e.detail)
    networkError.value = e.detail
    isPageLoading.value = false
  }
  const onVueError = (e) => {
    console.error('[App] Vue render error:', e.detail)
    renderError.value = {
      message: e.detail?.error?.message || 'Component render failed',
      stack: e.detail?.error?.stack || ''
    }
    isPageLoading.value = false
  }
  const onGlobalError = (e) => {
    console.error('[App] Global script error:', e.detail)
    renderError.value = {
      message: e.detail?.message || 'Unexpected script error',
      stack: e.detail?.error?.stack || ''
    }
  }
  const onOffline = () => { isOnline.value = false }
  const onOnline = () => { isOnline.value = true }

  window.addEventListener('app:resource-load-error', onResourceError)
  window.addEventListener('app:network-error', onNetworkError)
  window.addEventListener('app:vue-render-error', onVueError)
  window.addEventListener('app:global-error', onGlobalError)
  window.addEventListener('offline', onOffline)
  window.addEventListener('online', onOnline)

  listeners = [
    ['app:resource-load-error', onResourceError],
    ['app:network-error', onNetworkError],
    ['app:vue-render-error', onVueError],
    ['app:global-error', onGlobalError],
    ['offline', onOffline],
    ['online', onOnline]
  ]
})

onBeforeUnmount(() => {
  listeners.forEach(([event, handler]) => {
    window.removeEventListener(event, handler)
  })
})

const handleReturnToDashboard = () => {
  renderError.value = null
  resourceError.value = null
  networkError.value = null
  router.push('/dashboard')
}

const handleRetry = () => {
  const target = route.query.from || route.path
  resourceError.value = null
  networkError.value = null
  renderError.value = null
  router.replace(target)
}

const navSections = [
  {
    label: 'Management',
    items: [
      { id: 'dashboard', label: 'Financial Overview', icon: LayoutDashboard },
      { id: 'ledger', label: 'Transaction Journal', icon: FileSpreadsheet }
    ]
  },
  {
    label: 'Tools',
    items: [
      { id: 'chat', label: 'Financial Assistant', icon: MessageSquare },
      { id: 'ocr', label: 'Receipt Scanner', icon: Scan },
      { id: 'upload', label: 'Statement Import', icon: UploadCloud }
    ]
  }
]

const allNavItems = computed(() => navSections.flatMap(s => s.items))
</script>

<template>
  <!-- Error Boundary: Render Error -->
  <div v-if="renderError && !resourceError && !networkError" class="error-boundary">
    <ErrorPage
      code="500"
      :title="renderError.message || 'Application Render Error'"
      :description="renderError.stack || 'An unexpected error occurred during component rendering.'"
      @retry="handleReturnToDashboard"
    />
  </div>

  <!-- Error Boundary: Resource Load Failure -->
  <div v-else-if="resourceError" class="error-boundary">
    <ResourceError
      resource-name="Page Component"
      @retry="handleRetry"
    />
  </div>

  <!-- Error Boundary: Network Failure -->
  <div v-else-if="networkError" class="error-boundary">
    <NetworkError @retry="handleRetry" />
  </div>

  <!-- Normal Layout -->
  <div v-else class="app-layout" :class="{ 'sidebar-collapsed': isSidebarCollapsed }">
    <!-- Desktop Sidebar Navigation -->
    <aside 
      class="glass-panel sidebar-nav" 
      :class="{ 'is-collapsed': isSidebarCollapsed }"
      role="navigation"
      aria-label="Main Navigation"
    >
      <!-- Premium Header Section -->
      <div class="brand-header">
        <div class="brand-logo-ring">
          <Shield class="brand-logo-icon" />
        </div>
        <div class="brand-info" v-if="!isSidebarCollapsed">
          <span class="brand-title">FinVault</span>
          <span class="brand-tagline">Premium Ledger</span>
        </div>
      </div>

      <button 
        class="collapse-toggle" 
        @click="isSidebarCollapsed = !isSidebarCollapsed"
        :aria-expanded="!isSidebarCollapsed"
        aria-label="Toggle Sidebar"
      >
        <ChevronLeft v-if="!isSidebarCollapsed" />
        <ChevronRight v-else />
      </button>

      <!-- Grouped Navigation -->
      <div class="nav-container">
        <div 
          v-for="(section, sIdx) in navSections" 
          :key="section.label" 
          class="nav-section"
        >
          <h4 v-if="!isSidebarCollapsed" class="section-label">{{ section.label }}</h4>
          <div v-else class="section-divider"></div>
          
          <nav class="nav-links">
            <button
              v-for="item in section.items"
              :key="item.id"
              class="nav-btn"
              :class="{ active: route.path === '/' + item.id }"
              @click="router.push('/' + item.id)"
              :title="isSidebarCollapsed ? item.label : ''"
              :aria-current="route.path === '/' + item.id ? 'page' : undefined"
            >
              <component :is="item.icon" class="nav-icon" />
              <span v-if="!isSidebarCollapsed">{{ item.label }}</span>
            </button>
          </nav>
        </div>
      </div>

      <!-- Enhanced Functional Footer -->
      <div class="sidebar-footer">
        <div class="user-status-card glass-panel-inner">
          <div class="avatar-wrapper">
            <span class="user-avatar-dot"></span>
            <div class="avatar-ring"></div>
          </div>
          <div class="user-details" v-if="!isSidebarCollapsed">
            <span class="user-name">Local Operator</span>
            <span class="user-role">Cloudflare D1 Ledger</span>
          </div>
        </div>
        
        <div class="footer-actions" v-if="!isSidebarCollapsed">
          <button class="footer-action-btn" aria-label="Settings">
            <Mic class="footer-icon" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Workspace Area -->
    <main class="workspace-main">
      <Transition name="fade" mode="out-in">
        <div v-if="isPageLoading" key="skeleton" class="skeleton-wrapper">
          <SkeletonScreen :showStats="true" :showChart="true" />
        </div>
        <router-view v-else key="view" v-slot="{ Component }">
          <Transition name="fade">
            <component :is="Component" :key="route.path" />
          </Transition>
        </router-view>
      </Transition>
    </main>

    <VoiceAssistant />

    <!-- Mobile Bottom Tab Navigation -->
    <nav class="glass-panel mobile-tabs">
      <button
        v-for="item in allNavItems"
        :key="item.id"
        class="tab-btn"
        :class="{ active: route.path === '/' + item.id }"
        @click="router.push('/' + item.id)"
        :title="item.label"
      >
        <component :is="item.icon" class="tab-icon" />
        <span class="tab-text">{{ item.label }}</span>
      </button>
    </nav>
  </div>
</template>

<style>
/* Reset and global scrollbar styles */
@import './assets/main.css';

.app-layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  min-height: 100vh;
  background-color: var(--bg-primary);
  transition: grid-template-columns 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.app-layout.sidebar-collapsed {
  grid-template-columns: 88px 1fr;
}

@media (max-width: 1024px) {
  .app-layout, .app-layout.sidebar-collapsed {
    grid-template-columns: 1fr;
  }
}

/* Sidebar Styling */
.sidebar-nav {
  height: calc(100vh - 32px);
  position: sticky;
  top: 16px;
  margin: 16px;
  border-radius: var(--radius-lg);
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  gap: 40px;
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  overflow-y: auto;
  overflow-x: hidden;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
}

.sidebar-nav.is-collapsed {
  padding: 32px 14px;
  align-items: center;
  width: 88px;
}

@media (max-width: 1024px) {
  .sidebar-nav {
    display: none;
  }
}

.brand-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 4px;
  transition: all 0.3s ease;
}

.sidebar-nav.is-collapsed .brand-header {
  padding: 0;
  justify-content: center;
}

.brand-logo-ring {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--brand-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 14px rgba(59, 130, 246, 0.3);
  flex-shrink: 0;
  transition: transform 0.3s ease;
}

.brand-logo-ring:hover {
  transform: rotate(5deg) scale(1.05);
}

.brand-logo-icon {
  width: 22px;
  height: 22px;
  color: #fff;
}

.brand-info {
  display: flex;
  flex-direction: column;
  animation: fadeIn 0.4s ease;
}

.brand-title {
  font-family: var(--font-family-display);
  font-weight: 800;
  font-size: 22px;
  color: var(--color-text-primary);
  line-height: 1;
  letter-spacing: -0.01em;
}

.brand-tagline {
  font-size: 11px;
  color: var(--color-text-muted);
  font-weight: 600;
  margin-top: 6px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* Nav Categorization */
.nav-container {
  display: flex;
  flex-direction: column;
  gap: 32px;
  flex: 1;
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.1em;
  padding-left: 16px;
  margin-bottom: 4px;
}

.section-divider {
  height: 1px;
  background: var(--glass-border);
  margin: 8px 0;
  width: 100%;
}

.nav-links {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.nav-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-secondary);
  font-family: var(--font-family-sans);
  font-weight: 500;
  font-size: 15px;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 14px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  text-align: left;
  white-space: nowrap;
}

.sidebar-nav.is-collapsed .nav-btn {
  padding: 0;
  justify-content: center;
  width: 48px;
  height: 48px;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--color-text-primary);
  transform: translateX(4px);
}

.sidebar-nav.is-collapsed .nav-btn:hover {
  transform: scale(1.1);
}

.nav-btn.active {
  background: rgba(59, 130, 246, 0.08);
  border-color: rgba(59, 130, 246, 0.2);
  color: var(--brand-primary);
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.nav-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  transition: transform 0.3s ease;
}

.nav-btn.active .nav-icon {
  transform: scale(1.1);
}

/* Sidebar Footer & User Status */
.sidebar-footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.glass-panel-inner {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  padding: 12px;
}

.user-status-card {
  display: flex;
  align-items: center;
  gap: 14px;
  transition: all 0.3s ease;
}

.avatar-wrapper {
  position: relative;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-avatar-dot {
  width: 10px;
  height: 10px;
  background-color: var(--accent-emerald);
  border-radius: 50%;
  box-shadow: 0 0 10px var(--accent-emerald);
  z-index: 2;
}

.avatar-ring {
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 2px solid rgba(16, 185, 129, 0.2);
  animation: pulse-ring 2s infinite;
}

@keyframes pulse-ring {
  0% { transform: scale(0.8); opacity: 0.8; }
  100% { transform: scale(1.4); opacity: 0; }
}

.user-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.user-role {
  font-size: 11px;
  color: var(--color-text-muted);
  font-weight: 500;
}

.footer-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-action-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: all 0.2s ease;
}

.footer-action-btn:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--color-text-primary);
}

.footer-icon {
  width: 16px;
  height: 16px;
}

/* Animations */
@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-10px); }
  to { opacity: 1; transform: translateX(0); }
}

/* Scrollbar styling for sidebar */
.sidebar-nav::-webkit-scrollbar {
  width: 4px;
}

.sidebar-nav::-webkit-scrollbar-thumb {
  background: var(--glass-border);
  border-radius: 10px;
}

/* Workspace Main Area */
.workspace-main {
  padding: 32px;
  overflow-y: auto;
  max-height: 100vh;
}

@media (max-width: 1024px) {
  .workspace-main {
    padding: 20px;
    max-height: none;
  }
}

/* Mobile Tab Nav Bar */
.mobile-tabs {
  display: none;
  position: fixed;
  bottom: 12px;
  left: 12px;
  right: 12px;
  height: 64px;
  border-radius: var(--radius-md);
  z-index: 90;
  grid-template-columns: repeat(5, 1fr);
  align-items: center;
  padding: 4px;
  box-shadow: 0 -8px 24px rgba(0,0,0,0.5);
}

@media (max-width: 1024px) {
  .mobile-tabs {
    display: grid;
  }
}

.mobile-tabs .tab-btn {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  height: 100%;
  transition: all 0.2s ease;
}

.mobile-tabs .tab-btn.active {
  color: var(--brand-primary);
}

/* Skeleton Wrapper */
.skeleton-wrapper {
  animation: skeletonFadeIn 0.25s ease;
}

.tab-icon {
  width: 20px;
  height: 20px;
}

.tab-text {
  font-size: 9px;
  font-weight: 500;
}

/* Page transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Error Boundary */
.error-boundary {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background-color: var(--bg-primary);
}
</style>
