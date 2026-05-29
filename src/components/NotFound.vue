<template>
  <div class="not-found-container">
    <div class="not-found-content glass-panel">
      <h1 class="not-found-code">404</h1>
      <h2 class="not-found-title">Page Not Found</h2>
      <p class="not-found-text">
        The requested route does not exist. Please check the URL or return to the dashboard.
      </p>
      <router-link to="/dashboard" class="not-found-link">
        Return to Dashboard
      </router-link>
    </div>
  </div>
</template>

<style scoped>
.not-found-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 32px;
}

.not-found-content {
  max-width: 480px;
  width: 100%;
  padding: 48px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.not-found-code {
  font-size: 72px;
  font-weight: 800;
  color: var(--brand-primary);
  line-height: 1;
  font-family: var(--font-family-display);
}

.not-found-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.not-found-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.not-found-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12px 24px;
  background: var(--brand-primary);
  color: #fff;
  font-weight: 600;
  font-size: 14px;
  border-radius: var(--radius-md);
  text-decoration: none;
  margin-top: 8px;
  transition: all 0.2s ease;
}

.not-found-link:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}
</style>
