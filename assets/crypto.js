(function (global) {
  'use strict';

  const PBKDF2_ITERATIONS = 150000;
  const BACKUP_FORMAT = 'jk-bill-encrypted-v1';

  function bytesToBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return global.btoa(binary);
  }

  function base64ToBytes(b64) {
    const binary = global.atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function ensureCrypto() {
    if (!global.crypto || !global.crypto.subtle) {
      throw new Error('WebCrypto is not available in this browser.');
    }
    return global.crypto;
  }

  async function deriveAesKey(passphrase, salt, iterations = PBKDF2_ITERATIONS) {
    const c = ensureCrypto();
    const enc = new TextEncoder();
    const baseKey = await c.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBackup(data, passphrase) {
    if (!passphrase || passphrase.length < 4) {
      throw new Error('Backup password must be at least 4 characters.');
    }
    const c = ensureCrypto();
    const salt = c.getRandomValues(new Uint8Array(16));
    const iv = c.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const ciphertext = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
    return {
      format: BACKUP_FORMAT,
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      createdAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(ciphertext)
    };
  }

  function isEncryptedEnvelope(obj) {
    return Boolean(obj) && typeof obj === 'object' && obj.format === BACKUP_FORMAT &&
      typeof obj.salt === 'string' && typeof obj.iv === 'string' && typeof obj.ciphertext === 'string';
  }

  async function decryptBackup(envelope, passphrase) {
    if (!isEncryptedEnvelope(envelope)) {
      throw new Error('Invalid encrypted backup envelope.');
    }
    if (!passphrase) {
      throw new Error('Password is required to decrypt this backup.');
    }
    const c = ensureCrypto();
    const iterations = Number.isInteger(envelope.iterations) && envelope.iterations >= 10000
      ? envelope.iterations : PBKDF2_ITERATIONS;
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const key = await deriveAesKey(passphrase, salt, iterations);
    const plaintext = await c.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return JSON.parse(new TextDecoder().decode(plaintext));
  }

  async function hashPasscode(passcode, existingSaltBase64) {
    const c = ensureCrypto();
    const salt = existingSaltBase64 ? base64ToBytes(existingSaltBase64) : c.getRandomValues(new Uint8Array(16));
    const enc = new TextEncoder();
    const baseKey = await c.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, ['deriveBits']);
    const bits = await c.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      baseKey,
      256
    );
    return {
      salt: bytesToBase64(salt),
      hash: bytesToBase64(new Uint8Array(bits))
    };
  }

  async function verifyPasscode(passcode, saltBase64, expectedHashBase64) {
    if (!passcode || !saltBase64 || !expectedHashBase64) return false;
    const { hash } = await hashPasscode(passcode, saltBase64);
    if (hash.length !== expectedHashBase64.length) return false;
    let diff = 0;
    for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ expectedHashBase64.charCodeAt(i);
    return diff === 0;
  }

  global.JKCrypto = Object.freeze({
    BACKUP_FORMAT,
    encryptBackup,
    decryptBackup,
    isEncryptedEnvelope,
    hashPasscode,
    verifyPasscode
  });
})(window);
