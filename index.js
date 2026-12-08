
import 'dotenv/config';
import { ConsoleLogger, createStore, WaClient } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';

const ownerNumber = process.env.OWNER_NUMBER;

if (!ownerNumber) {
  console.error('OWNER_NUMBER belum diisi di .env');
  process.exit(1);
}

const store = createStore({
  backends: {
    sqlite: createSqliteStore({
      path: './session/auth.sqlite'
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
  { store, sessionId: 'bot-pribadi' },
  new ConsoleLogger('info')
);

client.on('auth_pairing_code', ({ code }) => {
  console.log('\nPAIRING CODE:', code);
});

client.on('auth_paired', ({ credentials }) => {
  console.log('WhatsApp terhubung:', credentials.meJid);
});

client.on('message', async (event) => {
  const jid = event.key?.remoteJid;
  const text = event.message?.conversation;

  if (!jid || !text) return;

  // Hanya pesan pribadi dari nomor pemilik.
  if (!jid.endsWith('@s.whatsapp.net')) return;

  const sender = jid.split('@')[0];

  if (sender !== ownerNumber.replace(/\D/g, '')) return;

  const rules = {
    halo: 'Halo juga!',
    tes: 'Bot aktif.',
    ping: 'Pong!'
  };

  const reply = rules[text.trim().toLowerCase()];

  if (!reply) return;

  await client.message.send(jid, reply);
  console.log(`[REPLY] ${text} -> ${reply}`);
});

await client.connect();

