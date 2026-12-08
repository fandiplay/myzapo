# myzapo

Bot WhatsApp paling minimal menggunakan zapo-js.

## Fungsi
- Terima pesan WhatsApp.
- Jika teks pesan adalah `ping`, balas `pong`.
- Tidak ada OWNER_NUMBER atau filter nomor pengirim.
- Tidak ada daftar command lain, AI, dashboard, atau fitur tambahan.

## Instalasi Termux
```bash
pkg update
pkg install nodejs-lts
git clone https://github.com/fandiplay/myzapo.git
cd myzapo
npm install
cp .env.example .env
```

Edit `.env`:
```env
BOT_PHONE_NUMBER=628xxxxxxxxxx
SESSION_ID=ping-bot
```
Isi BOT_PHONE_NUMBER dengan nomor WhatsApp yang akan ditautkan, format internasional tanpa tanda +.

## Menjalankan
```bash
npm start
```

Pada proses pairing pertama, Zapo akan meminta pairing code. Di WhatsApp pada nomor yang akan ditautkan:
1. Buka **Perangkat tertaut**.
2. Pilih **Tautkan perangkat**.
3. Pilih **Tautkan dengan nomor telepon**.
4. Masukkan pairing code dari Termux.

Setelah berhasil, kredensial disimpan di `.auth/state.sqlite`. Jalankan `npm start` lagi untuk memakai sesi tersimpan.

## Tes
Kirim pesan `ping` ke akun WhatsApp bot. Bot membalas:
```text
pong
```

Kode event dan pengiriman balasan mengikuti Quickstart resmi Zapo: event `message`, teks dari `event.message`, dan balasan ke `event.key.remoteJid`.

Dokumentasi: https://zapo.to/en/quickstart
