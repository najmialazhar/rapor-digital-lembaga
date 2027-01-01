import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { OVERLAY_INIT_SCRIPT, TutorialDirector } from './tutorial-director.mjs';
import { writeTestPng } from '../e2e/lib/helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');
const pythonExe = 'C:\\laragon\\bin\\python\\python-3.13\\python.exe';
const ttsHelperPath = path.join(__dirname, 'tts_helper.py');
const studioHtmlPath = path.join(__dirname, 'install-studio.html');
const defaultOutputDir = 'C:\\laragon\\www\\DOKUMEN';

/**
 * Setiap segmen memiliki:
 * - text: naskah natural untuk TTS (ejaan ramah pelafalan bahasa Indonesia)
 * - caption: teks bersih untuk subtitle di layar video
 */
const SEGMENTS = [
    {
        id: 'inst_01_intro',
        text: 'Halo, selamat datang di panduan instalasi langkah demi langkah Rapor Digital Lembaga versi dua titik empat titik nol. Di video ini, kita akan mempraktikkan instalasi dari awal sampai halaman aktivasi siap pakai.',
        caption: 'Selamat datang di panduan instalasi Rapor Digital Lembaga v2.4.0 dari nol hingga halaman aktivasi siap pakai.',
    },
    {
        id: 'inst_02_prereq',
        text: 'Langkah pertama, pastikan perangkat Anda sudah memasang P H P delapan titik empat beserta ekstensi wajibnya, Komposer versi dua, Maria D B sebelas atau dua belas, Node J S dua puluh dua, serta Git.',
        caption: 'Langkah 1: Pastikan PHP 8.4 (ekstensi mysql, mbstring, zip, dll), Composer 2.x, MariaDB 11/12, Node.js 22, dan Git terpasang.',
    },
    {
        id: 'inst_03_clone',
        text: 'Langkah kedua, buka terminal lalu klon repositori Rapor Digital Lembaga dari GitHub menggunakan perintah git clone, kemudian masuk ke folder proyeknya.',
        caption: 'Langkah 2: Clone repositori dari GitHub: git clone https://github.com/najmialazhar/rapor-digital-lembaga.git rapor-digital-lembaga',
    },
    {
        id: 'inst_04_deps',
        text: 'Setelah masuk ke folder proyek, jalankan komposer instal untuk memasang paket backend Laravel, lalu lanjutkan dengan en pi em instal untuk dependensi tampilan.',
        caption: 'Jalankan `composer install` untuk paket PHP/Laravel dan `npm install` untuk dependensi Tailwind CSS v4 & daisyUI.',
    },
    {
        id: 'inst_05_db',
        text: 'Langkah ketiga, buat database baru di Maria D B, misalnya bernama rapor digital lembaga dengan karakter set u t f delapan m b empat.',
        caption: 'Langkah 3: Buat database MariaDB `rapor_digital_lembaga` dengan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci.',
    },
    {
        id: 'inst_06_env',
        text: 'Berikutnya, salin berkas titik env contoh menjadi titik env. Lalu sesuaikan nama aplikasi, koneksi database ke maria d b, nama database, username, serta kata sandi database Anda.',
        caption: 'Salin `.env.example` menjadi `.env`, lalu atur `APP_NAME`, `DB_CONNECTION=mariadb`, `DB_DATABASE`, `DB_USERNAME`, dan `DB_PASSWORD`.',
    },
    {
        id: 'inst_07_artisan',
        text: 'Langkah keempat, jalankan php artisan key generate untuk kunci enkripsi, php artisan migrate untuk membentuk seluruh tabel database, dan en pi em run build untuk mengompilasi aset.',
        caption: 'Langkah 4: Jalankan `php artisan key:generate`, `php artisan migrate`, dan `npm run build`.',
    },
    {
        id: 'inst_08_media_note',
        text: 'Sebagai catatan penting, logo lembaga dan kop cetak sudah otomatis dilayani lewat rute media, jadi tetap tampil aman di shared hosting meskipun symlink storage link belum aktif.',
        caption: 'Catatan: Logo & kop disajikan langsung lewat rute `/media/{path}` sehingga tetap tampil tanpa bergantung pada `storage:link`.',
    },
    {
        id: 'inst_09_serve',
        text: 'Langkah kelima, jalankan server lokal memakai komposer dev atau php artisan serve. Sekarang mari kita klik buka alamat lokal untuk mencoba langsung di browser.',
        caption: 'Langkah 5: Jalankan `composer dev` atau `php artisan serve`, lalu buka http://127.0.0.1:8000 di browser.',
    },
    {
        id: 'inst_10_setup_redirect',
        text: 'Perhatikan, karena database masih kosong, saat kita mengakses beranda, aplikasi otomatis mengarahkan ke halaman Aktivasi Awal Lembaga.',
        caption: 'Pada database kosong, kunjungan awal ke `/` otomatis diarahkan ke halaman Aktivasi Awal Lembaga (`/setup`).',
    },
    {
        id: 'inst_11_setup_school',
        text: 'Pertama, isi identitas lembaga. Rapor Digital Lembaga kini mendukung semua jenjang mulai dari M I atau S D, M T s atau S M P, hingga M A atau S M A. Di sini kita contohkan S M P Harapan Nusantara lengkap dengan N P S N dan alamat.',
        caption: 'Isi identitas lembaga & pilih jenjang (MI/SD, MTs/SMP, atau MA/SMA/SMK), lalu lengkapi NPSN/NSM dan alamat.',
    },
    {
        id: 'inst_12_setup_logo',
        text: 'Selanjutnya unggah logo resmi lembaga. Logo ini akan tampil otomatis pada halaman masuk, sidebar, ikon tab, dan kop dokumen rapor.',
        caption: 'Unggah logo lembaga (PNG/JPG/WEBP maks 2 MB) agar otomatis tampil di aplikasi web dan cetak PDF.',
    },
    {
        id: 'inst_13_setup_admin',
        text: 'Di bagian kedua, buat akun Super Admin utama. Masukkan nama lengkap, email masuk, dan kata sandi. Kita juga bisa menekan ikon lampu di samping kolom sandi untuk memastikan ketikan sudah tepat.',
        caption: 'Buat akun Super Admin utama (nama, email, dan kata sandi). Klik ikon lampu untuk memeriksa sandi sebelum menyimpan.',
    },
    {
        id: 'inst_14_setup_submit',
        text: 'Jika semua sudah sesuai, klik tombol Simpan dan Aktifkan. Dalam sekejap lembaga aktif dan kita langsung masuk ke Dashboard Admin.',
        caption: 'Klik `Simpan & Aktifkan` — aplikasi langsung aktif dan mengarahkan Anda ke Dashboard Admin (`/beranda`).',
    },
    {
        id: 'inst_15_dashboard_verify',
        text: 'Terlihat logo lembaga tampil rapi melalui rute media dan versi aplikasi tercatat dua titik empat titik nol. Jika rute setup diakses lagi, sistem otomatis memblokirnya demi keamanan.',
        caption: 'Logo lembaga tampil via `/media/app-logos/...` dan rute `/setup` otomatis terkunci permanen setelah aktivasi selesai.',
    },
    {
        id: 'inst_16_verify_check',
        text: 'Langkah terakhir untuk pengembang atau sebelum pindah ke server, jalankan komposer cek untuk memastikan formatting Pint, enam hukum guardrails, dan seluruh pengujian Pest lulus hijau.',
        caption: 'Langkah 6: Jalankan `composer check` untuk memastikan Pint, 6 Hukum Guardrails, dan seluruh suite Pest lulus.',
    },
    {
        id: 'inst_17_prod_outro',
        text: 'Jika dipasang di P C server sekolah atau V P S, pastikan mode produksi aktif, debug dimatikan, jalankan artisan optimize, dan arahkan web server ke folder publik tanpa menjalankan db seed. Selamat menggunakan Rapor Digital Lembaga!',
        caption: 'Checklist Server Produksi: `APP_ENV=production`, `APP_DEBUG=false`, `php artisan optimize`, Document Root `public/`, tanpa `db:seed`.',
    },
];

