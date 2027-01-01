# EasingQuest — Spesifikasi Arsitektur & Sistem Referensi

Dokumen ini menjadi sumber kebenaran tunggal untuk token visual anime watercolor, tata letak responsif (HP / Tablet / Desktop), kamera sinematik per phase, sistem baterai dual-key, dan mesin audio 5-kanal pada **EasingQuest**.

---

## 1. Sistem Token Visual Terpusat ("Anime Watercolor")

Sumber kode: `src/theme/watercolorTokens.ts` dan `src/index.css`.

Token yang sama mengendalikan **scene 3D (`OfficeCanvas`, `textures.ts`, `characterBuilder.ts`)** dan **UI overlay (`.vn-paper`, `.vn-paper-dusk`, bottom sheet, dok kontrol)**:

| Token | Fungsi di 3D Scene | Fungsi di UI Overlay |
| --- | --- | --- |
| `PAPER_GRAIN_DATA_URL` | Overlay serat kertas cold-press (`multiply` pada mode terang, `screen` pada mode gelap) di atas canvas | `background-image` via CSS variable `--eq-paper-grain-url` pada semua kartu `.vn-paper` & `.vn-paper-dusk` |
| `FILM_GRAIN_DATA_URL` | Overlay grain film anime beranimasi `.eq-animated-grain` (`overlay`) | Default `pagi` opacity **`0.04`** |
| `inkColor` / `inkBleedStrength` | Inverted-hull anime outline (`BackSide`, `#2a2232`) pada kepala & torso karakter | Border tinta hangat `1.5px` + `inset box-shadow` lembut menyerupai ink bleed |
| `washEdge` | Vignette tepi bingkai `.eq-watercolor-vignette` + `TransitionOverlay` wash | Menyatukan tepi layar dengan langit & kabut mood (`FogExp2('#e4dfd4', 0.028)`) |
| `useScatter` / `computeScatter` | Variasi sapuan kuas lantai terrazzo (Perlin fBM `roughnessMap`, `metalness: 0.14`, `envMapIntensity: 0.85`) | Scatter deterministik (jitter `±4px`, scale `±8%`, rotate `±3°` seeded) |
| `sun*`, `hemi*`, `fog*`, `godRay*` | Kalibrasi pencahayaan (`ACESFilmic`, exposure **`1.06`**) per mood (`pagi`, `sore`, `hujan`, `malam`) | Menentukan mode terang/gelap permukaan kartu (`isDark`) |

---

## 2. Aturan Breakpoint, Safe Area & Visibilitas Komponen

- Viewport menggunakan `viewport-fit=cover` (`index.html`) dan tinggi `100dvh` (`src/index.css`) agar notch dan gesture bar HP tidak memotong kontrol.
- Utilitas safe-area: `.pt-safe`, `.pb-safe`, `.px-safe` (berbasis `env(safe-area-inset-*)`).
- Z-index layer:
  - `z-0`: Canvas 3D Three.js (`isolate`)
  - `z-[1]`: Paper grain, film grain, watercolor vignette (`pointer-events-none`)
  - `z-20`: Header & HUD dialog / navigasi
  - `z-30`: `TransitionOverlay` (sapuan wash antar-phase)
  - `z-40`: Bottom sheet / modal (`ProjectForm`, `ResultsPanel`, `ArchiveList`, `BatteryManager`, `BatteryConfirmModal`, `VolumeMixer`)
  - `z-50`: `LoadingScreen` (kertas cat air awal)
- Target sentuh minimum pada HP: **`44 × 44 px`** (`.touch-target` / `min-w-[44px] min-h-[44px]`).

| Komponen | HP (`< 768px`) | Tablet (`768px–1023px`) | Desktop (`≥ 1024px`) |
| --- | --- | --- | --- |
| Brand `EasingQuest` (header kiri) | Terlihat | Terlihat | Terlihat |
| Nav teks top bar (`Tur`, `Baterai`, `Arsip`, `Hasil`) | Disembunyikan (diganti tab bawah) | Terlihat | Terlihat |
| Tombol siklus mood cepat (header kanan) | Terlihat (`44px`) | Disembunyikan (di dok bawah) | Disembunyikan (di dok bawah) |
| CTA `Proyek Baru` (header kanan) | Terlihat (`44px`) | Terlihat | Terlihat |
| `ChoiceButtons` | Carousel geser horizontal (`snap-x`) | Grid 2 kolom | Grid 3 kolom |
| `DialogueBox` | Padat (ringkasan max 4 baris) | Lebar terpusat | Lebar terpusat |
| Pemilih Staf (9 karakter) | Scroll horizontal (`no-scrollbar`, `44px`) | Baris tunggal | Baris tunggal |
| Kontrol Mood (4 tombol) + Audio (dok bawah) | Disembunyikan (mood di header, audio di tab bawah) | Terlihat | Terlihat |
| **Bottom Tab Bar 5-tab** (`Kantor`, `Tur`, `Baterai`, `Arsip`, `Audio`) | **Selalu terlihat (`52px` + `pb-safe`)** | Disembunyikan | Disembunyikan |
| Modal / Panel | **Bottom sheet** (`rounded-t-3xl`, drag handle, `92dvh`) | Dialog terpusat (`rounded-2xl`) | Dialog terpusat (`rounded-2xl`) |

---

## 3. Spesifikasi Kamera Sinematik per Phase

Sumber kode: `src/scene/OfficeCanvas.tsx` (interpolasi halus dengan `THREE.MathUtils.damp`).

