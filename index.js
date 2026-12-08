import 'dotenv/config';
import { mkdir } from 'node:fs/promises';
import { ConsoleLogger, createStore, unwrapMessage, WaClient } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';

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

const client = new WaClient(
  {
    store,
    sessionId: process.env.SESSION_ID || 'bot-pribadi',
    markOnlineOnConnect: true,
    history: { enabled: false },
    addons: { autoDecrypt: true, persistAllSecrets: true }
  },
  new ConsoleLogger('info')
);

// Zapo meminta pairing code saat autentikasi baru diperlukan.
// Tidak ada handler QR, jadi QR tidak ditampilkan.
let pairingRequested = false;

const requestPairingCode = async () => {
  if (pairingRequested || client.getState().registered) return;
  pairingRequested = true;

  try {
    await client.auth.requestPairingCode(botPhoneNumber);
  } catch (error) {
    pairingRequested = false;
    console.error('[PAIRING ERROR]', error.message);
  }
};

client.on('auth_pairing_required', requestPairingCode);
client.on('auth_qr', requestPairingCode);

client.on('auth_pairing_code', ({ code }) => {
  console.log('\n================================');
  console.log('PAIRING CODE:', code);
  console.log('================================\n');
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
    const key = event.key;
    const jid = key?.remoteJid;

    // Abaikan pesan yang dikirim oleh akun bot sendiri.
    if (!jid || key.fromMe) return;

    // Hanya chat pribadi, bukan grup/status/channel.
    if (!jid.endsWith('@s.whatsapp.net')) return;

    // Hanya nomor pemilik yang diizinkan.
    const sender = digits(jid.split('@')[0]);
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

    await client.message.send(jid, reply);
    console.log(`[REPLY] ${command} -> ${reply}`);
  } catch (error) {
    console.error('[MESSAGE ERROR]', error);
  }
});

console.log('[START] Menyalakan bot pribadi...');
await client.connect();
