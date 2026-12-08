import 'dotenv/config';
import WebSocket from 'ws';
import { mkdir } from 'node:fs/promises';
import { ConsoleLogger, createStore, unwrapMessage, WaClient } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';

// Termux Node's built-in WebSocket can fail without exposing the underlying
// socket error. Zapo reads globalThis.WebSocket when WaClient is constructed.
// Use the supported "ws" implementation on Termux and log its real errors.
if (process.env.PREFIX?.includes('/com.termux/')) {
  class TermuxWebSocket extends WebSocket {
    constructor(url, protocols) {
      super(url, protocols);
      this.on('error', (error) => {
        console.error(
          `[WS DETAIL] ${url}: ${error.code || 'WS_ERROR'} ${error.message || String(error)}`
        );
      });
    }
  }

  globalThis.WebSocket = TermuxWebSocket;
  console.log('[TRANSPORT] Termux detected; using the ws WebSocket implementation.');
}

const digits = (value = '') => value.replace(/\D/g, '');
const ownerNumber = digits(process.env.OWNER_NUMBER);
const botPhoneNumber = digits(process.env.BOT_PHONE_NUMBER);

if (!ownerNumber || !botPhoneNumber) {
  console.error('Isi OWNER_NUMBER dan BOT_PHONE_NUMBER di file .env terlebih dahulu.');
  process.exit(1);
}

await mkdir('./session', { recursive: true });

const store = createStore({
  backends: {
    sqlite: createSqliteStore({
      path: './session/auth.sqlite',
      driver: 'node',
      pragmas: { journal_mode: 'WAL', synchronous: 'NORMAL' }
    })
  },
  providers: {
    auth: 'sqlite',
    signal: 'sqlite',
    preKey: 'sqlite',
    session: 'sqlite',
    identity: 'sqlite',
    senderKey: 'sqlite',
    appState: 'sqlite',
    privacyToken: 'sqlite',
    messages: 'sqlite',
    threads: 'sqlite',
    contacts: 'sqlite'
  }
});

// Keep the connection/auth setup aligned with Zapota's createZapoAdapter.
const client = new WaClient(
  {
    store,
    sessionId: process.env.SESSION_ID || 'bot-pribadi',
    markOnlineOnConnect: true,
    recoverFromClientTooOld: true,
    history: { enabled: false },
    addons: { autoDecrypt: true, persistAllSecrets: true }
  },
  new ConsoleLogger('info')
);

// Same one-request-on-demand pairing flow used by Zapota.
// The QR event is only used as a signal to request a phone-number code;
// no QR image is displayed.
let pairingRequested = false;

const requestPairingCodeWhenNeeded = async () => {
  if (pairingRequested || client.getState().registered) return;
  pairingRequested = true;

  try {
    await client.auth.requestPairingCode(botPhoneNumber);
  } catch (error) {
    pairingRequested = false;
    console.error('[PAIRING ERROR]', error.message);
  }
};

client.on('auth_pairing_required', requestPairingCodeWhenNeeded);
client.on('auth_qr', requestPairingCodeWhenNeeded);

client.on('auth_pairing_code', ({ code }) => {
  console.log('\n================================');
  console.log('PAIRING CODE:', code);
  console.log('================================\n');
});

client.on('auth_pairing_error', (error) => {
  console.error('[PAIRING ERROR]', error?.message || error);
});

client.on('auth_paired', ({ credentials }) => {
  console.log('[AUTH] Berhasil tertaut:', credentials?.meJid || 'WhatsApp');
});

client.on('connection', (event) => {
  if (event.status === 'open') {
    console.log('[WHATSAPP] Bot terhubung.');
  } else {
    console.log('[WHATSAPP]', event.reason || event.status || 'status berubah');
  }
});

const rules = {
  halo: 'Halo juga!',
  tes: 'Bot aktif.',
  ping: 'Pong!'
};

client.on('message', async (event) => {
  try {
    const key = event?.key;
    const jid = key?.remoteJid;

    // Diagnostic: confirm Zapo emits the incoming message event before filtering.
    console.log(
      `[MESSAGE EVENT] fromMe=${String(key?.fromMe)} jid=${jid || 'unknown'}`
    );

    // Pesan harus berasal dari nomor pemilik, bukan dari akun bot sendiri.
    if (!jid || key.fromMe !== false) return;

    // Hanya chat pribadi. Abaikan grup, status/broadcast, dan channel.
    if (
      key.isGroup ||
      key.isBroadcast ||
      key.isNewsletter ||
      jid.endsWith('@g.us') ||
      jid === 'status@broadcast' ||
      jid.endsWith('@newsletter')
    ) return;

    // Untuk chat pribadi, remoteJid adalah JID pengirim pesan masuk.
    const sender = digits((key.participant || jid).split('@')[0]);
    if (sender !== ownerNumber) return;

    const message = unwrapMessage(event.message || {});
    const text =
      message?.conversation ??
      message?.extendedTextMessage?.text ??
      '';

    const command = text.trim().toLowerCase();
    if (!command) return;

    const reply = rules[command];
    if (!reply) return;

    // Balas ke chat yang sama dengan pesan pemilik.
    await client.message.send(jid, reply);
    console.log(`[REPLY] ${sender}: ${command} -> ${reply}`);
  } catch (error) {
    console.error('[MESSAGE ERROR]', error);
  }
});

console.log('[START] Menyalakan bot pribadi...');
try {
  await client.connect();
} catch (error) {
  // WaComms schedules its own reconnect attempts after a failed socket open.
  // Catch the initial wait timeout so it does not become an uncaught crash.
  console.error('[CONNECT WAIT]', error.message);
  console.error('[INFO] Koneksi awal gagal; Zapo akan mencoba reconnect otomatis.');
}
