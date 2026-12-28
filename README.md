# WhatsApp AI Companion

Bot WhatsApp lokal yang transparan sebagai AI. Bot hanya membalas satu chat yang
ditentukan dan selalu menambahkan awalan `[AI pendamping]`.

> Integrasi WhatsApp Web tidak resmi dan dapat melanggar ketentuan WhatsApp.
> Gunakan akun khusus dan jangan menggunakannya untuk menyamar sebagai manusia.

## Persiapan

1. Instal Node.js 20 atau lebih baru.
2. Instal Ollama dan jalankan model:

   ```powershell
   ollama pull qwen2.5:3b
   ollama serve
   ```

3. Instal dependensi:

   ```powershell
   npm.cmd install
   ```

4. Salin `.env.example` menjadi `.env`.
5. Isi `PARTNER_CHAT_ID`:
   - Chat pribadi: `6281234567890@c.us`
   - Group: `120363123456789012@g.us`
   - Banyak chat: pisahkan dengan koma, misalnya
     `6281234567890@c.us,120363123456789012@g.us`
6. Isi `AI_NAME=Kokoh AI` jika ingin memakai nama tersebut.

Untuk menemukan chat ID, jalankan bot dengan `PARTNER_CHAT_ID` kosong. Bot akan
menampilkan daftar chat pribadi dan group beserta ID-nya.

## Menjalankan

```powershell
npm.cmd start
```

Pindai QR dengan WhatsApp Web pada akun khusus. Setelah siap, bot hanya membalas
chat yang tercantum dalam `PARTNER_CHAT_ID`.

## Batasan

- Bot menyimpan riwayat percakapan hanya di memori dan akan hilang saat restart.
- Bot tidak mengirim pesan untuk chat lain.
- Awalan berubah sesuai konteks: chat pribadi atau group, tetapi selalu menyebut
  nama AI.
- Untuk group, bot membalas semua pesan masuk yang dikirim anggota group.
- Bot tidak menyimpan pesan ke disk.
- Jangan gunakan bot untuk meniru identitas atau menipu pasangan.

## Deploy Render Free

Render Free dapat menjalankan bot, tetapi memiliki batasan penting:

- Bot dapat tidur saat tidak aktif dan memerlukan waktu untuk bangun.
- Sesi WhatsApp disimpan di disk sementara; sesi dapat hilang saat restart.
- Render Free tidak memiliki disk permanen dan tidak menjamin bot aktif 24 jam.
- Gunakan AI API kompatibel OpenAI karena Ollama lokal tidak tersedia di Render.

1. Push proyek ini ke GitHub.
2. Buat Blueprint baru di Render dan pilih `render.yaml`.
3. Isi `PARTNER_CHAT_ID`, `AI_API_URL`, `AI_API_KEY`, dan `AI_MODEL`.
4. Jalankan service dan buka log untuk memindai QR WhatsApp.
5. Jika service restart, pindai QR lagi jika sesi WhatsApp hilang.