function parseArgs(argv) {
    const opts = {
        appPort: 8020,
        studioPort: 8021,
        db: 'rapor_digital_install_tutorial',
        browser: 'auto',
        voice: 'id-ID-GadisNeural',
        rate: '+4%',
        outputDir: defaultOutputDir,
    };
    for (const arg of argv) {
        if (arg.startsWith('--app-port=')) opts.appPort = Number(arg.slice(11)) || 8020;
        else if (arg.startsWith('--studio-port=')) opts.studioPort = Number(arg.slice(14)) || 8021;
        else if (arg.startsWith('--db=')) opts.db = arg.slice(5).trim();
        else if (arg.startsWith('--browser=')) opts.browser = arg.slice(10).trim();
        else if (arg.startsWith('--voice=')) opts.voice = arg.slice(8).trim();
        else if (arg.startsWith('--rate=')) opts.rate = arg.slice(7).trim();
        else if (arg.startsWith('--output=')) opts.outputDir = arg.slice(9).trim();
    }
    return opts;
}

function readEnvFile() {
    const envPath = path.join(repoRoot, '.env');
    const env = {};
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || !line.includes('=')) continue;
        const eqIdx = line.indexOf('=');
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        env[key] = val;
    }
    return env;
}

function ensureDatabaseExists({ host, port, username, password, database }) {
    const phpCode = `
        $dsn = sprintf('mysql:host=%s;port=%s;charset=utf8mb4', getenv('RDM_DB_HOST'), getenv('RDM_DB_PORT'));
        $pdo = new PDO($dsn, getenv('RDM_DB_USER'), getenv('RDM_DB_PASS'), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec('CREATE DATABASE IF NOT EXISTS \`' . getenv('RDM_DB_NAME') . '\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    `;
    execFileSync('php', ['-r', phpCode], {
        cwd: repoRoot,
        env: {
            ...process.env,
            RDM_DB_HOST: host,
            RDM_DB_PORT: String(port),
            RDM_DB_USER: username,
            RDM_DB_PASS: password,
            RDM_DB_NAME: database,
        },
        stdio: 'inherit',
    });
}

