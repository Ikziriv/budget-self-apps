import { describe, it, expect, beforeEach } from 'vitest';
import { 
  unlockVault, 
  lockVault, 
  isVaultUnlocked, 
  encryptText, 
  decryptText, 
  getActiveSalt 
} from '../encryption';

describe('FinVault Client-Side Cryptographic Vault Service', () => {
  beforeEach(() => {
    // Reset memory before each test case run
    lockVault();
  });

  it('starts off in a locked state', () => {
    expect(isVaultUnlocked()).toBe(false);
  });

  it('unlocks successfully with a secure passcode', async () => {
    const success = await unlockVault('secure-master-passcode-2026');
    expect(success).toBe(true);
    expect(isVaultUnlocked()).toBe(true);
    expect(getActiveSalt()).not.toBeNull();
  });

  it('fails decryption or locks down write actions when vault is locked', async () => {
    await expect(encryptText('sensitive transaction data')).rejects.toThrow();
  });

  it('encrypts plaintext correctly to standard cipher string format (v1:salt:iv:ciphertext)', async () => {
    await unlockVault('my-secure-key');
    const plaintext = 'Whole Foods $84.20 groceries';
    const encrypted = await encryptText(plaintext);
    
    expect(encrypted.startsWith('v1:')).toBe(true);
    
    const parts = encrypted.split(':');
    expect(parts.length).toBe(4); // v1, salt, iv, ciphertext
    expect(encrypted).not.toContain(plaintext); // Plaintext is hidden
  });

  it('decrypts encrypted payloads back to original plaintext flawlessly', async () => {
    await unlockVault('my-secure-key');
    const originalText = 'Highly confidential transaction notes';
    
    const encrypted = await encryptText(originalText);
    const decrypted = await decryptText(encrypted);
    
    expect(decrypted).toBe(originalText);
  });

  it('restores state from saved passcode salt correctly', async () => {
    await unlockVault('first-session-key');
    const originalText = 'Restore testing data';
    const encrypted = await encryptText(originalText);
    const firstSalt = getActiveSalt()!;
    
    // Purge memory
    lockVault();
    expect(isVaultUnlocked()).toBe(false);
    
    // Unlock using same passcode and expected salt
    const unlockSuccess = await unlockVault('first-session-key', firstSalt);
    expect(unlockSuccess).toBe(true);
    
    // Decrypt must succeed
    const decrypted = await decryptText(encrypted);
    expect(decrypted).toBe(originalText);
  });

  it('returns placeholder string on decryption failure when passcode is incorrect', async () => {
    await unlockVault('first-passcode');
    const originalText = 'Safe private information';
    const encrypted = await encryptText(originalText);
    
    // Purge memory
    lockVault();
    
    // Unlock with incorrect passcode
    await unlockVault('wrong-passcode');
    
    const decrypted = await decryptText(encrypted);
    expect(decrypted).toContain('[Decrypt Error: Password Mismatch or Corrupted Payloads]');
  });
});
