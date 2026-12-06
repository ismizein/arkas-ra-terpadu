# ARKAS RA Terpadu

Buatkan aplikasi web "ARKAS RA" untuk perencanaan, penganggaran, dan pelaporan keuangan sekolah Raudhatul Athfal (RA), termasuk pengelolaan dana BOSP/BOP. Aplikasi harus berbasis web (responsif untuk HP & laptop), multi-user dengan login, dan bisa diakses orang lain lewat link online.

## 1. PERAN PENGGUNA (login berbasis role)
- Operator Sekolah: input & kelola semua data (akses penuh).
- Kepala RA: melihat, memeriksa, dan menyetujui/menolak RKAS & laporan.
- Bendahara: input realisasi, transaksi kas, bukti belanja.
- Pengawas/Verifikator (mis. pihak EMIS/Kemenag): akses baca-saja (read-only) ke ringkasan, RKAS, dan laporan; bisa memberi catatan/komentar.
- Setiap aksi penting dicatat di log aktivitas (siapa, kapan, apa yang diubah).

## 2. MODUL UTAMA
a. Profil Sekolah: nama RA, NPSN, alamat, kepala sekolah, bendahara, jumlah peserta didik, tahun anggaran.
b. Penerimaan Dana: sumber dana (BOSP/BOP, dana lain), tahap/termin, tanggal, jumlah, bukti.
c. Perencanaan (RKAS): 
   - Pilih tahun anggaran, input kegiatan berdasarkan standar/komponen penggunaan dana.
   - Rincian per kegiatan: uraian, volume, satuan, harga satuan, total (otomatis).
   - Total rencana tidak boleh melebihi total dana yang diterima (beri peringatan).
   - Status: Draft → Diajukan → Disetujui/Ditolak (alur persetujuan Kepala RA).
d. Penatausahaan/Realisasi: 
   - Input transaksi belanja per kegiatan RKAS, tanggal, nominal, penerima, pajak (PPh/PPN) bila ada, unggah bukti (foto/PDF nota).
   - Buku Kas Umum (BKU) otomatis, Buku Pembantu Kas/Bank/Pajak.
   - Saldo kas & bank real-time.
e. Pelaporan: 
   - Laporan realisasi vs rencana (per kegiatan & per bulan/tahap).
   - Laporan pertanggungjawaban penggunaan dana.
   - Rekap per komponen penggunaan dana.
   - Ekspor ke PDF dan Excel dengan kop sekolah, tanda tangan Kepala RA & Bendahara.
f. Dashboard: total dana, terserap (%), sisa, grafik realisasi bulanan, kegiatan paling besar, notifikasi tenggat laporan.
g. Arsip Dokumen: unggah & kelola SK, kuitansi, nota, laporan, dengan pencarian dan filter.

## 3. FITUR AKSES EKSTERNAL (MIS. EMIS)
- Akun khusus read-only untuk pihak eksternal dengan masa berlaku yang bisa diatur.
- Halaman "Ringkasan Publik/Verifikator" berisi profil sekolah, RKAS, realisasi, dan laporan tanpa fitur edit.
- Opsi bagikan laporan lewat tautan khusus yang bisa dicabut kapan saja.
- Ekspor data (Excel/CSV) dengan format kolom yang mudah diimpor ke sistem lain.

## 4. TEKNIS
- Frontend: React + Tailwind CSS, tampilan bersih, profesional, ramah pemula (bahasa Indonesia sepenuhnya).
- Backend & database: Supabase (PostgreSQL + Auth + Storage) agar data tersimpan online dan bisa diakses banyak orang; terapkan Row Level Security sesuai role.
- Deployment: siap di-deploy ke Vercel/Netlify; jelaskan langkah deploy dan setup Supabase secara bertahap.
- Validasi input ketat (angka, tanggal, wajib isi), konfirmasi sebelum hapus, backup/ekspor data.
- Keamanan: password ter-hash, sesi login aman, data antar sekolah terpisah (siap multi-sekolah jika dikembangkan).

## 5. TAMPILAN
- Sidebar navigasi: Dashboard, Penerimaan, RKAS, Realisasi, BKU, Laporan, Arsip, Pengaturan.
- Warna hijau-teal yang tenang (nuansa madrasah), font mudah dibaca, tabel dengan pencarian, filter, dan pagination.
- Mobile-friendly karena operator sering input lewat HP.

## 6. CARA KERJA
Bangun bertahap: (1) struktur database & login role, (2) profil + penerimaan dana, (3) RKAS + alur persetujuan, (4) realisasi + BKU, (5) laporan + ekspor, (6) akses eksternal & dashboard. Setelah tiap tahap, jelaskan singkat apa yang sudah jadi dan minta konfirmasi sebelum lanjut. Sertakan data contoh agar bisa langsung dicoba.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/353e376f-1b06-46c2-aba0-414e6da2af3e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
