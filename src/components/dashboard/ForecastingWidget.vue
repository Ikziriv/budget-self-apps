<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import { useBudgetStore } from '../../stores/budgetStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { Chart, registerables } from 'chart.js'
import { TrendingUp, AlertCircle, CheckCircle } from 'lucide-vue-next'
import { currencyService } from '../../services/currency'

Chart.register(...registerables)

const budgetStore = useBudgetStore()
const settingsStore = useSettingsStore()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

// Calculation logic for daily spending burn rate
const daysInCurrentMonth = computed(() => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
})

const currentDayOfMonth = computed(() => {
  return new Date().getDate()
})

const forecastData = computed(() => {
  const days = daysInCurrentMonth.value
  const today = currentDayOfMonth.value
  const baseCurr = settingsStore.baseCurrency
  
  // Initialize daily arrays
  const actualCumulative = new Array(days).fill(null)
  const projectedCumulative = new Array(days).fill(null)
  
  // Calculate daily spending
  const dailySpending = new Array(days + 1).fill(0)
  
  const now = new Date()
  budgetStore.transactions.forEach(tx => {
    const txDate = new Date(tx.date)
    if (txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear()) {
      const day = txDate.getDate()
      if (day >= 1 && day <= days) {
        const convertedAmount = currencyService.convert(
          tx.amount,
          tx.currency,
          baseCurr,
          budgetStore.exchangeRates
        )
        dailySpending[day] += convertedAmount
      }
    }
  })

  // Cumulative sums
  let runningSum = 0
  for (let d = 1; d <= today; d++) {
    runningSum += dailySpending[d]
    actualCumulative[d - 1] = parseFloat(runningSum.toFixed(2))
    projectedCumulative[d - 1] = parseFloat(runningSum.toFixed(2))
  }

  // Linear projection burn rate
  const averageDailyBurn = today > 0 ? runningSum / today : 0
  let projectedSum = runningSum
  
  for (let d = today + 1; d <= days; d++) {
    projectedSum += averageDailyBurn
    projectedCumulative[d - 1] = parseFloat(projectedSum.toFixed(2))
  }

  // Combined Monthly Budget
  const totalMonthlyBudget = Object.values(budgetStore.budgets).reduce((a, b) => a + b, 0)

  return {
    labels: Array.from({ length: days }, (_, i) => `Day ${i + 1}`),
    actual: actualCumulative,
    projected: projectedCumulative,
    budget: totalMonthlyBudget,
    projectedEndAmount: parseFloat(projectedSum.toFixed(2)),
    averageDailyBurn: parseFloat(averageDailyBurn.toFixed(2))
  }
})

const isOverBudgetProjected = computed(() => {
  return forecastData.value.projectedEndAmount > forecastData.value.budget
})

const renderForecastChart = () => {
  if (!canvasRef.value) return
  
  if (chartInstance) {
    chartInstance.destroy()
  }

  const ctx = canvasRef.value.getContext('2d')
  if (!ctx) return

  // Chart configuration with gradients
  const actualGradient = ctx.createLinearGradient(0, 0, 0, 200)
  actualGradient.addColorStop(0, 'rgba(96, 165, 250, 0.25)')
  actualGradient.addColorStop(1, 'rgba(96, 165, 250, 0.0)')

  const projectedGradient = ctx.createLinearGradient(0, 0, 0, 200)
  projectedGradient.addColorStop(0, 'rgba(139, 92, 246, 0.15)')
  projectedGradient.addColorStop(1, 'rgba(139, 92, 246, 0.0)')

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: forecastData.value.labels,
      datasets: [
        {
          label: 'Settled Spending',
          data: forecastData.value.actual,
          borderColor: '#60A5FA',
          borderWidth: 2.5,
          pointBackgroundColor: '#60A5FA',
          pointRadius: 0,
          pointHoverRadius: 4,
          fill: true,
          backgroundColor: actualGradient,
          tension: 0.3
        },
        {
          label: 'Projected Spend Trend',
          data: forecastData.value.projected,
          borderColor: '#8B5CF6',
          borderWidth: 2,
          borderDash: [5, 5],
          pointRadius: 0,
          fill: true,
          backgroundColor: projectedGradient,
          tension: 0.3
        },
        {
          label: 'Spending Limit Cap',
          data: new Array(daysInCurrentMonth.value).fill(forecastData.value.budget),
          borderColor: 'rgba(239, 68, 68, 0.5)',
          borderWidth: 1.5,
          borderDash: [3, 6],
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: '#94A3B8',
            font: { family: 'Inter', size: 11 }
          }
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          backgroundColor: '#0F172A',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          titleColor: '#F8FAFC',
          bodyColor: '#94A3B8',
          bodyFont: { family: 'Inter' }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#64748B',
            font: { size: 9 },
            maxTicksLimit: 10
          },
          grid: {
            color: 'rgba(255,255,255,0.02)'
          }
        },
        y: {
          ticks: {
            color: '#64748B',
            font: { size: 9 },
            callback: (val) => `${settingsStore.baseCurrency} ` + val
          },
          grid: {
            color: 'rgba(255,255,255,0.03)'
          }
        }
      }
    }
  })
}

