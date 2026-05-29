import crypto from 'crypto';

// Polyfill Web Crypto API
if (typeof global.crypto === 'undefined') {
  Object.defineProperty(global, 'crypto', {
    value: (crypto as any).webcrypto || crypto,
    writable: true,
  });
}

// Ensure window is defined and maps to global context
if (typeof (global as any).window === 'undefined') {
  (global as any).window = global;
}

if (typeof (global as any).window.crypto === 'undefined') {
  (global as any).window.crypto = global.crypto;
}

// Polyfill btoa and atob for Base64 translation
if (typeof (global as any).window.btoa === 'undefined') {
  (global as any).window.btoa = (str: string) => Buffer.from(str, 'binary').toString('base64');
}

if (typeof (global as any).window.atob === 'undefined') {
  (global as any).window.atob = (str: string) => Buffer.from(str, 'base64').toString('binary');
}

// Polyfill localStorage mock
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
    key: (index: number) => Object.keys(store)[index] || null,
    get length() { return Object.keys(store).length; }
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true
});

// Polyfill navigator.onLine mock
Object.defineProperty(global.navigator, 'onLine', {
  value: true,
  writable: true
});
