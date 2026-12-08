import 'dotenv/config';
import { mkdirSync } from 'node:fs';
import WebSocket from 'ws';

mkdirSync('.auth', { recursive: true });
globalThis.WebSocket = WebSocket;
import { createPinoLogger, createStore, WaClient } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';

const phoneNumber = process.env.BOT_PHONE_NUMBER;
if (!phoneNumber) throw new Error('BOT_PHONE_NUMBER belum diisi di file .env');

const logger = await createPinoLogger({ level: 'info', pretty: true });
const store = createStore({
  backends: { sqlite: createSqliteStore({ path: '.auth/state.sqlite', driver: 'auto' }) },
  providers: {
    auth: 'sqlite', signal: 'sqlite', preKey: 'sqlite', session: 'sqlite',
    identity: 'sqlite', senderKey: 'sqlite', appState: 'sqlite',
    privacyToken: 'sqlite', messages: 'sqlite', threads: 'sqlite', contacts: 'sqlite'
  }
});

const client = new WaClient({ store, sessionId: process.env.SESSION_ID || 'ping-bot' }, logger);

// Pairing-code flow: request a phone code once Zapo reaches the active QR stage.
let pairingRequestInFlight = false;
let pairingCodeShown = false;

async function requestPhonePairingCode(source) {
  if (pairingRequestInFlight || pairingCodeShown) return;
  pairingRequestInFlight = true;
  console.log('[AUTH] Requesting phone pairing code from:', source);
  try {
    const code = await client.auth.requestPairingCode(phoneNumber);
    if (!code) throw new Error('Zapo returned an empty pairing code');
    pairingCodeShown = true;
    console.log('\n================================');
    console.log('PAIRING CODE:', code.match(/.{1,4}/g)?.join('-') ?? code);
    console.log('================================\n');
  } catch (error) {
    console.error('[PAIRING ERROR]', error);
  } finally {
    pairingRequestInFlight = false;
  }
}

client.on('auth_pairing_required', () => {
  console.log('[AUTH] auth_pairing_required received');
  void requestPhonePairingCode('auth_pairing_required');
});

client.on('auth_qr', () => {
  console.log('[AUTH] auth_qr received');
  void requestPhonePairingCode('auth_qr');
});

client.on('auth_pairing_code', ({ code }) => {
  console.log('[AUTH] auth_pairing_code received');
  if (!pairingCodeShown && code) {
    pairingCodeShown = true;
    console.log('\n================================');
    console.log('PAIRING CODE:', code.match(/.{1,4}/g)?.join('-') ?? code);
    console.log('================================\n');
  }
});

client.once('auth_paired', ({ credentials }) => {
  console.log('[PAIRED]', credentials.meJid);
});
client.on('connection', (event) => {
  console.log('[CONNECTION]', event.status, event.reason || '');
});

// Minimal official Quickstart pattern: ping -> pong. No sender/owner filter.
client.on('message', async (event) => {
  const text = event.message?.conversation ?? event.message?.extendedTextMessage?.text;
  if (text?.trim().toLowerCase() !== 'ping') return;
  await client.message.send(event.key.remoteJid, 'pong');
  console.log('[REPLIED] ping -> pong');
});

console.log('[START] Ping bot starting...');
await client.connect();
