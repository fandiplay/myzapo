# myzapo

Bot WhatsApp pribadi yang hanya membalas pesan dari nomor pemilik. Dibuat dengan `zapo-js`, tanpa AI, plugin, dashboard, atau fitur tambahan.

## Fitur

- Login menggunakan pairing code (tanpa QR).
- Sesi tersimpan di `session/auth.sqlite`.
- Hanya pesan pribadi masuk dari nomor `OWNER_NUMBER` (`key.fromMe === false`) yang diproses.
- Aturan awal: `halo`, `tes`, dan `ping`.
- Pesan dari nomor lain, pesan yang dikirim akun bot sendiri, grup, status, channel, dan teks di luar aturan diabaikan.
- Termux memakai implementasi WebSocket `ws` agar error socket asli terlihat di log.

## Persyaratan

- Node.js 22.13 atau lebih baru (proyek ini menggunakan `node:sqlite`).
- Termux dengan Node.js dan npm.

## Instalasi di Termux

```bash
pkg update
pkg install nodejs-lts git
git clone https://github.com/fandiplay/myzapo.git
cd myzapo
npm install
cp .env.example .env
nano .env
npm start
```

Isi `.env`:

```env
OWNER_NUMBER=628xxxxxxxxxx
BOT_PHONE_NUMBER=628xxxxxxxxxx
SESSION_ID=bot-pribadi
```

- `OWNER_NUMBER`: nomor WhatsApp pemilik yang diizinkan mengirim perintah.
- `BOT_PHONE_NUMBER`: nomor WhatsApp yang ditautkan sebagai bot.
- Gunakan format internasional tanpa tanda `+`, spasi, atau tanda baca. Kedua nomor boleh berbeda.
- Gunakan format internasional tanpa tanda `+`, spasi, atau tanda baca.


## Pairing

Saat menjalankan `npm start`, tunggu pairing code muncul di terminal.

Di WhatsApp pada akun yang akan dijadikan bot:
1. Buka **Perangkat tertaut**.
2. Pilih **Tautkan perangkat**.
3. Pilih opsi **Tautkan dengan nomor telepon**.
4. Masukkan kode yang muncul di Termux.

Jangan bagikan pairing code atau file `.env`.

## Menjalankan kembali

```bash
cd ~/myzapo
npm start
```

Sesi disimpan di `session/auth.sqlite`, jadi pairing tidak perlu diulang selama sesi masih valid.

## Mengubah aturan balasan

Edit objek `rules` di `index.js`:

```js
const rules = {
  halo: 'Halo juga!',
  tes: 'Bot aktif.',
  ping: 'Pong!'
};
```

Kunci adalah pesan yang dikenali (huruf besar/kecil diabaikan), nilai adalah balasannya. Pesan yang tidak ada dalam daftar tidak dibalas.

## Catatan keamanan

- Jangan commit `.env`, `session/`, atau file SQLite.
- Bot hanya memproses chat pribadi yang dikirim oleh nomor `OWNER_NUMBER` ke akun bot (`fromMe === false`).
- Jangan gunakan akun utama jika ingin memisahkan aktivitas bot dari percakapan pribadi.
