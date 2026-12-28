(function (global) {
  'use strict';

  const DEFAULT_CLIENT_ID = '698191813348-ca2kl38icle8s54cruim6901r0na3cgv.apps.googleusercontent.com';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

  // Access token is kept strictly in memory and never persisted to localStorage or IndexedDB.
  let accessToken = '';
  let tokenExpiresAt = 0;
  let tokenClient = null;
  let gisLoadPromise = null;

  function isConnected() {
    return Boolean(accessToken) && Date.now() < tokenExpiresAt - 15000;
  }

  function loadGisScript() {
    if (global.google && global.google.accounts && global.google.accounts.oauth2) {
      return Promise.resolve();
    }
    if (gisLoadPromise) return gisLoadPromise;
    gisLoadPromise = new Promise((resolve, reject) => {
      const script = global.document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error('Google Identity Services could not be loaded. Check internet connection.'));
      };
      global.document.head.appendChild(script);
    });
    return gisLoadPromise;
  }

  async function requestAccessToken(clientId = DEFAULT_CLIENT_ID, prompt = '') {
    await loadGisScript();
    return new Promise((resolve, reject) => {
      tokenClient = global.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: response => {
          if (response && response.error) {
            reject(new Error(response.error_description || response.error));
            return;
          }
          accessToken = response.access_token || '';
          const expiresIn = Number(response.expires_in || 3600);
          tokenExpiresAt = Date.now() + expiresIn * 1000;
          resolve(accessToken);
        }
      });
      tokenClient.requestAccessToken({ prompt });
    });
  }

  async function ensureToken(clientId = DEFAULT_CLIENT_ID) {
    if (isConnected()) return accessToken;
    return requestAccessToken(clientId, '');
  }

  function authHeaders(token, extra = {}) {
    return { Authorization: 'Bearer ' + token, ...extra };
  }

  async function uploadEncryptedBackup(envelope, fileName, clientId = DEFAULT_CLIENT_ID) {
    const token = await ensureToken(clientId);
    const metadata = {
      name: fileName,
      parents: ['appDataFolder'],
      mimeType: 'application/json'
    };
    const boundary = 'jk_bill_boundary_' + Date.now().toString(16);
    const body =
      '--' + boundary + '\r\n' +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) + '\r\n' +
      '--' + boundary + '\r\n' +
      'Content-Type: application/json\r\n\r\n' +
      JSON.stringify(envelope) + '\r\n' +
      '--' + boundary + '--';

    const res = await global.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: authHeaders(token, { 'Content-Type': 'multipart/related; boundary=' + boundary }),
      body
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error('Drive upload failed (' + res.status + '): ' + errText.slice(0, 120));
    }
    return res.json();
  }

  async function listBackups(clientId = DEFAULT_CLIENT_ID) {
    const token = await ensureToken(clientId);
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      orderBy: 'createdTime desc',
      pageSize: '20',
      fields: 'files(id,name,createdTime,size)'
    });
    const res = await global.fetch('https://www.googleapis.com/drive/v3/files?' + params.toString(), {
      headers: authHeaders(token)
    });
    if (!res.ok) {
      throw new Error('Could not list Drive backups (' + res.status + ').');
    }
    const json = await res.json();
    return Array.isArray(json.files) ? json.files : [];
  }

  async function downloadBackup(fileId, clientId = DEFAULT_CLIENT_ID) {
    if (!fileId) throw new Error('Backup file ID is required.');
    const token = await ensureToken(clientId);
    const res = await global.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media', {
      headers: authHeaders(token)
    });
    if (!res.ok) {
      throw new Error('Could not download Drive backup (' + res.status + ').');
    }
    return res.json();
  }

  function signOut() {
    const oldToken = accessToken;
    accessToken = '';
    tokenExpiresAt = 0;
    if (oldToken && global.google && global.google.accounts && global.google.accounts.oauth2) {
      try { global.google.accounts.oauth2.revoke(oldToken, () => {}); } catch (_) {}
    }
  }

  global.JKGDrive = Object.freeze({
    DEFAULT_CLIENT_ID,
    DRIVE_SCOPE,
    isConnected,
    requestAccessToken,
    uploadEncryptedBackup,
    listBackups,
    downloadBackup,
    signOut
  });
})(window);
