(function (global) {
  'use strict';

  function bytesToBase64(bytes) {
    let binary = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
    return global.btoa(binary);
  }

  function base64ToBytes(b64) {
    const binary = global.atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function isSupported() {
    return Boolean(
      global.PublicKeyCredential &&
      global.navigator &&
      global.navigator.credentials &&
      typeof global.navigator.credentials.create === 'function' &&
      typeof global.navigator.credentials.get === 'function'
    );
  }

  async function isPlatformAvailable() {
    if (!isSupported()) return false;
    if (typeof global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
      return false;
    }
    try {
      return await global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (_) {
      return false;
    }
  }

  async function register(displayName = 'Store Owner') {
    if (!isSupported()) {
      throw new Error('Biometric login is not supported in this browser.');
    }
    const available = await isPlatformAvailable();
    if (!available) {
      throw new Error('No fingerprint/face authenticator available on this device.');
    }
    const challenge = global.crypto.getRandomValues(new Uint8Array(32));
    const userId = global.crypto.getRandomValues(new Uint8Array(16));
    const credential = await global.navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'JayaKumar Bill' },
        user: {
          id: userId,
          name: displayName || 'owner',
          displayName: displayName || 'Store Owner'
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },   // ES256
          { type: 'public-key', alg: -257 }  // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred'
        },
        timeout: 60000,
        attestation: 'none'
      }
    });
    if (!credential || !credential.rawId) {
      throw new Error('Biometric registration was cancelled.');
    }
    return bytesToBase64(new Uint8Array(credential.rawId));
  }

  async function authenticate(credentialIdBase64) {
    if (!isSupported() || !credentialIdBase64) {
      throw new Error('Biometric login is not configured.');
    }
    const challenge = global.crypto.getRandomValues(new Uint8Array(32));
    const assertion = await global.navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{
          type: 'public-key',
          id: base64ToBytes(credentialIdBase64),
          transports: ['internal']
        }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    return Boolean(assertion && assertion.rawId);
  }

  global.JKBiometric = Object.freeze({
    isSupported,
    isPlatformAvailable,
    register,
    authenticate
  });
})(window);
