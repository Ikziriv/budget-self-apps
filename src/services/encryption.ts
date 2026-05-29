/**
 * FinVault Cryptographic Vault Service
 * Client-Side AES-256-GCM Encryption with PBKDF2 Key Derivation
 */

import { logger } from './logging';

let activeEncryptionKey: CryptoKey | null = null;
let activePasscodeSalt: string | null = null; // Store salt to verify passcode match

/**
 * Utility: Convert ArrayBuffer to Base64 String
 */
function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Utility: Convert Base64 String to ArrayBuffer
 */
function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Derives a CryptoKey using PBKDF2 from a raw string passcode
 */
export async function deriveKeyFromPasscode(passcode: string, saltBuffer?: Uint8Array): Promise<{ key: CryptoKey; salt: Uint8Array }> {
  try {
    const encoder = new TextEncoder();
    const passcodeBytes = encoder.encode(passcode);
    
    // Create base key from raw passcode bytes
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      passcodeBytes,
      'PBKDF2',
      false,
      ['deriveKey']
    );

    // Generate random salt or use existing salt for verification
    const salt = saltBuffer || window.crypto.getRandomValues(new Uint8Array(16));

    // Derive AES-GCM 256 key
    const key = await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt as any,
        iterations: 100000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable for safety
      ['encrypt', 'decrypt']
    );

    return { key, salt };
  } catch (err: any) {
    logger.error('Encryption', 'Key derivation failed', err?.message || err);
    throw err;
  }
}

/**
 * Locks the Vault (wipes encryption key from memory)
 */
export function lockVault(): void {
  activeEncryptionKey = null;
  activePasscodeSalt = null;
  logger.info('Encryption', 'Cryptographic vault locked. Key purged.');
}

/**
 * Unlocks the Vault by deriving and caching the active CryptoKey
 */
export async function unlockVault(passcode: string, expectedSaltB64?: string): Promise<boolean> {
  try {
    let saltBytes: Uint8Array | undefined;
    if (expectedSaltB64) {
      saltBytes = new Uint8Array(base64ToBuffer(expectedSaltB64));
    }
    
    const { key, salt } = await deriveKeyFromPasscode(passcode, saltBytes);
    activeEncryptionKey = key;
    activePasscodeSalt = bufferToBase64(salt);
    
    logger.info('Encryption', 'Cryptographic vault unlocked successfully.');
    return true;
  } catch (err) {
    logger.error('Encryption', 'Vault unlock failed');
    return false;
  }
}

/**
 * Check if the vault is currently unlocked
 */
export function isVaultUnlocked(): boolean {
  return activeEncryptionKey !== null;
}

/**
 * Expose current salt to save locally
 */
export function getActiveSalt(): string | null {
  return activePasscodeSalt;
}

/**
 * Encrypt a plaintext string using the active CryptoKey
 * Returns format: "v1:saltBase64:ivBase64:ciphertextBase64"
 */
export async function encryptText(plaintext: string): Promise<string> {
  if (!activeEncryptionKey || !activePasscodeSalt) {
    throw new Error('Cryptographic Vault is locked. Unlock required before write operations.');
  }

  try {
    const encoder = new TextEncoder();
    const dataBytes = encoder.encode(plaintext);
    
    // Generate a secure random 12-byte Initialization Vector (IV) for AES-GCM
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // Encrypt
    const ciphertextBuffer = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      activeEncryptionKey,
      dataBytes
    );

    const ivB64 = bufferToBase64(iv);
    const ciphertextB64 = bufferToBase64(ciphertextBuffer);

    return `v1:${activePasscodeSalt}:${ivB64}:${ciphertextB64}`;
  } catch (err: any) {
    logger.error('Encryption', 'Encryption failed', err?.message || err);
    throw err;
  }
}

/**
 * Decrypts a structured cipher string: "v1:saltBase64:ivBase64:ciphertextBase64"
 * Returns decrypted plaintext
 */
export async function decryptText(encryptedString: string): Promise<string> {
  if (!encryptedString || !encryptedString.startsWith('v1:')) {
    // Return unmodified if not encrypted
    return encryptedString;
  }

  if (!activeEncryptionKey) {
    throw new Error('Cryptographic Vault is locked. Unlock required before read operations.');
  }

  try {
    const parts = encryptedString.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted payload token format');
    }

    const [, , ivB64, ciphertextB64] = parts;
    
    const iv = new Uint8Array(base64ToBuffer(ivB64));
    const ciphertext = base64ToBuffer(ciphertextB64);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      activeEncryptionKey,
      ciphertext
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  } catch (err: any) {
    logger.error('Encryption', 'Decryption failed', err?.message || err);
    return '[Decrypt Error: Password Mismatch or Corrupted Payloads]';
  }
}