- **Kompensasi Portrait Mobile (`9:16`, `aspect < 0.9`)**:
  - `fov` naik dinamis dari `44°` hingga maks **`75°`** (dilengkapi sapuan `computeBoundingSphere()` pada semua mesh).
  - Jarak kamera ditarik mundur `portraitDistScale = 1.48`.
  - `lookAt.y` digeser `-0.35` agar wajah karakter selalu berada di atas kotak dialog bawah.

| Phase | Jenis Framing | Target Posisi Kamera | Target `lookAt` | Catatan |
| --- | --- | --- | --- | --- |
| `dialogue` / `choice` | Close-up pembicara | `deskPos + camDialogueOffset * distMul + parallax` | `deskPos.y + 1.18 + portraitYShift` | Rim light mengikuti `accentColor` staf |
| `room-tour` | Orbit lebar studio | Orbit sinusoid radius `6.8`, tinggi `3.6 ± 0.35`, `z ≈ 6.2` | `(0, 1.35 + portraitYShift, -0.8)` | Kecepatan sudut `0.24 rad/s` |
| `working` | Medium / over-shoulder meja | `deskPos + camWorkOffset * distMul` | `deskPos.y + 1.05 + portraitYShift` | Staf memainkan animasi mengetik |
| `review` / `form` / `archive` | Establishing tinggi tenang | `(2.4 + parallax, 3.85 + parallax, 8.6 * mul)` | `(0, 1.25 + portraitYShift, -0.6)` | Memberi ruang nyaman di belakang sheet |
| `idle` / `loading` | Establishing parallax drift | `(sin(t*0.18)*1.1 + parallax, 3.4, 8.2 * mul)` | `(0, 1.28 + portraitYShift, -1.2)` | Gerakan pelan organik |

Transisi dramatis (`SELECT_CHOICE`) memicu micro-shake `0.28s` yang langsung meluruh halus.

---

## 4. Sistem Baterai Dual-Key & BYOK

Sumber kode: `src/data/staff.ts`, `src/game/reducer.ts`, `src/ui/BatteryManager.tsx`, `src/ui/BatteryConfirmModal.tsx`, `server.ts`.

Setiap staf memiliki **2 jalur kunci terpisah**:
1. **Nyawa (Identity / Routing Key)** — menentukan penyedia & model (`builtin-gemini` atau ID kunci BYOK) untuk menjalankan persona staf tersebut (`routes[].nyawaProviderId`).
2. **Baterai (Token Budget Key)** — melacak batas token kerja staf:
   - `creditLimitTokens` (default `25.000` token per sel baterai)
   - `creditUsedTokens` (bertambah setelah `/api/orchestrate`, `/api/execute`, `/api/revise`)
   - `state`: `'installed' | 'spare' | 'retired'`
   - **Auto-retire**: saat `creditUsedTokens >= creditLimitTokens`, baterai otomatis menjadi `'retired'`.
   - **Konfirmasi sebelum kerja (`BatteryConfirmModal`)**: Arif LLM (`/api/staff-chat`) mengecek kesiapan BYOK per format output (`teks`, `gambar`, `video`, `audio`, `3D`) via `/api/capabilities`, fallback `prompt-only` bila kunci media belum terpasang, menampilkan `%` baterai & jumlah cadangan tiap staf, serta opsi **Pakai Terpasang** atau **Ganti Baru & Lanjutkan**.
   - **Dialog dua arah 9 staf (`/api/staff-chat`)**: seluruh 9 staf (`Arif`, `Raka`, `Nadia`, `Bimo`, `Sari`, `Dimas`, `Lala`, `Fajar`, `Putri`) merespons sesuai persona dan fase (`dialogue`, `choice`, `form`, `working`, `review`, `revision`, `battery`) memakai kunci BYOK Nyawa masing-masing.

**Keamanan BYOK (`server.ts`)**:
- Endpoint `/api/providers` (`GET`, `POST`, `DELETE`) menyimpan kunci BYOK terenkripsi **AES-256-GCM** di memori server (kunci enkripsi ephemeral atau `BYOK_VAULT_SECRET`).
- Browser hanya menerima pratinjau tersamar (`maskedKey`), tidak pernah menerima kunci mentah dan tidak pernah menyimpannya di `localStorage`.
- Endpoint kustom (`custom`/`openai`) divalidasi hanya ke HTTPS publik dan memblokir alamat loopback/privat.

---

## 5. Spesifikasi Mesin Audio 5-Kanal (Web Audio API)

Sumber kode: `src/audio/useAudioEngine.ts`, `src/ui/VolumeMixer.tsx`.

| Kanal | Range | Implementasi | Perilaku Adaptif |
| --- | --- | --- | --- |
| `master` | `0.0–1.0` | `GainNode` utama | Menjadi `0` saat `muted = true` |
| `bgm` | `0.0–1.0` | Progresi akord piano lo-fi (`Cmaj7 → Am7 → Fmaj7 → G6`) tiap `3.8s` | Gain naik saat `working` (`0.65`) dibanding fase santai (`0.45`) |
| `ambient` | `0.0–1.0` | Loop brown/soft noise lewat `BiquadFilter` lowpass `520 Hz` | Menghadirkan nuansa ruang kantor / gerimis lembut |
| `sfx` | `0.0–1.0` | Oscillator envelope untuk `click`, `choice`, `chime`, `done`, `warn` | Umpan balik instan saat memilih dialog/selesai tugas |
| `voice` | `0.0–1.0` | `window.speechSynthesis` (memilih voice `id-ID` bila tersedia) | Menggerakkan `speakingAmplitudeRef` (`0.25–0.95`) untuk **lip-sync mulut 3D** karakter aktif |
