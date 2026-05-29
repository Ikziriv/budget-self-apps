<script setup>
import { computed } from 'vue'

const props = defineProps({
  rows: { type: Number, default: 4 },
  cols: { type: Number, default: 3 },
  showHeader: { type: Boolean, default: true },
  showChart: { type: Boolean, default: false },
  showStats: { type: Boolean, default: true }
})

const cardArray = computed(() => Array.from({ length: props.cols }))
const rowArray = computed(() => Array.from({ length: props.rows }))
</script>

<template>
  <div class="skeleton-container" aria-busy="true" aria-label="Loading content">
    <!-- Stats Row -->
    <div v-if="showStats" class="skeleton-stats-row">
      <div v-for="n in 4" :key="n" class="skeleton-stat-card glass-panel">
        <div class="skeleton-stat-icon shimmer"></div>
        <div class="skeleton-stat-text">
          <div class="skeleton-line shimmer" style="width: 60%"></div>
          <div class="skeleton-line shimmer" style="width: 40%"></div>
        </div>
      </div>
    </div>

    <!-- Header + Chart / Table Layout -->
    <div class="skeleton-main-layout">
      <!-- Left Column (Chart or Table) -->
      <div class="skeleton-left-col">
        <div v-if="showHeader" class="skeleton-header">
          <div class="skeleton-title shimmer" style="width: 35%"></div>
          <div class="skeleton-subtitle shimmer" style="width: 20%"></div>
        </div>

        <div v-if="showChart" class="skeleton-chart glass-panel shimmer"></div>

        <div class="skeleton-table glass-panel">
          <div class="skeleton-table-header">
            <div v-for="n in 5" :key="n" class="skeleton-th shimmer"></div>
          </div>
          <div v-for="row in rowArray" :key="row" class="skeleton-table-row">
            <div v-for="n in 5" :key="n" class="skeleton-td shimmer"></div>
          </div>
        </div>
      </div>

      <!-- Right Column (Cards) -->
      <div class="skeleton-right-col">
        <div v-for="(card, idx) in cardArray" :key="idx" class="skeleton-card glass-panel">
          <div class="skeleton-card-header">
            <div class="skeleton-line shimmer" style="width: 50%"></div>
          </div>
          <div class="skeleton-card-body">
            <div class="skeleton-line shimmer" style="width: 80%"></div>
            <div class="skeleton-line shimmer" style="width: 60%"></div>
            <div class="skeleton-line shimmer" style="width: 70%"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.skeleton-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 8px 0;
  animation: skeletonFadeIn 0.3s ease;
}

@keyframes skeletonFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* Shimmer effect */
.shimmer {
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.03) 25%,
    rgba(255, 255, 255, 0.07) 50%,
    rgba(255, 255, 255, 0.03) 75%
  );
  background-size: 200% 100%;
  animation: shimmerMove 1.4s ease-in-out infinite;
  border-radius: 6px;
}

@keyframes shimmerMove {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* Stats Row */
.skeleton-stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

@media (max-width: 1024px) {
  .skeleton-stats-row {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .skeleton-stats-row {
    grid-template-columns: 1fr;
  }
}

.skeleton-stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  border-radius: var(--radius-lg);
}

.skeleton-stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
}

.skeleton-stat-text {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.skeleton-line {
  height: 12px;
  border-radius: 4px;
}

/* Main Layout */
.skeleton-main-layout {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 24px;
}

@media (max-width: 1024px) {
  .skeleton-main-layout {
    grid-template-columns: 1fr;
  }
}

.skeleton-left-col {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.skeleton-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.skeleton-title {
  height: 24px;
  border-radius: 6px;
}

.skeleton-subtitle {
  height: 14px;
  border-radius: 4px;
  max-width: 160px;
}

.skeleton-chart {
  height: 280px;
  border-radius: var(--radius-lg);
}

/* Table */
.skeleton-table {
  padding: 20px;
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skeleton-table-header {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--glass-border);
}

.skeleton-th {
  height: 14px;
}

.skeleton-table-row {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.skeleton-td {
  height: 12px;
}

/* Right Column Cards */
.skeleton-right-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.skeleton-card {
  padding: 20px;
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.skeleton-card-header {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--glass-border);
}

.skeleton-card-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