function waitForHttpReady(url, timeoutMs = 15000) {
    const started = Date.now();
    return new Promise((resolve, reject) => {
        const probe = () => {
            const req = http.get(url, (res) => {
                res.resume();
                resolve();
            });
            req.on('error', () => {
                if (Date.now() - started > timeoutMs) {
                    reject(new Error(`Server tidak merespons di ${url}`));
                    return;
                }
                setTimeout(probe, 250);
            });
        };
        probe();
    });
}

async function launchBrowser(browserPref) {
    const opts = { headless: true, slowMo: 25 };
    const attempts =
        browserPref === 'auto'
            ? [{ ...opts, channel: 'chrome' }, { ...opts, channel: 'msedge' }, opts]
            : [{ ...opts, channel: browserPref }];
    let lastErr;
    for (const o of attempts) {
        try {
            return await chromium.launch(o);
        } catch (err) {
            lastErr = err;
        }
    }
    throw new Error(`Gagal membuka browser: ${lastErr?.message}`);
}

function startStudioServer(port) {
    const html = fs.readFileSync(studioHtmlPath, 'utf8');
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    });
    return new Promise((resolve) => {
        server.listen(port, '127.0.0.1', () => resolve(server));
    });
}

function snapshotFiles(dirs) {
    const files = new Set();
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) continue;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.isFile()) files.add(path.join(dir, entry.name));
        }
    }
    return files;
}

