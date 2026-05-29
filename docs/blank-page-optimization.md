# Blank Page Optimization Documentation

## 1. Overview

This document describes the comprehensive optimization implemented to eliminate blank page scenarios in the FinVault Vue.js application. The solution covers async resource loading failures, routing errors, component rendering errors, state initialization failures, API timeouts, and network interruptions.

## 2. Root Cause Analysis

| Scenario | Root Cause | Impact |
|----------|-----------|--------|
| Async chunk load failure | Network hiccup during lazy route component fetch | Blank white page, no user feedback |
| Component render error | Unhandled exception in template/computed | App crash, blank content area |
| API timeout/no response | Cloudflare D1 latency or offline state | Data never loads, empty tables |
| Router navigation error | Chunk missing after deployment update | Stuck on blank transition |
| State init failure | localStorage corruption or Pinia error | No data, silent failure |
| Network interruption | User goes offline mid-session | All subsequent requests fail |

## 3. Architecture Changes

### 3.1 Lazy-Load Retry (`src/utils/retryLoader.js`)
- Wraps all `import()` calls with exponential-backoff retry (3 attempts, 500ms base delay)
- Emits `app:resource-load-error` global event on final failure
- Integrated into router via `retryLoaderWithFallback()` helper

### 3.2 API Request Wrapper (`src/utils/request.js`)
- Unified `fetch()` wrapper with:
  - Configurable timeout (default 10s)
  - Automatic retry for network errors and 5xx responses (2 retries, progressive delay)
  - Offline detection via `navigator.onLine`
  - Global `app:network-error` event dispatch on failure
- `jsonRequest()` helper for JSON APIs

### 3.3 Global Error Handlers (`src/main.js`)
- `app.config.errorHandler` — captures Vue component render, watcher, and lifecycle errors
- `app.config.warnHandler` — intercepts Vue warnings for monitoring
- `window.onerror` — catches global script errors
- `window.onunhandledrejection` — catches unhandled Promise rejections
- All handlers dispatch custom events consumable by `App.vue`

### 3.4 Router Guards (`src/router/index.js`)
- `beforeEach` — sets loading state, clears transient errors
- `afterEach` — tracks last successful route for recovery
- `onError` — categorizes failures (chunk vs network vs unknown) and redirects to dedicated error routes:
  - `/resource-error` — lazy-load chunk failure
  - `/network-error` — timeout / offline
  - `/error` — generic 500

### 3.5 App.vue Error Boundary
- `onErrorCaptured` — component-tree render error boundary
- Global event listeners for `app:resource-load-error`, `app:network-error`, `app:vue-render-error`, `app:global-error`
- Network state tracking (`online`/`offline` events)
- Three dedicated error display slots:
  - `ErrorPage` (500/render errors)
  - `ResourceError` (chunk load failures)
  - `NetworkError` (offline/API failures)

### 3.6 Skeleton Screen (`src/components/SkeletonScreen.vue`)
- Animated shimmer placeholders matching the dashboard layout
- Stats row, chart area, table rows, and side cards
- Shown during all route transitions instead of blank white space
- Graceful fade-in animation

## 4. File Modifications

| File | Change Type | Description |
|------|------------|-------------|
| `src/main.js` | Modified | Added global errorHandler, warnHandler, unhandledrejection, error listeners |
| `src/router/index.js` | Modified | retryLoader integration, error categorization, fallback routes |
| `src/App.vue` | Modified | Error boundary + skeleton screen integration, global event listeners, retry handlers |
| `src/stores/budgetStore.js` | Modified | Replaced raw `fetch` with `jsonRequest` (retry + timeout) |
| `src/utils/retryLoader.js` | Created | Lazy-import retry with exponential backoff |
| `src/utils/request.js` | Created | Unified fetch wrapper with timeout, retry, offline detection |
| `src/components/ErrorPage.vue` | Created | Standardized 500/generic error page with retry/home/back actions |
| `src/components/NetworkError.vue` | Created | Offline/network failure page with live connection status |
| `src/components/ResourceError.vue` | Created | Chunk/resource load failure page with reload action |
| `src/components/SkeletonScreen.vue` | Created | Full-layout skeleton placeholders with shimmer animation |

## 5. Error Scenario Coverage

- [x] Lazy route chunk fails to load → `ResourceError` page with retry
- [x] Component throws during render → `ErrorPage` (500) with return home
- [x] API request times out → Automatic retry (2x) then `NetworkError` page
- [x] API returns 500/502/503 → Automatic retry then fallback to localStorage
- [x] User goes offline → `NetworkError` page with live status indicator
- [x] User returns online → Status badge updates, retry becomes actionable
- [x] Unknown script error → Global handler → `ErrorPage`
- [x] Unhandled Promise rejection → Logged + event dispatched
- [x] localStorage corrupted → try/catch fallback to mock data
- [x] 404 route → `NotFound.vue` (pre-existing)

## 6. Performance Impact

- **Bundle size**: +~3 KB gzipped (error pages + utilities)
- **Initial load**: Unchanged (lazy components still code-split)
- **Route transition**: Skeleton screen adds perceived performance; no blocking JS
- **Retry overhead**: Max 3s additional wait only on failure paths
- **Memory**: Minimal (event listeners cleaned up in `onBeforeUnmount`)

## 7. Maintenance Guide

### Adding a new lazy route
Use the `lazy()` helper in `src/router/index.js`:
```js
import { retryLoaderWithFallback } from '../utils/retryLoader.js'
const lazy = (path) => () => retryLoaderWithFallback(() => import(path))

// In routes:
component: lazy('../components/MyNewPage.vue')
```

### Adding a new API call
Use `jsonRequest` from `src/utils/request.js`:
```js
import { jsonRequest } from '../utils/request.js'
const data = await jsonRequest('/api/my-endpoint', {}, { retries: 2 })
```

### Customizing retry behavior
Edit `retryLoader.js` options or `request.js` defaults. Both support `retries`, `delay`/`retryDelay`, and `timeout`.

### Monitoring in production
All errors log to console with prefixes:
- `[Vue ErrorHandler]` — component errors
- `[retryLoader]` — chunk load retries
- `[request]` — API retry attempts
- `[Router]` — navigation failures
- `[App]` — global / boundary errors

Integrate with Sentry/Bugsnag by wrapping the existing handlers.

## 8. Testing Checklist

1. Throttle network to "Slow 3G" and navigate between routes — verify skeleton screen appears
2. Block `/assets/*.js` chunks in DevTools — verify `ResourceError` page with retry
3. Go offline mid-session — verify `NetworkError` page with status indicator
4. Reconnect — verify status badge updates
5. Throw an error in a computed property — verify `ErrorPage` (500) appears
6. Corrupt `localStorage` key `fv_transactions` — verify fallback to mock data
7. Request a non-existent route — verify `NotFound.vue`
8. Measure build output — verify no unexpected bundle bloat

## 9. Future Iterations

- **Service Worker**: Add offline-first caching for chunks and API responses
- **Sentry Integration**: Pipe `errorHandler` and `request` failures to external monitoring
- **Toast Notifications**: Replace some full-page errors with non-blocking toasts for transient issues
- **Progressive Retry UI**: Show "Retrying (1/3)..." inline instead of jumping to error page immediately
