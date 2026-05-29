// src/utils/retryLoader.ts
// Lazy-load component wrapper with automatic retry and progressive delay

const DEFAULT_RETRIES = 3;
const DEFAULT_DELAY = 500;

interface RetryOptions {
  retries?: number;
  delay?: number;
}

/**
 * Wraps a dynamic import with automatic retry logic.
 * Prevents blank pages caused by transient network/load failures.
 */
export function retryLoader<T>(importFn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { retries = DEFAULT_RETRIES, delay = DEFAULT_DELAY } = options;

  return new Promise((resolve, reject) => {
    const attempt = (remaining: number, currentDelay: number) => {
      importFn()
        .then((mod) => resolve(mod))
        .catch((err) => {
          const attemptsUsed = retries - remaining + 1;
          console.warn(
            `[retryLoader] Attempt ${attemptsUsed}/${retries + 1} failed:`,
            err.message || err
          );

          if (remaining <= 0) {
            console.error('[retryLoader] All retry attempts exhausted.');
            reject(err);
            return;
          }

          setTimeout(() => {
            attempt(remaining - 1, currentDelay * 1.5);
          }, currentDelay);
        });
    };

    attempt(retries, delay);
  });
}

/**
 * Wraps a dynamic import with retry and emits a global event on final failure,
 * so the app shell can render a fallback UI instead of a blank page.
 */
export function retryLoaderWithFallback<T>(importFn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  return retryLoader(importFn, options).catch((err) => {
    window.dispatchEvent(
      new CustomEvent('app:resource-load-error', {
        detail: { error: err, source: importFn.toString() }
      })
    );
    throw err;
  });
}