function cleanupNewFiles(dirs, initialSnapshot) {
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) continue;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (!entry.isFile()) continue;
            const fullPath = path.join(dir, entry.name);
            if (!initialSnapshot.has(fullPath)) fs.rmSync(fullPath, { force: true });
        }
    }
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const dotenv = readEnvFile();
    const appBaseUrl = `http://127.0.0.1:${opts.appPort}`;
    const studioBaseUrl = `http://127.0.0.1:${opts.studioPort}`;
    const trackedDirs = [
        path.join(repoRoot, 'storage/app/public/app-logos'),
        path.join(repoRoot, 'storage/app/public/print-logos'),
    ];
    const initialStorageSnapshot = snapshotFiles(trackedDirs);
    const tmpDir = path.join(repoRoot, 'storage/app/tutorial-install-tmp');
    const audioDir = path.join(repoRoot, 'storage/app/tutorial-cache/audio-install');
    const videoRawDir = path.join(tmpDir, 'video');
    fs.mkdirSync(audioDir, { recursive: true });
    fs.mkdirSync(videoRawDir, { recursive: true });
    fs.mkdirSync(opts.outputDir, { recursive: true });

    const manifestInPath = path.join(tmpDir, 'segments.json');
    const manifestOutPath = path.join(tmpDir, 'audio-map.json');
    fs.writeFileSync(
        manifestInPath,
        JSON.stringify(SEGMENTS.map(({ id, text }) => ({ id, text })), null, 2),
        'utf8',
    );

    console.log(`\n[1/4] Mensintesis audio narasi Indonesia (${opts.voice}, rate ${opts.rate})...`);
    execFileSync(
        pythonExe,
        [ttsHelperPath, 'synth', manifestInPath, audioDir, manifestOutPath, opts.voice, opts.rate],
        { cwd: repoRoot, stdio: 'inherit' },
    );

    // Ganti teks subtitle menjadi caption bersih agar tampilan layar akurat dengan sintaks kode
    const audioMap = JSON.parse(fs.readFileSync(manifestOutPath, 'utf8'));
    for (const seg of SEGMENTS) {
        if (audioMap[seg.id] && seg.caption) {
            audioMap[seg.id].text = seg.caption;
        }
    }

    const serverEnv = {
        ...process.env,
        APP_URL: appBaseUrl,
        DB_CONNECTION: dotenv.DB_CONNECTION || 'mariadb',
        DB_HOST: dotenv.DB_HOST || '127.0.0.1',
        DB_PORT: dotenv.DB_PORT || '3306',
        DB_DATABASE: opts.db,
        DB_USERNAME: dotenv.DB_USERNAME || 'root',
        DB_PASSWORD: dotenv.DB_PASSWORD || '',
        MAIL_MAILER: 'log',
        CACHE_STORE: 'database',
        SESSION_DRIVER: 'database',
    };

    ensureDatabaseExists({
        host: serverEnv.DB_HOST,
        port: serverEnv.DB_PORT,
        username: serverEnv.DB_USERNAME,
        password: serverEnv.DB_PASSWORD,
        database: opts.db,
    });

    console.log(`\n[2/4] Menyiapkan database instalasi bersih "${opts.db}" (migrate:fresh)...`);
    execFileSync('php', ['artisan', 'config:clear'], { cwd: repoRoot, env: serverEnv, stdio: 'inherit' });
    execFileSync('php', ['artisan', 'view:clear'], { cwd: repoRoot, env: serverEnv, stdio: 'inherit' });
    execFileSync('php', ['artisan', 'migrate:fresh', '--force'], { cwd: repoRoot, env: serverEnv, stdio: 'inherit' });

    const studioServer = await startStudioServer(opts.studioPort);
    const serveProc = spawn('php', ['artisan', 'serve', '--host=127.0.0.1', `--port=${opts.appPort}`, '--no-reload'], {
        cwd: repoRoot,
        env: serverEnv,
        stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stopServers = () => {
        studioServer.close();
        if (!serveProc.killed && serveProc.pid) {
            if (process.platform === 'win32') {
                try {
                    execFileSync('taskkill', ['/F', '/T', '/PID', String(serveProc.pid)], { stdio: 'ignore' });
                } catch {}
            } else {
                serveProc.kill('SIGTERM');
            }
        }
    };

    let browser;
    let context;
    let activePage;
    const logoFile = writeTestPng(path.join(tmpDir, 'logo-lembaga.png'), [21, 128, 61]);

    try {
        await waitForHttpReady(appBaseUrl);
        console.log('\n[3/4] Merekam Video Panduan Instalasi Interaktif...');
        browser = await launchBrowser(opts.browser);
        context = await browser.newContext({
            viewport: { width: 1280, height: 720 },
            recordVideo: { dir: videoRawDir, size: { width: 1280, height: 720 } },
        });
        await context.addInitScript(OVERLAY_INIT_SCRIPT);
        const page = await context.newPage();
        activePage = page;
        const recordStartMs = Date.now();
        const dir = new TutorialDirector({ page, baseUrl: appBaseUrl, audioMap, recordStartMs });

        const studioCall = async (fnStr, ...args) => {
            await page.evaluate(({ body, a }) => {
                // eslint-disable-next-line no-new-func
                const fn = new Function('s', ...a.map((_, i) => `arg${i}`), `return (async () => {\n${body}\n})();`);
                return fn(window.__installStudio, ...a);
            }, { body: fnStr, a: args });
        };

        // ============================================================
        // BAGIAN 1: STUDIO INSTALASI (LANGKAH 1–5)
        // ============================================================
        dir.setChapter('Instalasi Rapor Digital Lembaga');
        await page.goto(studioBaseUrl, { waitUntil: 'networkidle' });
        await dir.reapplyOverlay();

        await dir.narrate('inst_01_intro', async () => {
            await page.waitForTimeout(900);
        }, page.locator('.brand'));

        dir.setChapter('Langkah 1 — Cek Prasyarat');
        await dir.narrate('inst_02_prereq', async (dur) => {
            const cmdWait = Math.max(150, Math.floor(dur / 8));
            await studioCall(`await s.typeCommand('term-1', '$ ', 'php -v && php -m | grep -i mysql', 22);`);
            await studioCall(`s.appendLine('term-1', '<span class="t-ok">PHP 8.4.x (cli) — pdo_mysql, mysqli, mbstring, zip OK</span>');`);
            await studioCall(`s.checkPrereq('req-php', '8.4 OK');`);
            await page.waitForTimeout(cmdWait);

            await studioCall(`await s.typeCommand('term-1', '$ ', 'composer -V && mariadb --version', 22);`);
            await studioCall(`s.appendLine('term-1', '<span class="t-ok">Composer 2.8.x | MariaDB 11.4-MariaDB OK</span>');`);
            await studioCall(`s.checkPrereq('req-composer', '2.x OK'); s.checkPrereq('req-mariadb', '11/12 OK');`);
            await page.waitForTimeout(cmdWait);

            await studioCall(`await s.typeCommand('term-1', '$ ', 'node -v && npm -v && git --version', 22);`);
            await studioCall(`s.appendLine('term-1', '<span class="t-ok">Node v22.14.0 | npm 10.9.x | git 2.47 OK</span>');`);
            await studioCall(`s.checkPrereq('req-node', 'v22 OK'); s.checkPrereq('req-git', '2.x OK');`);
        }, page.locator('.prereq-grid'));

        dir.setChapter('Langkah 2 — Clone & Dependensi');
        await dir.narrate('inst_03_clone', async (dur) => {
            await dir.clickVisual(page.locator('#nav-step-2'));
            await studioCall(`s.setStep(2, 1);`);
            await page.waitForTimeout(200);
            const delay = Math.max(14, Math.min(26, Math.floor((dur * 0.45) / 85)));
            await studioCall(`await s.typeCommand('term-2', '$ ', 'git clone https://github.com/najmialazhar/rapor-digital-lembaga.git rapor-digital-lembaga', arg0);`, delay);
            await studioCall(`s.appendLine('term-2', '<span class="t-info">Cloning into \\'rapor-digital-lembaga\\'...</span>');`);
            await studioCall(`s.appendLine('term-2', '<span class="t-ok">Receiving objects: 100%, done.</span>');`);
            await studioCall(`await s.typeCommand('term-2', '$ ', 'cd rapor-digital-lembaga', 24);`);
        }, page.locator('#nav-step-2'));

        await dir.narrate('inst_04_deps', async (dur) => {
            await dir.clickVisual(page.locator('#btn-copy-2'));
            await studioCall(`document.getElementById('btn-copy-2').classList.add('copied'); document.getElementById('btn-copy-2').textContent = 'Tersalin!';`);
            await studioCall(`await s.typeCommand('term-2', 'rapor-digital-lembaga $ ', 'composer install', 24);`);
            await studioCall(`s.appendLine('term-2', '<span class="t-info">Installing dependencies from lock file (Laravel 13, Livewire 4)...</span>');`);
            await studioCall(`s.appendLine('term-2', '<span class="t-ok">Generating optimized autoload files — OK</span>');`);
            await page.waitForTimeout(Math.max(250, Math.floor(dur * 0.18)));
            await studioCall(`await s.typeCommand('term-2', 'rapor-digital-lembaga $ ', 'npm install', 24);`);
            await studioCall(`s.appendLine('term-2', '<span class="t-info">added packages (Tailwind CSS v4, daisyUI 5, Vite 8)</span>');`);
            await studioCall(`s.appendLine('term-2', '<span class="t-ok">found 0 vulnerabilities</span>');`);
        }, page.locator('#btn-copy-2'));

        dir.setChapter('Langkah 3 — Database MariaDB & .env');
        await dir.narrate('inst_05_db', async () => {
            await dir.clickVisual(page.locator('#nav-step-3'));
            await studioCall(`s.setStep(3, 2);`);
            await studioCall(`await s.typeCommand('term-sql', 'MariaDB [(none)]> ', 'CREATE DATABASE rapor_digital_lembaga CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;', 18);`);
            await studioCall(`s.appendLine('term-sql', '<span class="t-ok">Query OK, 1 row affected (0.004 sec)</span>');`);
        }, page.locator('#nav-step-3'));

        await dir.narrate('inst_06_env', async (dur) => {
            await dir.clickVisual(page.locator('#btn-copy-env'));
            await studioCall(`document.getElementById('btn-copy-env').classList.add('copied'); document.getElementById('btn-copy-env').textContent = '.env dibuat';`);
            const stepWait = Math.max(250, Math.floor((dur - 900) / 6));
            await studioCall(`s.highlightEnv('env-app-name', 'val-app-name', '"Rapor Digital Lembaga"');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-conn', 'val-db-conn', 'mariadb');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-host', 'val-db-host', '127.0.0.1');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-port', 'val-db-port', '3306');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-name', 'val-db-name', 'rapor_digital_lembaga');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-user', 'val-db-user', 'root');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.highlightEnv('env-db-pass', 'val-db-pass', 'password_mariadb_anda');`);
        }, page.locator('#env-editor'));

        dir.setChapter('Langkah 4 — Key, Migrasi & Build Aset');
        await dir.narrate('inst_07_artisan', async (dur) => {
            await dir.clickVisual(page.locator('#nav-step-4'));
            await studioCall(`s.setStep(4, 3);`);
            const pause = Math.max(200, Math.floor(dur * 0.14));
            await studioCall(`await s.typeCommand('term-4', 'rapor-digital-lembaga $ ', 'php artisan key:generate', 24);`);
            await studioCall(`s.appendLine('term-4', '<span class="t-ok">INFO  Application key set successfully.</span>');`);
            await page.waitForTimeout(pause);

            await studioCall(`await s.typeCommand('term-4', 'rapor-digital-lembaga $ ', 'php artisan migrate', 24);`);
            await studioCall(`s.appendLine('term-4', '<span class="t-info">INFO  Running migrations (users, school_profiles, academic_periods, students, grades, rdm_templates)...</span>');`);
            await studioCall(`s.appendLine('term-4', '<span class="t-ok">DONE  Semua tabel MariaDB siap digunakan.</span>');`);
            await page.waitForTimeout(pause);

            await studioCall(`await s.typeCommand('term-4', 'rapor-digital-lembaga $ ', 'npm run build', 24);`);
            await studioCall(`s.appendLine('term-4', '<span class="t-ok">vite v8.0.0 building for production... public/build/manifest.json built in 1.38s.</span>');`);
        }, page.locator('#nav-step-4'));

        await dir.narrate('inst_08_media_note', async () => {
            await dir.focusTarget(page.locator('#note-storage-link'));
        }, page.locator('#note-storage-link'));

        dir.setChapter('Langkah 5 — Jalankan Server & /setup');
        await dir.narrate('inst_09_serve', async (dur) => {
            await dir.clickVisual(page.locator('#nav-step-5'));
            await studioCall(`s.setStep(5, 4);`);
            await studioCall(`await s.typeCommand('term-5', 'rapor-digital-lembaga $ ', 'php artisan serve', 24);`);
            await studioCall(`s.appendLine('term-5', '<span class="t-ok">INFO  Server running on [http://127.0.0.1:8000].</span>');`);
            await page.waitForTimeout(Math.max(300, dur - 2400));
            await dir.focusTarget(page.locator('#btn-launch-app'));
            await page.evaluate(() => {
                const b = document.getElementById('btn-launch-app');
                if (b) {
                    const r = b.getBoundingClientRect();
                    window.__rdmDirector?.pulseClick(r.left + r.width / 2, r.top + r.height / 2);
                }
            });
            await page.waitForTimeout(220);
        }, page.locator('#nav-step-5'));

        // ============================================================
        // BAGIAN 2: DEMO INTERAKTIF LANGSUNG PADA APLIKASI LARAVEL (/ -> /setup -> /beranda)
        // ============================================================
        dir.setChapter('Live Demo — Aktivasi Awal Lembaga (/setup)');
        await dir.narrate('inst_10_setup_redirect', async () => {
            await dir.goto('/');
            await page.waitForURL('**/setup');
            await dir.reapplyOverlay();
            await dir.focusTarget(page.locator('form[action*="/setup"]').first());
        });

        await dir.narrate('inst_11_setup_school', async (dur) => {
            await dir.typeVisual(page.locator('input[name="name"]'), 'SMP Harapan Nusantara', dur * 0.25);
            await dir.selectVisual(page.locator('select[name="school_type"]'), 'mts');
            await dir.typeVisual(page.locator('input[name="app_name"]'), 'Rapor Digital', dur * 0.15);
            await dir.typeVisual(page.locator('input[name="npsn"]'), '20200001', dur * 0.12);
            await dir.typeVisual(page.locator('input[name="address"]'), 'Jl. Pendidikan Harapan No. 10, Kota Simulasi', dur * 0.2);
        }, page.locator('input[name="name"]'));

        await dir.narrate('inst_12_setup_logo', async () => {
            await dir.focusTarget(page.locator('input[name="app_logo_file"]'));
            await page.locator('input[name="app_logo_file"]').setInputFiles(logoFile);
        }, page.locator('input[name="app_logo_file"]'));

        await dir.narrate('inst_13_setup_admin', async (dur) => {
            await dir.typeVisual(page.locator('input[name="admin_name"]'), 'Operator Lembaga', dur * 0.22);
            await dir.typeVisual(page.locator('input[name="admin_email"]'), 'admin@harapan.sch.id', dur * 0.22);
            await dir.typeVisual(page.locator('input[name="admin_password"]'), 'Harapan#2026', dur * 0.18);
            const toggleBtn = page.locator('button[data-toggle-password="input-admin_password"]');
            if (await toggleBtn.count()) {
                await dir.clickVisual(toggleBtn);
            }
            await page.locator('input[name="admin_password_confirmation"]').fill('Harapan#2026');
        }, page.locator('input[name="admin_name"]'));

        await dir.narrate('inst_14_setup_submit', async () => {
            await dir.clickAndWaitNav(page.locator('button[type="submit"]:has-text("Simpan")'));
            await page.waitForURL('**/beranda');
            await dir.reapplyOverlay();
        }, page.locator('button[type="submit"]:has-text("Simpan")'));

        await dir.narrate('inst_15_dashboard_verify', async () => {
            await dir.focusTarget(page.locator('aside img').first());
            await page.waitForTimeout(900);
            const versionBadge = page.locator('a[href*="/catatan-rilis"]').first();
            if (await versionBadge.count()) {
                await dir.focusTarget(versionBadge);
                await page.waitForTimeout(700);
            }
            // Tunjukkan bahwa /setup otomatis terkunci & dialihkan kembali ke /beranda
            await dir.goto('/setup');
            await page.waitForURL('**/beranda');
            await dir.reapplyOverlay();
        });

        // ============================================================
        // BAGIAN 3: KEMBALI KE STUDIO (LANGKAH 6 — VERIFIKASI & PRODUKSI)
        // ============================================================
        dir.setChapter('Langkah 6 — Verifikasi & Produksi');
        await page.goto(studioBaseUrl, { waitUntil: 'networkidle' });
        await studioCall(`s.setStep(6, 5);`);
        await dir.reapplyOverlay();

        await dir.narrate('inst_16_verify_check', async (dur) => {
            const stepWait = Math.max(250, Math.floor(dur * 0.18));
            await studioCall(`await s.typeCommand('term-6', 'rapor-digital-lembaga $ ', 'composer check', 26);`);
            await studioCall(`s.appendLine('term-6', '<span class="t-ok">✓ {"tool":"pint","result":"passed"}</span>');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.appendLine('term-6', '<span class="t-ok">✓ [GUARDRAILS LOLOS] Seluruh 6 Hukum Mekanis terpenuhi.</span>');`);
            await page.waitForTimeout(stepWait);
            await studioCall(`s.appendLine('term-6', '<span class="t-ok">✓ {"tool":"pest","result":"passed","tests":272,"assertions":2484}</span>');`);
        }, page.locator('#term-6'));

        await dir.narrate('inst_17_prod_outro', async (dur) => {
            const stepWait = Math.max(250, Math.floor((dur - 1200) / 4));
            await studioCall(`s.markProd('prod-env');`);
            await dir.focusTarget(page.locator('#prod-env'));
            await page.waitForTimeout(stepWait);

            await studioCall(`s.markProd('prod-opt');`);
            await dir.focusTarget(page.locator('#prod-opt'));
            await page.waitForTimeout(stepWait);

            await studioCall(`s.markProd('prod-docroot');`);
            await dir.focusTarget(page.locator('#prod-docroot'));
            await page.waitForTimeout(stepWait);

            await studioCall(`s.markProd('prod-seed'); s.markAllDone();`);
            await dir.focusTarget(page.locator('#prod-seed'));
            await page.waitForTimeout(600);
            await dir.clearSpotlight();
        });

        const rawVideoPath = await page.video().path();
        await context.close();
        context = null;

        const timelinePath = path.join(tmpDir, 'timeline-install.json');
        fs.writeFileSync(timelinePath, JSON.stringify(dir.timeline, null, 2), 'utf8');

        const outMp4 = path.join(opts.outputDir, 'tutorial-instalasi-rapor-digital-lembaga-v2.4.0.mp4');
        console.log('\n[4/4] Menggabungkan video dan narasi audio tersinkron (ffmpeg)...');
        execFileSync(pythonExe, [ttsHelperPath, 'mux', rawVideoPath, timelinePath, outMp4], {
            cwd: repoRoot,
            stdio: 'inherit',
        });

        console.log(`\n\x1b[32m============================================================\x1b[0m`);
        console.log(`\x1b[32m VIDEO TUTORIAL INSTALASI BERHASIL DIBUAT!\x1b[0m`);
        console.log(`  File Output : ${outMp4}`);
        console.log(`\x1b[32m============================================================\x1b[0m\n`);
    } catch (err) {
        console.error(`\n[VIDEO INSTALASI GAGAL] ${err?.stack || err?.message || err}`);
        if (activePage) {
            try {
                await activePage.screenshot({ path: path.join(tmpDir, 'install-failure.png'), fullPage: true });
                console.error(`Screenshot tersimpan di: ${path.join(tmpDir, 'install-failure.png')}`);
            } catch {}
        }
        process.exitCode = 1;
    } finally {
        if (context) {
            await context.close().catch(() => {});
        }
        if (browser) {
            await browser.close().catch(() => {});
        }
        stopServers();
        cleanupNewFiles(trackedDirs, initialStorageSnapshot);
        if (process.exitCode !== 1) {
            try {
                fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
            } catch {}
        }
    }
}

main();
