# Rapor Digital Lembaga

Aplikasi **Rapor Digital** berbasis web berarsitektur *white-label* multi-jenjang (**MI/SD** Kelas I–VI, **MTs/SMP** Kelas VII–IX, dan **MA/SMA/SMK** Kelas X–XII), dirancang untuk menyederhanakan alur pengelolaan nilai guru mata pelajaran, Capaian Kompetensi, rekap wali kelas, peringkat rapor, leger nilai, hingga cetak PDF ukuran **F4 & A4** yang bersih dan terstandar.

> **Versi Terbaru:** `v2.4.0` — lihat rincian lengkap pembaruan pada [Catatan Perubahan (CHANGELOG)](CHANGELOG.md).

## Fitur Utama

- **Arsitektur White-Label & Multi-Jenjang:** Mendukung jenjang **MI/SD (I–VI)**, **MTs/SMP (VII–IX)**, dan **MA/SMA/SMK (X–XII)** melalui wizard aktivasi awal (`/setup`), penyesuaian istilah lembaga (`Siswa`/`Santri`, `Kepala Sekolah`/`Mudir`), logo lembaga & kop cetak (disajikan via `/media/{path}` tanpa memerlukan symlink `storage:link`), serta penguncian `/setup` otomatis.
- **Penilaian Guru & Integrasi Excel RDM:** Input nilai Sumatif (TP/LM) dan PAS/SAS di web dengan fitur **Batal Kirim** mandiri sebelum penguncian, kustomisasi **Capaian Kompetensi**, serta **Ekspor/Impor Excel Multi-Sheet format RDM Kemenag** dan **Unggah/Export Template Excel RDM Asli**.
- **Wali Kelas, Peringkat & Cetak PDF (F4 / A4):** Pemantauan progres nilai, absensi, ekstrakurikuler, prestasi, halaman khusus **Peringkat Rapor** (`/rapor/peringkat`, per kelas & paralel satu tingkat), leger nilai PDF/Excel, arsip rapor lintas tahun pelajaran, dan cetak PDF Rapor/Sampul/Biodata/Lampiran ukuran **F4 maupun A4**.
- **RBAC Granular, Paginasi & Backup `.rdm`:** Kontrol akses berbasis *permission* (mendukung Mudir/Kepala Sekolah rangkap jabatan), paginasi tabel data (**20 / 50 / 100 entri**), dan cadangan/pemulihan data format `.rdm` dengan zona waktu WIB (`Asia/Jakarta`).

## Teknologi & Versi yang Digunakan

| Komponen | Teknologi | Versi / Syarat |
| :--- | :--- | :--- |
| Bahasa Pemrograman | PHP | **8.4** *(minimal `^8.3` di `composer.json`)* |
| Framework Backend | Laravel | **13** (`^13.17`) |
| UI Reaktif Full-Stack | Livewire | **4** (`^4.4`) + Alpine.js |
| Database | MariaDB | **11.x / 12.x** *(wajib ekstensi PHP `pdo_mysql` & `mysqli`)* |
| Styling & Komponen UI | Tailwind CSS + daisyUI | **Tailwind v4** (`^4.0`) + **daisyUI 5** (`^5.8`, tema `rdm`) |
| Asset Bundler | Vite + Laravel Vite Plugin | **Vite 8** (`^8.0`) + Plugin `^3.1` |
| Runtime Frontend | Node.js & NPM | **Node.js 22 LTS** |
| Dependency Manager PHP | Composer | **2.x** |
| Pengujian & Guardrails | Pest + Laravel Pint + Playwright | **Pest 4** (`^4.7`) + **Pint** (`^1.27`) + **Playwright** (`^1.65`) |
| Asistensi Agent | Laravel Boost | `^2.10` *(dev dependency)* |

> **Ekstensi PHP Wajib:** `pdo_mysql`, `mysqli`, `mbstring`, `openssl`, `pdo`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `curl`, `zip`.

## Arsitektur & Tata Kelola

- **Modular Monolith** berbasis fitur dan *use-case* di `app/Modules/<Modul>/`
- Prinsip **1 File = 1 Responsibility** dengan alur ketergantungan searah (`Route / Livewire -> FormRequest -> Action -> Model / Query -> MariaDB`)
- **Kontrol Akses Berbasis Permission Granular** melalui Laravel Policy/Gate
- **Tata Kelola UI Terpusat** lewat komponen `resources/views/components/ui/` dalam Bahasa Indonesia
- **Alur Git:** 1 Issue = 1 Branch (`feat/issue-<N>-<slug>`) dengan isolasi migrasi database dan *Squash and Merge* via Pull Request

