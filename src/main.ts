import { createApp, ComponentPublicInstance } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

const app = createApp(App)
const pinia = createPinia()

// ── Global Vue Error Handler ──
// Captures component render errors, watcher errors, lifecycle hook errors
app.config.errorHandler = (err: unknown, instance: ComponentPublicInstance | null, info: string) => {
  console.error('[Vue ErrorHandler]', err)
  console.error('  Component:', instance?.$options?.name || instance)
  console.error('  Info:', info)

  // Dispatch global event so App.vue error boundary can react if needed
  window.dispatchEvent(
    new CustomEvent('app:vue-render-error', {
      detail: { error: err, component: instance?.$options?.name, info }
    })
  )
}

// ── Warning Interceptor ──
// Turn warnings into console errors in production for stricter monitoring
const originalWarn = console.warn
app.config.warnHandler = (msg: string, instance: ComponentPublicInstance | null, trace: string) => {
  originalWarn('[Vue Warning]', msg)
  if (trace) originalWarn(trace)
}

// ── Unhandled Promise Rejections ──
window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
  console.error('[App] Unhandled Promise Rejection:', event.reason)
  window.dispatchEvent(
    new CustomEvent('app:unhandled-rejection', {
      detail: { reason: event.reason }
    })
  )
})

// ── Global Error Event ──
window.addEventListener('error', (event: ErrorEvent) => {
  console.error('[App] Global Error:', event.error)
  window.dispatchEvent(
    new CustomEvent('app:global-error', {
      detail: { error: event.error, message: event.message }
    })
  )
})

app.use(pinia)
app.use(router)
app.mount('#app')
