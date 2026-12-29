(function (global) {
  'use strict';

  function hasNativeBridge() {
    return Boolean(
      global.AndroidBiometric &&
      typeof global.AndroidBiometric.isAvailable === 'function' &&
      typeof global.AndroidBiometric.authenticate === 'function'
    );
  }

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
    if (hasNativeBridge()) return true;
    return Boolean(
      global.PublicKeyCredential &&
      global.navigator &&
      global.navigator.credentials &&
      typeof global.navigator.credentials.create === 'function' &&
      typeof global.navigator.credentials.get === 'function'
    );
  }

  async function isPlatformAvailable() {
    if (hasNativeBridge()) {
      try { return Boolean(global.AndroidBiometric.isAvailable()); } catch (_) { return false; }
    }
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

  function invokeNativeAuth() {
    return new Promise((resolve, reject) => {
      global.__jkNativeBioResult = (ok, err) => {
        delete global.__jkNativeBioResult;
        if (ok) resolve(true);
        else reject(new Error(err || 'Biometric verification cancelled.'));
      };
      try {
        global.AndroidBiometric.authenticate();
      } catch (e) {
        delete global.__jkNativeBioResult;
        reject(e);
      }
    });
  }

  async function register(displayName = 'Store Owner') {
    if (hasNativeBridge()) {
      const available = await isPlatformAvailable();
      if (!available) {
        throw new Error('Phone-ல் Fingerprint / Screen Lock முதலில் அமைக்கவும்.');
      }
      await invokeNativeAuth();
      return 'android-native-biometric';
    }
    if (!isSupported()) {
      throw new Error('இந்த browser-ல் பயோமெட்ரிக் ஆதரவு இல்லை. PIN Lock பயன்படுத்தவும்.');
    }
    const available = await isPlatformAvailable();
    if (!available) {
      throw new Error('இந்த சாதனத்தில் Fingerprint / Face ID அமைக்கப்படவில்லை.');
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
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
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
    if (hasNativeBridge() && credentialIdBase64 === 'android-native-biometric') {
      return invokeNativeAuth();
    }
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
    hasNativeBridge,
    register,
    authenticate
  });
})(window);