## Instalasi & Menjalankan di Lokal (Laptop / PC Server)

Panduan lebih detail (termasuk pemecahan masalah Windows/Laragon dan checklist pindah ke PC server) tersedia di [Panduan Pengembangan Lokal](docs/how-to/local-development.md).

### 1. Prasyarat
Pastikan sudah terpasang:
- PHP **8.4** (dengan ekstensi `pdo_mysql` & `mysqli` aktif di `php.ini`)
- Composer **2.x**
- MariaDB **11.x / 12.x**
- Node.js **22** & NPM
- Git

### 2. Clone & Pasang Dependensi

```bash
git clone https://github.com/najmialazhar/rapor-digital-lembaga.git rapor-digital-lembaga
cd rapor-digital-lembaga

# Pasang dependensi PHP dan JavaScript
composer install
npm install
```

### 3. Siapkan Database MariaDB & File `.env`

Buat database baru di MariaDB bernama `rapor_digital_lembaga` (misalnya melalui phpMyAdmin atau CLI `mariadb`):

```sql
CREATE DATABASE rapor_digital_lembaga CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Ubah bagian konfigurasi aplikasi dan database di `.env`:

```env
APP_NAME="Rapor Digital Lembaga"
DB_CONNECTION=mariadb
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=rapor_digital_lembaga
DB_USERNAME=root
DB_PASSWORD=password_mariadb_anda
```

### 4. Generate Key, Migrasi Database, dan Build Aset

```bash
php artisan key:generate
php artisan migrate
npm run build
```

> **Catatan `storage:link`:** Logo lembaga, logo kop cetak, dan watermark sudah disajikan langsung oleh rute aplikasi `/media/{path}`, sehingga tetap tampil di shared hosting meskipun `php artisan storage:link` tidak tersedia. Anda tetap dapat menjalankan `php artisan storage:link` secara opsional bila server mendukung symlink.

### 5. Menjalankan Aplikasi & Aktivasi Awal (`/setup`)

- **Mode pengembangan (server Laravel + Vite watch sekaligus):**
  ```bash
  composer dev
  ```
- **Mode sederhana (pakai hasil `npm run build`):**
  ```bash
  php artisan serve
  ```
  Lalu buka `http://127.0.0.1:8000` di browser (atau gunakan Virtual Host Laragon/Nginx/Apache yang mengarah ke folder `public/`).
- **Aktivasi Pertama Kali (`/setup`):**
  Pada database kosong, kunjungan awal ke `/` otomatis diarahkan ke halaman **Aktivasi Awal Lembaga (`/setup`)** untuk mengisi identitas lembaga, memilih jenjang pendidikan (**MI/SD**, **MTs/SMP**, atau **MA/SMA/SMK**), mengunggah logo, dan membuat akun **Super Admin** utama (yang mendukung login via Email, NPSN, atau NSM). Rute `/setup` otomatis terkunci permanen setelah aktivasi selesai. Jangan jalankan `php artisan db:seed` di server produksi lembaga.
- **Jika dijalankan untuk jaringan lokal sekolah (PC Server / VPS):**
  Atur `APP_ENV=production` dan `APP_DEBUG=false` di `.env`, jalankan `php artisan optimize`, lalu arahkan web server (Nginx/Apache/Laragon) ke folder `public/`.

### 6. Verifikasi Kualitas & Pengujian

```bash
# Pint (--test), 6 Hukum Mekanis (guardrails.php), dan seluruh suite Pest
composer check

# Pengujian UI & E2E Playwright (opsional saat pengembangan)
npm run test:ui
npm run e2e
```

## Dokumentasi Proyek

- [Catatan Perubahan (Changelog)](CHANGELOG.md)
- [Aturan Arsitektur & Agent](AGENTS.md)
- [Peta Dokumentasi (Diataxis)](docs/README.md)
- [Konvensi Arsitektur](docs/reference/architecture-conventions.md)
- [Glosarium Domain Pendidikan](docs/reference/domain-glossary.md)
- [Alur Kerja 1 Issue = 1 Branch & PR](docs/how-to/workflow-issue-dan-pr.md)
- [Panduan Pengembangan Lokal & Server](docs/how-to/local-development.md)
- [Peta Jalan Proyek (Roadmap)](docs/ROADMAP.md)

## Privasi Data

Repositori ini dilarang memuat data asli siswa, guru, orang tua, NIK/NISN, nilai nyata lembaga/sekolah, maupun file `.env`. Seluruh seeder dan fixture pengujian wajib menggunakan data fiktif/Faker.
