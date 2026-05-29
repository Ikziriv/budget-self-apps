// src/utils/request.ts
// Unified fetch wrapper with timeout, retry strategy, and offline detection

const DEFAULT_TIMEOUT = 10000; // 10s
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY = 800;

export class RequestError extends Error {
  public status: number;
  public response: string;

  constructor(message: string, status: number, response: string) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
    this.response = response;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  return fetch(url, { ...options, signal: controller.signal }).finally(() => {
    clearTimeout(id);
  });
}

export interface RequestConfig {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

/**
 * Perform a fetch request with automatic retry and timeout.
 */
export async function request(
  url: string,
  options: RequestInit = {},
  config: RequestConfig = {}
): Promise<Response> {
  const {
    timeout = DEFAULT_TIMEOUT,
    retries = DEFAULT_RETRIES,
    retryDelay = DEFAULT_RETRY_DELAY
  } = config;

  let lastError: any = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, options, timeout);

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new RequestError(
          `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          text
        );
      }

      return response;
    } catch (err: any) {
      lastError = err;

      const isNetworkError =
        err.name === 'TypeError' ||
        err.name === 'AbortError' ||
        err.message?.includes('fetch') ||
        err.message?.includes('network');

      const isServerError = err instanceof RequestError && err.status >= 500;

      const shouldRetry =
        attempt < retries && (isNetworkError || isServerError || err.name === 'AbortError');

      if (shouldRetry) {
        console.warn(
          `[request] Attempt ${attempt + 1}/${retries + 1} failed for ${url}. Retrying...`
        );
        await sleep(retryDelay * (attempt + 1));
        continue;
      }

      break;
    }
  }

  // Dispatch global offline / error event so UI can react
  window.dispatchEvent(
    new CustomEvent('app:network-error', {
      detail: {
        url,
        error: lastError?.message || String(lastError),
        isOffline: !navigator.onLine
      }
    })
  );

  throw lastError;
}

/**
 * JSON API helper built on top of request().
 */
export async function jsonRequest<T = any>(
  url: string,
  options: RequestInit = {},
  config: RequestConfig = {}
): Promise<T> {
  const response = await request(url, options, config);
  return response.json();
}
