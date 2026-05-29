import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import { retryLoaderWithFallback } from '../utils/retryLoader'

// Extend RouteMeta typing for compiler checks
declare module 'vue-router' {
  interface RouteMeta {
    label?: string;
    icon?: string;
    hidden?: boolean;
  }
}

// Lazy loader helper using our typed retry fallback
const lazy = (path: string) => () => retryLoaderWithFallback(() => import(/* @vite-ignore */ path))

const routes: Array<RouteRecordRaw> = [
  { path: '/', redirect: '/dashboard' },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: lazy('../components/Dashboard.vue'),
    meta: { label: 'Financial Overview', icon: 'LayoutDashboard' }
  },
  {
    path: '/ledger',
    name: 'ledger',
    component: lazy('../components/Ledger.vue'),
    meta: { label: 'Transaction Journal', icon: 'FileSpreadsheet' }
  },
  {
    path: '/chat',
    name: 'chat',
    component: lazy('../components/AiChat.vue'),
    meta: { label: 'Financial Assistant', icon: 'MessageSquare' }
  },
  {
    path: '/ocr',
    name: 'ocr',
    component: lazy('../components/OcrScanner.vue'),
    meta: { label: 'Receipt Scanner', icon: 'Scan' }
  },
  {
    path: '/upload',
    name: 'upload',
    component: lazy('../components/FileUpload.vue'),
    meta: { label: 'Statement Import', icon: 'UploadCloud' }
  },
  {
    path: '/error',
    name: 'error',
    component: () => import('../components/ErrorPage.vue'),
    meta: { hidden: true }
  },
  {
    path: '/network-error',
    name: 'network-error',
    component: () => import('../components/NetworkError.vue'),
    meta: { hidden: true }
  },
  {
    path: '/resource-error',
    name: 'resource-error',
    component: () => import('../components/ResourceError.vue'),
    meta: { hidden: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../components/NotFound.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

// Track navigation state for error recovery
let lastSuccessfulRoute = { path: '/dashboard', name: 'dashboard' }

router.beforeEach((to, from, next) => {
  console.log(`[Router] Navigating from ${from.path} to ${to.path}`)
  // Prevent entering hidden error routes directly
  if (to.meta?.hidden && !from.meta?.hidden) {
    return next('/dashboard')
  }
  next()
})

router.afterEach((to) => {
  if (!to.meta?.hidden && to.name) {
    lastSuccessfulRoute = { path: to.path, name: to.name as string }
  }
  if (to.name === 'not-found') {
    console.warn(`[Router] 404: ${to.path} not found`)
  }
})

router.onError((err: any) => {
  console.error('[Router] Navigation error:', err)
  const msg = err?.message || ''
  if (msg.includes('fetch') || msg.includes('load') || msg.includes('chunk')) {
    console.error('[Router] Lazy-load failure detected. Redirecting to resource-error.')
    router.replace({
      name: 'resource-error',
      query: { from: router.currentRoute.value.path, retry: '1' }
    })
  } else if (msg.includes('timeout') || msg.includes('network') || !navigator.onLine) {
    console.error('[Router] Network error detected. Redirecting to network-error.')
    router.replace({
      name: 'network-error',
      query: { from: router.currentRoute.value.path }
    })
  } else {
    router.replace({
      name: 'error',
      query: { from: router.currentRoute.value.path, code: '500' }
    })
  }
})

export default router