// Watch data arrays to redraw charts on changes
watch(
  [forecastData, () => settingsStore.baseCurrency],
  () => {
    renderForecastChart()
  },
  { deep: true }
)

onMounted(() => {
  renderForecastChart()
})

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy()
  }
})
</script>

<template>
  <div class="forecast-card glass-panel">
    <div class="forecast-header">
      <div>
        <h3 class="panel-title text-gradient-primary">
          <TrendingUp class="panel-icon text-indigo" />
          Spending Velocity Forecast
        </h3>
        <p class="panel-subtitle">Predictive month-end cash outflows projection</p>
      </div>

      <!-- Quick Trend Badges -->
      <div 
        class="forecast-badge"
        :class="isOverBudgetProjected ? 'badge-alert' : 'badge-success'"
      >
        <AlertCircle v-if="isOverBudgetProjected" class="badge-icon" />
        <CheckCircle v-else class="badge-icon" />
        <span>
          {{ isOverBudgetProjected ? 'Limit breach projected' : 'Outflows within plan' }}
        </span>
      </div>
    </div>

    <!-- Metrics Row -->
    <div class="forecast-metrics-grid">
      <div class="f-metric">
        <span class="fm-label">Avg Daily Outflow</span>
        <span class="fm-val">${{ forecastData.averageDailyBurn.toFixed(2) }}</span>
      </div>
      <div class="f-metric">
        <span class="fm-label">Projected Month-End</span>
        <span class="fm-val" :class="{ 'text-rose': isOverBudgetProjected }">
          ${{ forecastData.projectedEndAmount.toFixed(2) }}
        </span>
      </div>
      <div class="f-metric">
        <span class="fm-label">Allocation Cap</span>
        <span class="fm-val">${{ forecastData.budget.toFixed(2) }}</span>
      </div>
    </div>

    <!-- Canvas Wrapper -->
    <div class="forecast-chart-container">
      <canvas ref="canvasRef"></canvas>
    </div>

    <div class="forecast-footer-notes">
      <span class="warning-alert-indicator" :class="{ active: isOverBudgetProjected }"></span>
      <p class="forecast-tip">
        {{ isOverBudgetProjected 
          ? `Based on daily burn velocity, you are projected to exceed your monthly limit by $${(forecastData.projectedEndAmount - forecastData.budget).toFixed(2)}. Cost containment suggested.`
          : `Excellent! Current spending momentum projects $${(forecastData.budget - forecastData.projectedEndAmount).toFixed(2)} under limit. Keep it up!`
        }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.forecast-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.forecast-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}

.panel-icon {
  width: 18px;
  height: 18px;
}

.text-indigo {
  color: var(--accent-indigo) !important;
}

.panel-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 2px;
}

.forecast-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}

.badge-alert {
  background-color: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.2);
  color: var(--accent-rose);
}

.badge-success {
  background-color: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.2);
  color: var(--accent-emerald);
}

.badge-icon {
  width: 14px;
  height: 14px;
}

/* Metrics Grid */
.forecast-metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  background: rgba(255, 255, 255, 0.01);
  border: 1px solid var(--glass-border);
  padding: 12px;
  border-radius: var(--radius-sm);
}

.f-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.fm-label {
  font-size: 11px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.fm-val {
  font-size: 15px;
  font-family: var(--font-family-display);
  font-weight: 700;
  color: var(--color-text-primary);
}

.text-rose {
  color: var(--accent-rose);
}

/* Chart Container */
.forecast-chart-container {
  position: relative;
  width: 100%;
  height: 190px;
}

.forecast-footer-notes {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.warning-alert-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent-emerald);
  margin-top: 6px;
  flex-shrink: 0;
}

.warning-alert-indicator.active {
  background: var(--accent-rose);
  box-shadow: 0 0 8px var(--accent-rose);
}

.forecast-tip {
  margin: 0;
}
</style>
